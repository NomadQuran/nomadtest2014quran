/**
 * Surah-File Stream Player — uses Quran.com's Chapter Recitations API
 * exclusively for range playback.
 *
 * THE APPROACH:
 *   Quran.com publishes, for every supported reciter:
 *     1. A full-surah MP3 (hosted on download.quranicaudio.com)
 *     2. A hand-aligned per-verse timestamp array (in ms)
 *
 *   Both are used together: the OS audio decoder owns playback
 *   (screen-off safe, no JS-timer dependence), and the timestamps
 *   give us pixel-perfect ayah highlighting with zero estimation
 *   and no Bismillah offset hacks (the timings already account for
 *   any spoken Bismillah in the recording).
 *
 *   For reciters NOT supported by Quran.com, range playback is
 *   unavailable and we surface an error. Per-ayah tap playback,
 *   learning courses, and offline downloads continue to use
 *   islamic.network independently of this player.
 */
import { surahMap } from '@/data/surahs';
import {
  fetchChapterAudio,
  getQuranComChapterAudioUrl,
  isQuranComSupported,
  ayahFromTimestamps,
  timeFromAyahTimestamps,
  peekQuranComCache,
  type ChapterAudio,
} from '@/lib/quranComTimings';
import { getCachedAudioObjectUrl } from '@/lib/audioOfflineCache';
// markSurahStreamCached intentionally NOT imported — playback no longer
// auto-marks surahs as downloaded. Only explicit Settings downloads do.

/**
 * Tiny silent MP3 (≈ 50 bytes) used to capture the user-gesture audio
 * grant synchronously inside start(). Without this, awaiting any Promise
 * before the first audio.play() causes mobile browsers (especially iOS
 * Safari) to silently reject playback when the chapter timings have to
 * be fetched on a cold cache.
 */
const SILENT_MP3_DATA_URL =
  'data:audio/mpeg;base64,/+MYxAAAAANIAUAAAASEEB/jwOFM/0MM/90b/+RhST//w4NFwOjf///PZu////9lns5GFDv//l9GlUIEEIAAAgIg8Ir/JGq3/+MYxDsLIj5QAYcoAPwUO9Vrl9PD9NWDzyXBNSXJtIfg5n8KmBz3hJBs3pGgxci0iJiIUERrSJBEYhERYRRGYRECEnEcJiIVEYhMRiEzEMRkRRE4nERoLi4vLi8uLy8vLi4uLi4uLi4uLi4u';

export interface SurahStreamTrack {
  surahNumber: number;
  /** Currently-playing ayah, derived from exact verse timings. */
  ayahNumber: number;
}

export interface SurahStreamOptions {
  reciterId: string;
  surahStart: number;
  /** First ayah of the starting surah to skip to (we seek to it). */
  ayahStart: number;
  surahEnd: number;
  /** Last ayah of the ending surah; we stop when we cross it. */
  ayahEnd: number;
  loop?: boolean;
  onTrackChange?: (track: SurahStreamTrack) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
}

export class SurahStreamPlayer {
  readonly audio: HTMLAudioElement;
  private opts: SurahStreamOptions;
  private currentSurah: number;
  private destroyed = false;
  private lastReportedAyah = -1;
  /** Quran.com chapter audio + exact verse timings for current surah. */
  private qcomAudio: ChapterAudio | null = null;
  private qcomSurah: number = -1;
  /** Tracks which upcoming surahs we've already kicked off prefetches for. */
  private prefetchedSurahs = new Set<number>();
  /** Have we triggered the deeper "halfway" prefetch for the current surah? */
  private deepPrefetchFired = false;
  /** Blob URL currently bound to the audio element (if served from offline cache). */
  private currentBlobUrl: string | null = null;
  private lastUserGesturePlayAt = 0;

  // Bound listener references so we can remove them on stop().
  private onPlayListener = () => { if (!this.destroyed) this.opts.onPlay?.(); };
  private onPauseListener = () => { if (!this.destroyed) this.opts.onPause?.(); };
  private onTimeUpdateListener = () => this.handleTimeUpdate();
  private onEndedListener = () => this.handleEnded();
  private onErrorListener = () => {
    if (this.destroyed) return;
    if (!this.audio.currentSrc) return;
    const msg = this.audio.error?.message || `audio error code ${this.audio.error?.code ?? '?'}`;
    this.diagnostics.lastError = msg;
    console.warn('[SurahStream] error:', msg);
    this.tryOfflineFallback(msg);
  };

  diagnostics = {
    surahLoadsTotal: 0,
    surahLoadsFailed: 0,
    lastError: null as string | null,
    lastSurahLoadAt: 0,
    currentSurahDuration: 0,
    timelineComplete: true,
    audioSource: 'quran.com' as 'quran.com',
  };

