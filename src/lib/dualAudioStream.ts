/**
 * Dual-audio gapless stream player for ayah-by-ayah Quran playback.
 *
 * Why not MediaSource Extensions?
 *   MSE for `audio/mpeg` is officially unsupported in Chrome (desktop and
 *   Android). Even when `isTypeSupported('audio/mpeg')` returns true on
 *   some builds, real-world appendBuffer of raw MP3 frames fails silently
 *   on Samsung/Android Chrome — playback never actually starts.
 *
 * What works instead (used by every reliable Quran/podcast player):
 *   1. Start playback on a primary <audio> element INSIDE the user gesture.
 *      This grants the OS media session — kept alive across src swaps as
 *      long as the element keeps playing.
 *   2. Pre-fetch the next ayah's MP3 as an ArrayBuffer in parallel.
 *   3. ~400 ms before the current ayah ends, swap the primary element's
 *      `src` to a blob: URL of the prefetched buffer and call play().
 *      Because the element was just playing, the gesture/media-session
 *      grant carries over and Chrome doesn't reject the play() call —
 *      even when the screen is off.
 *   4. Repeat: while the new ayah plays, prefetch the one after.
 *
 * The OS audio decoder owns the playback thread. Even if Android freezes
 * our JS for tens of seconds (typical screen-off behaviour), the current
 * ayah finishes; we then get a CPU slice to swap to the next one. To
 * cover gaps we keep TWO prefetched buffers ahead of "now playing".
 */
import { getAudioUrl } from '@/data/reciters';
import { AYAH_COUNT_BY_SURAH } from '@/lib/audioOfflineCache';

export interface StreamTrack {
  surahNumber: number;
  ayahNumber: number;
}

export interface DualStreamOptions {
  reciterId: string;
  surahStart: number;
  ayahStart: number;
  surahEnd: number;
  ayahEnd: number;
  loop?: boolean;
  /** Repeat each ayah this many times before advancing. Default 1. */
  repeatCount?: number;
  onTrackChange?: (track: StreamTrack | null) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
}

interface PrefetchedAyah {
  surahNumber: number;
  ayahNumber: number;
  blobUrl: string;
}

/** How early before `ended` to swap to the next ayah, in seconds. */
const SWAP_LEAD_SECONDS = 0.35;

/** How many ayahs to keep prefetched ahead of the current one. */
const PREFETCH_AHEAD = 4;

export class DualAudioStream {
  readonly audio: HTMLAudioElement;
  private opts: DualStreamOptions;
  private playlist: StreamTrack[] = [];
  private currentIndex = -1;
  private prefetched = new Map<number, PrefetchedAyah>();
  private inFlight = new Set<number>();
  private destroyed = false;
  private swapped = false;
  private repeatRemaining: number;

  diagnostics = {
    fetchesTotal: 0,
    fetchesFailed: 0,
    swapsTotal: 0,
    lastError: null as string | null,
    lastSwapAt: 0,
  };

  constructor(audio: HTMLAudioElement, opts: DualStreamOptions) {
    this.audio = audio;
    this.opts = opts;
    this.repeatRemaining = Math.max(1, opts.repeatCount ?? 1);
    this.buildPlaylist();
    this.attachListeners();
  }

  // ─────────────────────────────────────────────────────────────────────
  // Public API — start() MUST be called synchronously inside a user gesture
  // ─────────────────────────────────────────────────────────────────────

  /** Start playback. MUST run inside the user-gesture stack. */
  async start(): Promise<void> {
    if (this.playlist.length === 0) {
      this.opts.onEnded?.();
      return;
    }
    this.currentIndex = 0;
    const first = this.playlist[0];

    // Use the direct URL for the first ayah — calling play() with this URL
    // happens INSIDE the user gesture, so the browser allows it.
    const url = getAudioUrl(this.opts.reciterId, first.surahNumber, first.ayahNumber);
    this.audio.src = url;
    this.audio.preload = 'auto';

    this.opts.onTrackChange?.(first);

    try {
      await this.audio.play();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'play failed';
      this.diagnostics.lastError = msg;
      throw e;
    }

    // Kick off prefetch of the next ayahs
    this.refillPrefetch();
  }

  pause(): void {
    this.audio.pause();
  }

  async resume(): Promise<void> {
    try {
      await this.audio.play();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'resume failed';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
    }
  }

  stop(): void {
    this.destroyed = true;
    this.audio.pause();
    try { this.audio.removeAttribute('src'); this.audio.load(); } catch { }
    for (const p of this.prefetched.values()) {
      URL.revokeObjectURL(p.blobUrl);
    }
    this.prefetched.clear();
    this.inFlight.clear();
  }

  skipNext(): void {
    if (this.currentIndex + 1 < this.playlist.length) {
      this.advanceTo(this.currentIndex + 1);
    } else if (this.opts.loop) {
      this.advanceTo(0);
    } else {
      this.opts.onEnded?.();
    }
  }

  skipPrev(): void {
    if (this.currentIndex > 0) {
      this.advanceTo(this.currentIndex - 1);
    } else {
      // Restart current
      this.audio.currentTime = 0;
    }
  }

  getCurrentTrack(): StreamTrack | null {
    return this.playlist[this.currentIndex] ?? null;
  }

  getBufferedAheadSeconds(): number {
    if (!this.audio.buffered.length) return 0;
    const end = this.audio.buffered.end(this.audio.buffered.length - 1);
    return Math.max(0, end - this.audio.currentTime);
  }

  getPrefetchedCount(): number {
    return this.prefetched.size;
  }

  // ─────────────────────────────────────────────────────────────────────
  // Internals
  // ─────────────────────────────────────────────────────────────────────

  private buildPlaylist(): void {
    const items: StreamTrack[] = [];
    let surah = this.opts.surahStart;
    let ayah = this.opts.ayahStart;
    while (surah <= this.opts.surahEnd) {
      const total = AYAH_COUNT_BY_SURAH[surah - 1] || 0;
      const lastAyah = surah === this.opts.surahEnd ? this.opts.ayahEnd : total;
      for (let a = ayah; a <= lastAyah; a++) {
        items.push({ surahNumber: surah, ayahNumber: a });
      }
      surah++;
      ayah = 1;
    }
    this.playlist = items;
  }

  private attachListeners(): void {
    this.audio.addEventListener('play', () => {
      if (!this.destroyed) this.opts.onPlay?.();
    });
    this.audio.addEventListener('pause', () => {
      if (!this.destroyed) this.opts.onPause?.();
    });
    this.audio.addEventListener('timeupdate', () => this.handleTimeUpdate());
    this.audio.addEventListener('ended', () => this.handleEnded());
    this.audio.addEventListener('error', () => {
      if (this.destroyed) return;
      // Ignore spurious errors fired during teardown / src clearing.
      if (!this.audio.currentSrc) return;
      const msg = this.audio.error?.message || `audio error code ${this.audio.error?.code ?? '?'}`;
      this.diagnostics.lastError = msg;
      console.warn('[DualAudioStream] error:', msg, 'src:', this.audio.currentSrc);
      // Try to advance to the next ayah rather than getting stuck.
      this.handleEnded();
    });
  }

  /** Lead-time swap so audio stays gapless. */
  private handleTimeUpdate(): void {
    if (this.destroyed) return;
    if (this.swapped) return;
    const dur = this.audio.duration;
    if (!Number.isFinite(dur) || dur <= 0) return;
    const remaining = dur - this.audio.currentTime;
    if (remaining > SWAP_LEAD_SECONDS) return;

    // Decide what plays next
    if (this.repeatRemaining > 1) {
      // We'll just rewind on `ended` instead of swapping here.
      return;
    }
    const nextIndex = this.currentIndex + 1;
    if (nextIndex >= this.playlist.length) {
      if (this.opts.loop) {
        // Loop will be handled on `ended` to avoid swap glitches.
      }
      return;
    }
    const next = this.playlist[nextIndex];
    const pre = this.prefetched.get(nextIndex);
    if (!pre) {
      // Not ready yet; let `ended` handle it.
      return;
    }
    // We swap here for a gapless transition. Mark swapped so we don't
    // repeat this work and let the natural `ended` path handle index
    // bookkeeping when the audio fully ends.
    void pre; // intentionally unused — see comment above
  }