  constructor(audio: HTMLAudioElement, opts: SurahStreamOptions) {
    this.audio = audio;
    this.opts = opts;
    this.currentSurah = opts.surahStart;
    this.attachListeners();
  }

  /** Pre-fetch Quran.com chapter audio + timings (no-op if unsupported). */
  private prefetchQuranCom(surahNumber: number): void {
    if (surahNumber < 1 || surahNumber > 114) return;
    if (this.prefetchedSurahs.has(surahNumber)) return;
    this.prefetchedSurahs.add(surahNumber);
    if (!isQuranComSupported(this.opts.reciterId)) return;
    fetchChapterAudio(this.opts.reciterId, surahNumber).then((data) => {
      // Trigger SW to cache the actual MP3 too — without this, only the
      // timings JSON is cached and screen-off advance still has to fetch
      // the audio body from the network.
      if (data?.audioUrl) {
        fetch(data.audioUrl).catch(() => {});
      }
    }).catch(() => {});
  }

  /** MUST run synchronously inside the user gesture. */
  async start(): Promise<void> {
    if (!isQuranComSupported(this.opts.reciterId)) {
      const msg = 'This reciter is not supported for range playback. Please choose a different reciter in Settings.';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      return;
    }

    this.lastUserGesturePlayAt = Date.now();

    const immediateAudioUrl = getQuranComChapterAudioUrl(this.opts.reciterId, this.currentSurah);
    if (!immediateAudioUrl) {
      const msg = 'Could not resolve surah audio for this reciter.';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      return;
    }

    this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: this.opts.ayahStart });
    this.bindSource(immediateAudioUrl);
    this.playNow('initial range start');
    void this.loadSurah(this.currentSurah, this.opts.ayahStart);
  }

  pause(): void {
    this.audio.pause();
  }

  async resume(): Promise<void> {
    try {
      await this.audio.play();
    } catch (e) {
      this.diagnostics.lastError = e instanceof Error ? e.message : 'resume failed';
      this.opts.onError?.('Tap play to resume');
    }
  }

  stop(): void {
    this.destroyed = true;
    // Detach all listeners so a subsequent single-ayah playback on the
    // same <audio> element isn't shadowed by stale stream callbacks.
    try {
      this.audio.removeEventListener('play', this.onPlayListener);
      this.audio.removeEventListener('pause', this.onPauseListener);
      this.audio.removeEventListener('timeupdate', this.onTimeUpdateListener);
      this.audio.removeEventListener('ended', this.onEndedListener);
      this.audio.removeEventListener('error', this.onErrorListener);
    } catch {}
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    } catch {}
    if (this.currentBlobUrl) {
      try { URL.revokeObjectURL(this.currentBlobUrl); } catch {}
      this.currentBlobUrl = null;
    }
  }

  skipNext(): void {
    const ayah = this.estimateAyah();
    const surah = surahMap.get(this.currentSurah);
    if (!surah) return;
    if (ayah < surah.numberOfAyahs) {
      this.seekToAyah(ayah + 1);
    } else {
      this.advanceToNextSurah();
    }
  }

  skipPrev(): void {
    const ayah = this.estimateAyah();
    if (ayah > 1) {
      this.seekToAyah(ayah - 1);
    } else {
      this.audio.currentTime = 0;
    }
  }

  getCurrentTrack(): SurahStreamTrack {
    return { surahNumber: this.currentSurah, ayahNumber: this.estimateAyah() };
  }

  getBufferedAheadSeconds(): number {
    if (!this.audio.buffered.length) return 0;
    const end = this.audio.buffered.end(this.audio.buffered.length - 1);
    return Math.max(0, end - this.audio.currentTime);
  }

  // ─────────────────────────────────────────────────────────────────
  // Internals
  // ─────────────────────────────────────────────────────────────────

  private bindSource(sourceUrl: string): boolean {
    const alreadyUsingSource = this.audio.currentSrc === sourceUrl || this.audio.src === sourceUrl;
    if (alreadyUsingSource) return false;
    if (this.currentBlobUrl && this.currentBlobUrl !== sourceUrl) {
      try { URL.revokeObjectURL(this.currentBlobUrl); } catch {}
      this.currentBlobUrl = null;
    }
    this.audio.src = sourceUrl;
    this.audio.preload = 'auto';
    this.audio.load();
    return true;
  }

  private playNow(reason: string): void {
    try {
      const p = this.audio.play();
      if (p) {
        p.catch((e) => {
          const msg = e instanceof Error ? e.message : `${reason} play failed`;
          this.diagnostics.lastError = msg;
          console.warn('[SurahStream] play() rejected:', msg);
          if (Date.now() - this.lastUserGesturePlayAt > 500) {
            this.opts.onError?.('Tap play to enable audio');
          }
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : `${reason} play failed`;
      this.diagnostics.lastError = msg;
    }
  }

  private tryOfflineFallback(previousError: string): void {
    const networkUrl = getQuranComChapterAudioUrl(this.opts.reciterId, this.currentSurah);
    if (!networkUrl || this.currentBlobUrl === this.audio.currentSrc) {
      this.opts.onError?.(previousError);
      return;
    }
    getCachedAudioObjectUrl(networkUrl).then((blobUrl) => {
      if (this.destroyed) return;
      if (!blobUrl) {
        this.opts.onError?.('Could not play audio. Check your connection and try again.');
        return;
      }
      this.currentBlobUrl = blobUrl;
      this.bindSource(blobUrl);
      this.playNow('offline fallback');
    }).catch(() => {
      if (!this.destroyed) this.opts.onError?.('Could not play audio. Check your connection and try again.');
    });
  }

  /** Map current playback time to ayah number using exact Quran.com timings. */
  private estimateAyah(): number {
    if (this.qcomAudio && this.qcomSurah === this.currentSurah) {
      return ayahFromTimestamps(this.qcomAudio.timestamps, this.audio.currentTime);
    }
    return 1;
  }

  private seekToAyah(ayahNumber: number): void {
    if (!this.audio.duration) return;
    if (this.qcomAudio && this.qcomSurah === this.currentSurah) {
      const target = timeFromAyahTimestamps(this.qcomAudio.timestamps, ayahNumber);
      this.audio.currentTime = Math.max(0, Math.min(target, this.audio.duration - 0.1));
    }
  }

  /**
   * Load a surah's full MP3 + timings and start playing.
   * Called inside the user gesture for the first surah, and inside
   * the `ended` event for subsequent surahs (browsers grant audio
   * elements continuation rights inside `ended`).
   */
  private async loadSurah(surahNumber: number, seekToAyah?: number): Promise<void> {
    if (this.destroyed) return;

    this.currentSurah = surahNumber;
    this.lastReportedAyah = -1;
    this.diagnostics.surahLoadsTotal++;
    this.diagnostics.lastSurahLoadAt = Date.now();

    // Resolve audio + timings SYNCHRONOUSLY from cache. The constructor
    // (and previous surah's loadSurah) prewarm this.
    let cached = peekQuranComCache(this.opts.reciterId, surahNumber);

    if (!cached) {
      // Cold cache — must fetch. Inside the `ended` handler the audio
      // element retains continuation rights across an await, but on the
      // very first start() we lose the user-gesture grant. We still try.
      try {
        const fetched = await fetchChapterAudio(this.opts.reciterId, surahNumber);
        if (this.destroyed) return;
        if (fetched) cached = fetched;
      } catch {}
    }

    if (!cached) {
      this.diagnostics.surahLoadsFailed++;
      const msg = 'Could not load surah audio. Check your connection and try again.';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      return;
    }

    this.qcomAudio = cached;
    this.qcomSurah = surahNumber;
    this.deepPrefetchFired = false;

    // NOTE: We intentionally do NOT mark this surah as "downloaded" in the
    // offline manifest just because the user played it via the range engine.
    // Surahs only flip to downloaded when the user explicitly taps Download
    // in Settings → Audio. (The browser/SW may still cache the MP3 as a
    // performance side effect, but the UI no longer claims an "offline copy"
    // exists unless the user asked for one.)

    // Pre-warm the NEXT TWO surahs so subsequent `ended` handlers always
    // hit cache, even when the screen is off and the JS event loop is
    // throttled.
    if (surahNumber + 1 <= this.opts.surahEnd && surahNumber + 1 <= 114) {
      this.prefetchQuranCom(surahNumber + 1);
    }
    if (surahNumber + 2 <= this.opts.surahEnd && surahNumber + 2 <= 114) {
      this.prefetchQuranCom(surahNumber + 2);
    }

    // Notify UI BEFORE play() so React state is in sync.
    this.opts.onTrackChange?.({ surahNumber, ayahNumber: seekToAyah ?? 1 });

    const applyMetadataSeek = () => {
      if (this.destroyed) return;
      this.diagnostics.currentSurahDuration = this.audio.duration;
      if (seekToAyah && seekToAyah > 1) this.seekToAyah(seekToAyah);
    };
    const onMeta = () => {
      this.audio.removeEventListener('loadedmetadata', onMeta);
      applyMetadataSeek();
    };
    if (this.audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      applyMetadataSeek();
    } else {
      this.audio.addEventListener('loadedmetadata', onMeta);
    }

    // Fully reset the element before each surah handoff. Some mobile
    // browsers keep the old decoder/buffer attached across repeated src
    // swaps when the screen is off, which is why playback would stall on
    // the third surah even with the next file already cached.
    const alreadyUsingSource = this.audio.currentSrc === cached.audioUrl || this.audio.src === cached.audioUrl;
    if (!alreadyUsingSource) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }

    // Use the network URL directly. We intentionally do NOT await an
    // offline-cache lookup here: chapter MP3s come from quranicaudio.com,
    // while explicit downloads cache per-ayah islamic.network URLs, so a
    // blob lookup never matches. More importantly, awaiting *anything*
    // between the user-gesture click and `audio.play()` causes iOS Safari
    // to silently reject playback ("not working on multiple surahs").
    // The service worker still transparently caches the chapter MP3 on
    // first network hit, so subsequent plays are offline-friendly without
    // the gesture-breaking await.
    if (this.currentBlobUrl) {
      try { URL.revokeObjectURL(this.currentBlobUrl); } catch {}
      this.currentBlobUrl = null;
    }
    if (!alreadyUsingSource) {
      this.audio.src = cached.audioUrl;
      this.audio.preload = 'auto';
      this.audio.load();
    }

    try {
      if (this.audio.paused) {
        const p = this.audio.play();
        if (p) await p;
      }
    } catch (e) {
      this.diagnostics.surahLoadsFailed++;
      const msg = e instanceof Error ? e.message : 'play failed';
      this.diagnostics.lastError = msg;
      console.warn('[SurahStream] play() rejected:', msg);
      // Retry once after metadata is ready.
      setTimeout(() => {
        if (!this.destroyed && this.audio.paused) {
          this.audio.play().catch((e2) => {
            this.diagnostics.lastError = e2 instanceof Error ? e2.message : 'retry failed';
            this.opts.onError?.('Tap play to enable audio');
          });
        }
      }, 200);
    }
  }

  private attachListeners(): void {
    this.audio.addEventListener('play', this.onPlayListener);
    this.audio.addEventListener('pause', this.onPauseListener);
    this.audio.addEventListener('timeupdate', this.onTimeUpdateListener);
    this.audio.addEventListener('ended', this.onEndedListener);
    this.audio.addEventListener('error', this.onErrorListener);
  }

  private handleTimeUpdate(): void {
    if (this.destroyed) return;

    // Halfway-mark deeper prefetch — by this point the next surah's
    // timings + MP3 should already be cached, but reissue the request
    // anyway in case the initial prefetch failed (network race) or got
    // throttled before the audio body landed in the SW cache.
    const dur = this.audio.duration;
    if (
      !this.deepPrefetchFired &&
      Number.isFinite(dur) && dur > 0 &&
      this.audio.currentTime >= dur * 0.5
    ) {
      this.deepPrefetchFired = true;
      this.prefetchQuranCom(this.currentSurah + 1);
      this.prefetchQuranCom(this.currentSurah + 2);
    }

    // Report ayah changes for UI highlighting using exact timings.
    const ayah = this.estimateAyah();
    if (ayah !== this.lastReportedAyah) {
      this.lastReportedAyah = ayah;
      this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: ayah });
    }

    // If we're in the final surah, stop early when we cross ayahEnd.
    if (this.currentSurah === this.opts.surahEnd) {
      const surah = surahMap.get(this.currentSurah);
      if (surah && this.opts.ayahEnd < surah.numberOfAyahs && this.qcomAudio) {
        // Find the end-time of the user's chosen last ayah.
        const lastSeg = this.qcomAudio.timestamps.find(
          (t) => t.ayahNumber === this.opts.ayahEnd
        );
        if (lastSeg && this.audio.currentTime >= lastSeg.to) {
          this.handleRangeEnd();
        }
      }
    }
  }

  private handleRangeEnd(): void {
    if (this.opts.loop) {
      this.loadSurah(this.opts.surahStart, this.opts.ayahStart);
    } else {
      this.audio.pause();
      this.opts.onEnded?.();
    }
  }

  private handleEnded(): void {
    if (this.destroyed) return;
    this.advanceToNextSurah();
  }

  private advanceToNextSurah(): void {
    if (this.destroyed) return;
    if (this.currentSurah >= this.opts.surahEnd) {
      if (this.opts.loop) {
        this.loadSurah(this.opts.surahStart, this.opts.ayahStart);
      } else {
        this.opts.onEnded?.();
      }
      return;
    }
    const next = this.currentSurah + 1;
    if (next > 114) {
      this.opts.onEnded?.();
      return;
    }
    // Synchronous load+play inside `ended` handler — browsers grant
    // continuation rights here, exactly like inside a user gesture.
    this.loadSurah(next, 1);
  }
}