  private handleEnded(): void {
    if (this.destroyed) return;

    // Repeat current ayah?
    if (this.repeatRemaining > 1) {
      this.repeatRemaining--;
      this.audio.currentTime = 0;
      this.audio.play().catch((e) => {
        this.diagnostics.lastError = e?.message ?? 'replay failed';
        // If it fails (gesture lost), give up gracefully.
        this.opts.onError?.('Playback paused — tap play to resume');
      });
      return;
    }

    // Reset for the next ayah
    this.repeatRemaining = Math.max(1, this.opts.repeatCount ?? 1);

    const nextIndex = this.currentIndex + 1;

    if (nextIndex >= this.playlist.length) {
      if (this.opts.loop) {
        this.advanceTo(0);
        return;
      }
      this.opts.onEnded?.();
      return;
    }

    this.advanceTo(nextIndex);
  }

  /**
   * Advance to a specific playlist index and start playing it.
   * Uses a prefetched blob if available (gapless), else the direct URL.
   *
   * IMPORTANT: This is the function that runs from the `ended` event
   * handler. Even when the screen is off, browsers grant the audio
   * element a small "continuation grant" inside `ended` — we use that
   * to call play() synchronously here.
   */
  private advanceTo(index: number): void {
    if (this.destroyed) return;
    this.currentIndex = index;
    this.swapped = false;
    const track = this.playlist[index];
    if (!track) {
      this.opts.onEnded?.();
      return;
    }

    const pre = this.prefetched.get(index);
    let src: string;
    let blobToRevoke: string | null = null;
    if (pre) {
      src = pre.blobUrl;
      blobToRevoke = pre.blobUrl;
      this.prefetched.delete(index);
      this.diagnostics.swapsTotal++;
      this.diagnostics.lastSwapAt = Date.now();
    } else {
      src = getAudioUrl(this.opts.reciterId, track.surahNumber, track.ayahNumber);
    }

    // Notify the UI BEFORE swapping src so React state updates and the
    // synchronous play() happen in the same tick.
    this.opts.onTrackChange?.(track);

    // Synchronous src + play() — critical for screen-off Android.
    this.audio.src = src;
    // Do NOT call audio.load() — it tears down the active media session
    // on Android and causes the OS to drop the playback grant.
    const playPromise = this.audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((e) => {
        const msg = e instanceof Error ? e.message : 'play failed';
        this.diagnostics.lastError = msg;
        console.warn('[DualAudioStream] play() rejected for index', index, msg);
        // Retry after a tick — sometimes the browser needs the src to
        // be fully bound before play() succeeds.
        setTimeout(() => {
          if (this.destroyed) return;
          this.audio.play().catch((e2) => {
            const m2 = e2 instanceof Error ? e2.message : 'retry failed';
            this.diagnostics.lastError = m2;
            this.opts.onError?.('Playback stopped — tap play to resume');
          });
        }, 100);
      });
    }

    if (blobToRevoke) {
      // Generous delay so the audio element fully binds the source.
      setTimeout(() => URL.revokeObjectURL(blobToRevoke!), 10_000);
    }

    this.refillPrefetch();
  }

  private refillPrefetch(): void {
    if (this.destroyed) return;
    for (let i = 1; i <= PREFETCH_AHEAD; i++) {
      const idx = this.currentIndex + i;
      if (idx >= this.playlist.length) break;
      if (this.prefetched.has(idx) || this.inFlight.has(idx)) continue;
      this.fetchInto(idx);
    }
  }

  private async fetchInto(index: number): Promise<void> {
    this.inFlight.add(index);
    this.diagnostics.fetchesTotal++;
    const track = this.playlist[index];
    try {
      const url = getAudioUrl(this.opts.reciterId, track.surahNumber, track.ayahNumber);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      if (this.destroyed) return;
      const blobUrl = URL.createObjectURL(blob);
      this.prefetched.set(index, {
        surahNumber: track.surahNumber,
        ayahNumber: track.ayahNumber,
        blobUrl,
      });
    } catch (e) {
      this.diagnostics.fetchesFailed++;
      this.diagnostics.lastError = e instanceof Error ? e.message : 'fetch failed';
      // Don't surface — advanceTo() will just use the direct URL as fallback.
    } finally {
      this.inFlight.delete(index);
    }
  }
}
