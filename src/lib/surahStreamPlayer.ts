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
  chapterIncludesBismillah,
  getBismillahClipUrl,
  type ChapterAudio,
} from '@/lib/quranComTimings';
import { getCachedAudioBlob } from '@/lib/audioOfflineCache';
// markSurahStreamCached intentionally NOT imported — playback no longer
// auto-marks surahs as downloaded. Only explicit Settings downloads do.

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
  loop?: boolean | undefined;
  /** How many times to repeat each ayah before advancing. Default 1. */
  repeatCount?: number | undefined;
  /**
   * How many times to play the whole range before stopping (default 1).
   * `loop: true` overrides this and plays forever.
   */
  rangeRepeatCount?: number | undefined;
  /** Called when the per-ayah repeat counter changes (1-based). */
  onRepeatChange?: ((currentRepeat: number, total: number) => void) | undefined;
  /** Called when the whole-range repeat counter changes (1-based). */
  onRangeRepeatChange?: ((currentRepeat: number, total: number) => void) | undefined;
  onTrackChange?: ((track: SurahStreamTrack) => void) | undefined;
  onPlay?: (() => void) | undefined;
  onPause?: (() => void) | undefined;
  onEnded?: (() => void) | undefined;
  onError?: ((msg: string) => void) | undefined;
}

/**
 * Recite-along pause (Quran.com style): after each ayah, wait
 * `ayahDuration * multiplier + extraSec` so the learner can recite.
 * Set by screens that offer it (Surah list); read live by the player.
 */
export const reciteAlong: {
  enabled: boolean;
  multiplier: number;
  extraSec: number;
  onDelay?: ((active: boolean, untilMs?: number) => void) | undefined;
} = { enabled: false, multiplier: 1, extraSec: 0 };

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
  /** Active recite-along pause (muted replay of the finished ayah). */
  private reciteDelay: { until: number; from: number; to: number; resumeTo: number | null; endAt: number } | null = null;
  /** Ayah currently being recited (for the overshoot latch) and the last ayah that already got its turn. */
  private reciteAyah = -1;
  private reciteSurah = -1;
  private reciteDoneAyah = -1;
  /** Invalidates async timing loads from an older chapter transition. */
  private loadGeneration = 0;
  /** Have we triggered the deeper "halfway" prefetch for the current surah? */
  private deepPrefetchFired = false;
  /** Blob URL currently bound to the audio element (if served from offline cache). */
  private currentBlobUrl: string | null = null;
  /** Downloaded audio blobs held in memory so ended→next can create + bind a URL synchronously. */
  private preparedAudioBlobs = new Map<string, Blob>();
  private pendingBlobPrepares = new Set<string>();
  /** Per-ayah repeat tracking. */
  private currentRepeatAyah = -1;
  private currentRepeatCount = 1;
  private repeatBoundaryTimer: number | null = null;
  /** Suppresses stale range-end checks while loop mode is seeking back. */
  private loopingRangeRestart = false;
  /** How many full-range plays we've completed (1-based counter of current pass). */
  private currentRangeRepeat = 1;
  /** Bismillah pre-roll: playing the standalone 1:1 clip before a chapter file. */
  private prerollActive = false;
  private prerollTarget: { surah: number; ayah: number } | null = null;
  // Bound listener references so we can remove them on stop().
  private everPlayed = false;
  private onPlayListener = () => { this.everPlayed = true; if (!this.destroyed) this.opts.onPlay?.(); };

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
  // When the screen comes back on, browsers may have throttled `timeupdate`
  // for many seconds — the audio kept playing via the OS decoder but the
  // UI's "current ayah" reflects whatever the last throttled tick saw.
  // Force an immediate resync so the highlighted ayah/surah snaps to the
  // real `audio.currentTime` before the next natural timeupdate fires.
  private onVisibilityResync = () => {
    if (this.destroyed || document.visibilityState !== 'visible') return;
    // Force re-emission even if estimateAyah returns the same number we
    // last reported (we may have actually advanced past several ayahs).
    this.lastReportedAyah = -1;
    this.handleTimeUpdate();
  };
  private onFocusResync = () => {
    if (this.destroyed) return;
    this.lastReportedAyah = -1;
    this.handleTimeUpdate();
  };

  diagnostics = {
    surahLoadsTotal: 0,
    surahLoadsFailed: 0,
    lastError: null as string | null,
    lastSurahLoadAt: 0,
    currentSurahDuration: 0,
    timelineComplete: true,
    audioSource: 'quran.com' as 'quran.com',
    lastSyncAt: 0,
  };

  /** Current playback position in seconds (0 if no audio loaded). */
  getCurrentTime(): number {
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
  }

  /** Currently estimated/reported ayah for the active surah. */
  getCurrentAyah(): number {
    return this.lastReportedAyah > 0 ? this.lastReportedAyah : (this.opts.ayahStart ?? 1);
  }

  /** Active surah number. */
  getCurrentSurah(): number {
    return this.currentSurah;
  }

  /**
   * Live-update repeat/loop settings without tearing down playback.
   * Starts/stops the boundary timer as needed and resets per-ayah repeat
   * tracking so the new mode kicks in from the currently-playing ayah.
   */
  setRepeatOptions(loop: boolean, repeatCount: number, rangeRepeatCount = 1): void {
    if (this.destroyed) return;
    this.opts.loop = loop;
    this.opts.repeatCount = Math.max(1, repeatCount);
    this.opts.rangeRepeatCount = Math.max(1, rangeRepeatCount);

    const needsTimer =
      loop || this.opts.repeatCount > 1 || this.opts.rangeRepeatCount > 1 || reciteAlong.enabled;

    if (needsTimer && this.repeatBoundaryTimer == null) {
      this.repeatBoundaryTimer = window.setInterval(() => {
        this.handleRepeatBoundary();
      }, 25);
    } else if (!needsTimer && this.repeatBoundaryTimer != null) {
      window.clearInterval(this.repeatBoundaryTimer);
      this.repeatBoundaryTimer = null;
    }

    // Reset the repeat counter so we start the new mode fresh at the
    // ayah currently under the playhead.
    this.currentRepeatAyah = -1;
    this.currentRepeatCount = 1;
    this.currentRangeRepeat = 1;
    this.opts.onRepeatChange?.(1, this.opts.repeatCount);
    this.opts.onRangeRepeatChange?.(1, this.opts.rangeRepeatCount);

  }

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

    const immediateAudioUrl = getQuranComChapterAudioUrl(this.opts.reciterId, this.currentSurah);
    if (!immediateAudioUrl) {
      const msg = 'Could not resolve surah audio for this reciter.';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      return;
    }

    this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: this.opts.ayahStart });

    // Chapter files from the QDC mirrors start directly on ayah 1, so play
    // the standalone Bismillah clip first (inside the user gesture) and hand
    // off to the chapter file when it ends.
    if (this.startBismillahPreroll(this.currentSurah, this.opts.ayahStart)) {
      this.prepareUpcomingOfflineSurahs(this.currentSurah);
      void fetchChapterAudio(this.opts.reciterId, this.currentSurah).catch(() => {});
      return;
    }

    // Bind a network source synchronously inside the user gesture so iOS
    // grants playback permission. We swap to the merged offline blob
    // moments later if the entire range turned out to be downloaded.
    const bound = this.bindSource(immediateAudioUrl);
    // If the element was already sitting on this exact src (e.g. a previous
    // tap-play/range session of the same surah) it may be in an errored or
    // ended state — force a fresh resource load, otherwise play() resolves
    // (or rejects) without ever producing sound and the UI stalls on ayah 1.
    if (!bound) {
      try {
        this.audio.load();
        this.audio.currentTime = 0;
      } catch {}
    }
    this.playNow('initial range start');
    this.startWatchdog();


    this.prepareUpcomingOfflineSurahs(this.currentSurah);
    void this.loadSurah(this.currentSurah, this.opts.ayahStart);
  }

  /**
   * Play the standalone Bismillah (1:1) clip ahead of a chapter file that
   * doesn't contain it. Returns true when a pre-roll was started.
   */
  private startBismillahPreroll(surahNumber: number, ayahStart: number): boolean {
    if ((ayahStart ?? 1) > 1) return false;
    if (surahNumber === 1 || surahNumber === 9 || surahNumber < 1 || surahNumber > 114) return false;
    if (chapterIncludesBismillah(this.opts.reciterId, surahNumber)) return false;
    const clip = getBismillahClipUrl(this.opts.reciterId);
    if (!clip) return false;

    this.currentSurah = surahNumber;
    this.prerollActive = true;
    this.prerollTarget = { surah: surahNumber, ayah: 1 };
    this.lastReportedAyah = -1;
    const bound = this.bindSource(clip);
    if (!bound) {
      try {
        this.audio.load();
        this.audio.currentTime = 0;
      } catch {}
    }
    this.playNow('bismillah preroll');
    this.startWatchdog();
    return true;
  }

  /** Bismillah clip finished — hand off to the real chapter file. */
  private finishBismillahPreroll(): void {
    const target = this.prerollTarget;
    this.prerollActive = false;
    this.prerollTarget = null;
    if (!target) return;
    void this.loadSurah(target.surah, target.ayah);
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
    if (this.reciteDelay) { this.reciteDelay = null; reciteAlong.onDelay?.(false); }
    try { this.audio.muted = false; } catch {}
    // Detach all listeners so a subsequent single-ayah playback on the
    // same <audio> element isn't shadowed by stale stream callbacks.
    try {
      this.audio.removeEventListener('play', this.onPlayListener);
      this.audio.removeEventListener('pause', this.onPauseListener);
      this.audio.removeEventListener('timeupdate', this.onTimeUpdateListener);
      this.audio.removeEventListener('ended', this.onEndedListener);
      this.audio.removeEventListener('error', this.onErrorListener);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.onVisibilityResync);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', this.onFocusResync);
        window.removeEventListener('pageshow', this.onFocusResync);
      }
    } catch {}
    if (this.repeatBoundaryTimer !== null) {
      window.clearInterval(this.repeatBoundaryTimer);
      this.repeatBoundaryTimer = null;
    }
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;

    }
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    } catch {}
    if (this.currentBlobUrl) {
      try { URL.revokeObjectURL(this.currentBlobUrl); } catch {}
      this.currentBlobUrl = null;
    }
    this.preparedAudioBlobs.clear();
    this.pendingBlobPrepares.clear();
    this.prerollActive = false;
    this.prerollTarget = null;

  }

  /**
   * Jump inside the already-loaded chapter file to `ayah` without reloading.
   * Cancels any recite-along pause and retargets the range/loop bounds.
   * Returns false when the jump can't be done in place (caller should restart).
   */
  jumpToAyah(surahNumber: number, ayah: number, mode: 'range' | 'loop'): boolean {
    if (this.destroyed || this.prerollActive) return false;
    if (surahNumber !== this.currentSurah) return false;
    if (!this.qcomAudio || this.qcomSurah !== this.currentSurah) return false;
    if (!this.audio.duration || !Number.isFinite(this.audio.duration)) return false;
    if (!this.qcomAudio.timestamps.some((t) => t.ayahNumber === ayah)) return false;
    if (this.reciteDelay) { this.reciteDelay = null; reciteAlong.onDelay?.(false); }
    try { this.audio.muted = false; } catch {}
    this.reciteAyah = -1;
    this.reciteDoneAyah = -1;
    this.currentRepeatAyah = -1;
    this.currentRepeatCount = 1;
    this.lastReportedAyah = -1;
    this.opts.ayahStart = ayah;
    if (mode === 'loop') this.opts.ayahEnd = ayah;
    this.seekToAyah(ayah);
    this.opts.onTrackChange?.({ surahNumber, ayahNumber: ayah });
    if (this.audio.paused) this.playNow('jump');
    return true;
  }

  /** Leave a recite-along silent pause immediately (user took control). */
  cancelReciteDelay(): void {
    if (this.reciteDelay) { this.reciteDelay = null; reciteAlong.onDelay?.(false); }
    try { this.audio.muted = false; } catch {}
    this.reciteAyah = -1;
    this.reciteDoneAyah = -1;
    this.currentRepeatAyah = -1;
    this.currentRepeatCount = 1;
  }

  skipNext(): void {
    // During the silent turn the audio replays the finished ayah, so
    // "next" means the ayah after it.
    const d = this.reciteDelay;
    const ayah = this.estimateAyah();
    this.cancelReciteDelay();
    if (d && d.resumeTo != null) {
      this.audio.currentTime = d.resumeTo + 0.05;
      if (this.audio.paused) this.playNow('skip');
      return;
    }
    const surah = surahMap.get(this.currentSurah);
    if (!surah) return;
    if (ayah < surah.numberOfAyahs) {
      this.seekToAyah(ayah + 1);
    } else {
      this.advanceToNextSurah();
    }
    if (this.audio.paused) this.playNow('skip');
  }

  skipPrev(): void {
    const ayah = this.estimateAyah();
    this.cancelReciteDelay();
    if (this.audio.paused) this.playNow('skip');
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
    // Set preload BEFORE src so the browser begins fetching immediately
    // with the right strategy. We deliberately do NOT call load() here:
    // assigning a new src already triggers loading, and an explicit
    // load() aborts any in-flight requests and resets readyState — which
    // for large surah MP3s (200+ ayahs) adds noticeable delay before
    // play() can resolve. The HTML spec guarantees src assignment kicks
    // off the resource selection algorithm on its own.
    this.audio.preload = 'auto';
    this.audio.src = sourceUrl;
    return true;
  }

  private takePreparedBlobUrl(networkUrl: string): string | null {
    const blob = this.preparedAudioBlobs.get(networkUrl);
    if (!blob) return null;
    this.preparedAudioBlobs.delete(networkUrl);
    return URL.createObjectURL(blob);
  }

  private prepareOfflineBlobUrl(networkUrl: string, surahNumber: number): void {
    if (this.preparedAudioBlobs.has(networkUrl) || this.pendingBlobPrepares.has(networkUrl)) return;
    this.pendingBlobPrepares.add(networkUrl);
    getCachedAudioBlob(networkUrl).then((blob) => {
      this.pendingBlobPrepares.delete(networkUrl);
      if (!blob || this.destroyed || this.preparedAudioBlobs.has(networkUrl)) return;
      this.preparedAudioBlobs.set(networkUrl, blob);
    }).catch(() => {
      this.pendingBlobPrepares.delete(networkUrl);
    });
  }

  private async createOfflineObjectUrl(networkUrl: string): Promise<string | null> {
    const blob = await getCachedAudioBlob(networkUrl);
    return blob ? URL.createObjectURL(blob) : null;
  }

  private prepareUpcomingOfflineSurahs(surahNumber: number): void {
    for (let offset = 1; offset <= 4; offset++) {
      const next = surahNumber + offset;
      if (next > this.opts.surahEnd || next > 114) continue;
      const url = getQuranComChapterAudioUrl(this.opts.reciterId, next);
      if (url) this.prepareOfflineBlobUrl(url, next);
    }
  }

  private playNow(reason: string): void {
    try {
      const p = this.audio.play();
      if (p) {
        p.catch((e) => {
          const msg = e instanceof Error ? e.message : `${reason} play failed`;
          this.diagnostics.lastError = msg;
          console.warn('[SurahStream] play() rejected:', msg);
          if (this.destroyed) return;
          if (e instanceof Error && e.name === 'NotAllowedError') {
            this.opts.onError?.('Tap play to enable audio');
            return;
          }
          if (e instanceof Error && e.name === 'AbortError') {
            // Source changes intentionally abort an older play promise. Verify
            // that the replacement really starts instead of assuming it did.
            this.startWatchdog();
            return;
          }
          // Any other rejection (NotSupportedError, decode failure, stale
          // element state) previously failed silently. Recover once by
          // reloading the element, then fall back to offline/report.
          this.recoverPlayback(msg);
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : `${reason} play failed`;
      this.diagnostics.lastError = msg;
      this.recoverPlayback(msg);
    }
  }

  private recoveryAttempted = false;
  private recoveryInFlight = false;
  private watchdogTimer: number | null = null;

  /** One-shot recovery: hard-reload the element and retry playback. */
  private recoverPlayback(previousError: string): void {
    if (this.destroyed || this.recoveryInFlight) return;
    if (this.recoveryAttempted) {
      this.tryOfflineFallback(previousError);
      return;
    }
    this.recoveryAttempted = true;
    this.recoveryInFlight = true;
    const url = getQuranComChapterAudioUrl(this.opts.reciterId, this.currentSurah);
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      if (url) this.audio.src = url;
      this.audio.preload = 'auto';
      this.audio.load();
      const p = this.audio.play();
      if (p) {
        p.then(() => {
          this.recoveryInFlight = false;
          this.startWatchdog();
        }).catch(() => {
          this.recoveryInFlight = false;
          if (!this.destroyed) this.tryOfflineFallback(previousError);
        });
      } else {
        this.recoveryInFlight = false;
        this.startWatchdog();
      }
    } catch {
      this.recoveryInFlight = false;
      this.tryOfflineFallback(previousError);
    }
  }

  /**
   * Guard against the "silent stall": play() resolved but the decoder never
   * produced progress (no `play` event, currentTime frozen at 0). Retry once,
   * then surface a real error instead of leaving the UI stuck on ayah 1.
   */
  private startWatchdog(): void {
    if (this.watchdogTimer != null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    const initialTime = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    this.watchdogTimer = window.setTimeout(() => {
      this.watchdogTimer = null;
      if (this.destroyed) return;
      // A `play` event only means playback was requested; browsers can emit it
      // and then remain indefinitely at the first frame. Require measurable
      // decoder progress before considering startup successful.
      const progressed = this.audio.currentTime > initialTime + 0.05;
      if (progressed) return;
      // Do not override a deliberate pause after playback genuinely advanced.
      if (this.audio.paused && this.everPlayed && initialTime > 0.05) return;
      const msg = this.audio.error?.message || 'Playback did not start';
      this.diagnostics.lastError = msg;
      console.warn('[SurahStream] watchdog: stalled start —', msg);
      this.recoverPlayback(msg);
    }, 8000);
  }



  private tryOfflineFallback(previousError: string): void {
    const networkUrl = getQuranComChapterAudioUrl(this.opts.reciterId, this.currentSurah);
    if (!networkUrl || this.currentBlobUrl === this.audio.currentSrc) {
      this.opts.onError?.(previousError);
      return;
    }
    this.createOfflineObjectUrl(networkUrl).then((blobUrl) => {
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

  /** Seek to an absolute position (seconds) inside the current chapter file. */
  seekTo(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    this.cancelReciteDelay();
    const max = Number.isFinite(this.audio.duration) ? this.audio.duration - 0.05 : seconds;
    this.audio.currentTime = Math.max(0, Math.min(seconds, max));
  }

  /**
   * Re-read timings for the currently loaded surah (e.g. after an admin
   * saves a calibration) so highlighting/seeking updates without a restart.
   */
  refreshTimings(): void {
    if (this.currentSurah == null) return;
    const fresh = peekQuranComCache(this.opts.reciterId, this.currentSurah);
    if (!fresh) return;
    this.qcomAudio = {
      audioUrl: this.qcomAudio?.audioUrl || fresh.audioUrl,
      timestamps: fresh.timestamps,
    };
    this.qcomSurah = this.currentSurah;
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
    const loadGeneration = ++this.loadGeneration;

    this.currentSurah = surahNumber;
    this.lastReportedAyah = -1;
    this.currentRepeatAyah = -1;
    this.currentRepeatCount = 1;
    this.diagnostics.surahLoadsTotal++;
    this.diagnostics.lastSurahLoadAt = Date.now();

    const immediateAudioUrl = getQuranComChapterAudioUrl(this.opts.reciterId, surahNumber);
    if (!immediateAudioUrl) {
      const msg = 'Could not resolve surah audio for this reciter.';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      return;
    }

    // Prefer a pre-created blob URL backed by downloaded Cache Storage.
    // The critical part is that ended→next must bind synchronously while the
    // browser still grants background continuation rights; awaiting Cache API
    // inside `ended` can miss that window after ~2 surahs on iOS/Android.
    let sourceToBind = immediateAudioUrl;
    const blobUrlBound = this.takePreparedBlobUrl(immediateAudioUrl);
    if (blobUrlBound) {
      sourceToBind = blobUrlBound;
    } else {
      // On initial startup `currentSrc` can remain empty briefly even though
      // `src` is already assigned and play() is pending. Awaiting Cache API
      // here and swapping the source races that first play request, causing
      // intermittent AbortError/silent stalls. Keep the synchronously-bound
      // source and only prepare cached blobs for later chapter handoffs.
      this.prepareOfflineBlobUrl(immediateAudioUrl, surahNumber);
    }
    if (this.destroyed) {
      if (blobUrlBound) { try { URL.revokeObjectURL(blobUrlBound); } catch {} }
      return;
    }

    const sourceChanged = this.bindSource(sourceToBind);
    if (blobUrlBound) this.currentBlobUrl = blobUrlBound;
    // Only kick play() if we actually changed the source (subsequent surahs
    // inside `ended`) or audio is not currently progressing. Calling play()
    // when the element is already in the middle of fetching can race with
    // the synchronous play() from start() and produce an AbortError.
    if (sourceChanged) this.playNow('surah load');

    // Kick off offline blob preparation before any timings/API await. This
    // keeps downloaded next-surah handoffs reliable even if the page is
    // already backgrounded and metadata requests are throttled.
    this.prepareUpcomingOfflineSurahs(surahNumber);

    let cached = peekQuranComCache(this.opts.reciterId, surahNumber);

    if (!cached) {
      // Cold cache — fetch in background. Audio is already playing from
      // the synchronous start; timings simply aren't ready yet for ayah
      // highlighting and seeking. This await is safe because we no longer
      // gate playback on it.
      try {
        const fetched = await fetchChapterAudio(this.opts.reciterId, surahNumber);
        if (this.destroyed || loadGeneration !== this.loadGeneration) return;
        if (fetched) cached = fetched;
      } catch {}
    }

    if (loadGeneration !== this.loadGeneration) return;

    if (!cached) {
      const msg = 'Audio is playing, but verse highlighting is unavailable.';
      this.diagnostics.lastError = msg;
      // Do NOT surface an error toast here — audio is playing fine; only
      // timing-based features (highlighting, seek-to-ayah) are degraded.
      return;
    }

    this.qcomAudio = { ...cached, audioUrl: immediateAudioUrl };
    this.qcomSurah = surahNumber;
    this.deepPrefetchFired = false;

    // Pre-warm the next two surahs so subsequent `ended` handlers always
    // hit cache, even when the screen is off and the JS event loop is
    // throttled.
    if (surahNumber + 1 <= this.opts.surahEnd && surahNumber + 1 <= 114) {
      this.prefetchQuranCom(surahNumber + 1);
    }
    if (surahNumber + 2 <= this.opts.surahEnd && surahNumber + 2 <= 114) {
      this.prefetchQuranCom(surahNumber + 2);
    }

    // Notify UI now that timings are available.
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
  }

  private attachListeners(): void {
    this.audio.addEventListener('play', this.onPlayListener);
    this.audio.addEventListener('pause', this.onPauseListener);
    this.audio.addEventListener('timeupdate', this.onTimeUpdateListener);
    this.audio.addEventListener('ended', this.onEndedListener);
    this.audio.addEventListener('error', this.onErrorListener);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityResync);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.onFocusResync);
      window.addEventListener('pageshow', this.onFocusResync);
    }
    // Run the high-frequency boundary timer whenever we need precise
    // ayah-boundary detection: per-ayah repeats (>1) OR range loop
    // (so the loop snaps back exactly at ayahEnd's end without bleeding
    // into the next ayah).
    if ((this.opts.repeatCount ?? 1) > 1 || this.opts.loop || (this.opts.rangeRepeatCount ?? 1) > 1 || reciteAlong.enabled) {
      this.repeatBoundaryTimer = window.setInterval(() => {
        this.handleRepeatBoundary();
      }, 25);
    }
  }

  private handleTimeUpdate(): void {
    if (this.destroyed || this.prerollActive) return;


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
      this.prepareUpcomingOfflineSurahs(this.currentSurah);
    }

    const repeatTotal = Math.max(1, this.opts.repeatCount ?? 1);
    const ayah = this.estimateAyah();
    if (this.handleRepeatBoundary()) return;

    // Report ayah changes for UI highlighting using exact timings.
    if (ayah !== this.lastReportedAyah) {
      this.lastReportedAyah = ayah;
      this.diagnostics.lastSyncAt = Date.now();
      // Initialize repeat tracking the first time we see an ayah.
      if (this.currentRepeatAyah === -1 || repeatTotal <= 1) {
        this.currentRepeatAyah = ayah;
        this.currentRepeatCount = 1;
        if (repeatTotal > 1) this.opts.onRepeatChange?.(1, repeatTotal);
      }
      this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: ayah });
    }

    // If we're in the final surah, stop early when we cross ayahEnd.
    if (!this.loopingRangeRestart && this.currentSurah === this.opts.surahEnd) {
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

  private handleRepeatBoundary(): boolean {
    const repeatTotal = Math.max(1, this.opts.repeatCount ?? 1);
    if (this.reciteDelay && !reciteAlong.enabled) {
      // Recite-along switched off mid-pause: continue straight away.
      const d = this.reciteDelay;
      this.cancelReciteDelay();
      if (d.resumeTo == null) { this.audio.currentTime = d.endAt; this.handleRangeEnd(); }
      else this.audio.currentTime = d.resumeTo;
      return true;
    }
    if (this.reciteDelay && !this.destroyed && !this.audio.paused && !this.audio.seeking) {
      const d = this.reciteDelay;
      if (Date.now() >= d.until) {
        this.reciteDelay = null;
        this.audio.muted = false;
        reciteAlong.onDelay?.(false);
        if (d.resumeTo == null) {
          this.audio.currentTime = d.endAt;
          this.handleRangeEnd();
        } else {
          // Explicitly advance to the next ayah. Seeking lands on frame
          // boundaries (often a few ms early), which would otherwise be read
          // as the finished ayah's end and re-trigger the pause forever.
          const ts = this.qcomAudio?.timestamps ?? [];
          const nextAyah = ayahFromTimestamps(ts, d.resumeTo + 0.05);
          this.currentRepeatAyah = nextAyah;
          this.currentRepeatCount = 1;
          this.reciteAyah = nextAyah;
          this.reciteSurah = this.currentSurah;
          this.reciteDoneAyah = -1;
          this.lastReportedAyah = nextAyah;
          this.audio.currentTime = d.resumeTo + 0.05;
          this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: nextAyah });
        }
      } else if (this.audio.currentTime >= d.to - 0.4) {
        this.audio.currentTime = d.from;
      }
      return true;
    }
    if (
      this.destroyed ||
      this.prerollActive ||

      (repeatTotal <= 1 && !this.opts.loop && (this.opts.rangeRepeatCount ?? 1) <= 1 && !reciteAlong.enabled) ||
      this.audio.paused ||
      this.audio.seeking ||
      this.loopingRangeRestart ||
      !this.qcomAudio ||
      this.qcomSurah !== this.currentSurah ||
      !Number.isFinite(this.audio.currentTime)
    ) {
      return false;
    }

    const playingAyah = this.estimateAyah();

    // Recite-along overshoot latch: if a timer hiccup let playback jump
    // past the previous ayah's end before we caught it, still give the
    // learner their turn for that ayah instead of silently moving on.
    if (reciteAlong.enabled && this.reciteSurah === this.currentSurah && this.reciteAyah !== -1 && playingAyah !== this.reciteAyah) {
      const ts = this.qcomAudio.timestamps;
      const pi = ts.findIndex((t) => t.ayahNumber === this.reciteAyah);
      const prev = pi >= 0 ? ts[pi] : null;
      const next = pi >= 0 ? ts[pi + 1] : null;
      const overshoot = prev ? this.audio.currentTime - prev.to : Infinity;
      if (prev && next && next.ayahNumber === playingAyah && this.reciteDoneAyah !== this.reciteAyah && overshoot >= -0.4 && overshoot < 3) {
        const ms = (Math.max(0, prev.to - prev.from) * reciteAlong.multiplier + reciteAlong.extraSec) * 1000;
        if (ms > 0) {
          this.reciteDoneAyah = this.reciteAyah;
          this.reciteDelay = { until: Date.now() + ms, from: prev.from, to: Math.min(prev.to, next.from), resumeTo: next.from, endAt: prev.to };
          this.audio.muted = true;
          this.audio.currentTime = Math.max(0, prev.from);
          reciteAlong.onDelay?.(true, this.reciteDelay.until);
          return true;
        }
      }
    }
    if (playingAyah !== this.reciteAyah || this.reciteSurah !== this.currentSurah) {
      this.reciteAyah = playingAyah;
      this.reciteSurah = this.currentSurah;
      this.reciteDoneAyah = -1;
    }

    // Initialize / re-sync to actual playback position. Always trust
    // estimateAyah() so that an initial seek to ayahStart, a manual
    // skip, or a surah change all reset the repeat tracking correctly.
    if (this.currentRepeatAyah === -1 || playingAyah !== this.currentRepeatAyah) {
      // Only reset count if we genuinely moved to a new ayah, not if
      // we just looped back inside the same one.
      if (this.currentRepeatAyah !== playingAyah) {
        this.currentRepeatAyah = playingAyah;
        this.currentRepeatCount = 1;
        this.opts.onRepeatChange?.(1, repeatTotal);
      }
    }

    const segIndex = this.qcomAudio.timestamps.findIndex(
      (t) => t.ayahNumber === this.currentRepeatAyah
    );
    const seg = segIndex >= 0 ? this.qcomAudio.timestamps[segIndex] : null;
    if (!seg) return false;

    const nextSeg = this.qcomAudio.timestamps[segIndex + 1];
    const boundary = nextSeg ? Math.min(seg.to, nextSeg.from) : seg.to;
    const BOUNDARY_LOOKAHEAD = reciteAlong.enabled ? 0.3 : 0.18;
    if (this.audio.currentTime < boundary - BOUNDARY_LOOKAHEAD) return false;

    if (this.currentRepeatCount < repeatTotal) {
      this.audio.currentTime = Math.max(0, seg.from);
      this.currentRepeatCount += 1;
      this.opts.onRepeatChange?.(this.currentRepeatCount, repeatTotal);
      return true;
    }

    const isRangeEnd =
      this.currentSurah === this.opts.surahEnd &&
      this.currentRepeatAyah >= this.opts.ayahEnd;

    // Recite-along pause: hold here (muted replay keeps the OS audio
    // session alive with the screen off) for the learner's turn.
    if (reciteAlong.enabled && (nextSeg || isRangeEnd)) {
      const dur = Math.max(0, seg.to - seg.from);
      const ms = (dur * reciteAlong.multiplier + reciteAlong.extraSec) * 1000;
      if (ms > 0) {
        this.reciteDoneAyah = this.currentRepeatAyah;
        this.reciteDelay = { until: Date.now() + ms, from: seg.from, to: boundary, resumeTo: nextSeg ? nextSeg.from : null, endAt: seg.to };
        this.audio.muted = true;
        this.audio.currentTime = Math.max(0, seg.from);
        reciteAlong.onDelay?.(true, this.reciteDelay.until);
        return true;
      }
    }

    // Final repeat finished. If this was the last ayah of the user's
    // selected range, stop now instead of bleeding into the next ayah.
    if (isRangeEnd) {
      // Pin currentTime exactly at the boundary so handleRangeEnd's
      // currentTime >= lastSeg.to check passes immediately.
      this.audio.currentTime = seg.to;
      this.handleRangeEnd();
      return true;
    }

    // Final repeat finished for this ayah. Let playback cross the real
    // timestamp boundary naturally; the next timer tick after `estimateAyah()`
    // changes will reset repeat tracking for the next ayah. Pre-incrementing
    // here happens while currentTime still belongs to the old ayah, causing the
    // re-sync above to snap back and loop the first ayah forever.
    return false;
  }

  private handleRangeEnd(): void {
    const rangeTotal = Math.max(1, this.opts.rangeRepeatCount ?? 1);
    if (this.opts.loop || this.currentRangeRepeat < rangeTotal) {
      this.currentRangeRepeat += 1;
      this.opts.onRangeRepeatChange?.(this.currentRangeRepeat, rangeTotal);
      this.restartLoopRange();
    } else {
      this.audio.pause();
      this.opts.onEnded?.();
    }
  }

  private restartLoopRange(): void {
    this.loopingRangeRestart = true;
    this.currentRepeatAyah = -1;
    this.currentRepeatCount = 1;
    this.lastReportedAyah = -1;

    const finishRestart = () => {
      if (this.destroyed) return;
      this.seekToAyah(this.opts.ayahStart);
      const ayah = this.opts.ayahStart;
      this.currentRepeatAyah = ayah;
      this.currentRepeatCount = 1;
      this.opts.onRepeatChange?.(1, Math.max(1, this.opts.repeatCount ?? 1));
      this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: ayah });
      this.playNow('range loop restart');
      window.setTimeout(() => { this.loopingRangeRestart = false; }, 120);
    };

    if (this.currentSurah === this.opts.surahStart && this.qcomAudio && this.qcomSurah === this.currentSurah) {
      finishRestart();
    } else {
      void this.loadSurah(this.opts.surahStart, this.opts.ayahStart).then(finishRestart);
    }
  }

  private handleEnded(): void {
    if (this.destroyed) return;
    if (this.prerollActive) {
      this.finishBismillahPreroll();
      return;
    }
    this.advanceToNextSurah();
  }

  private advanceToNextSurah(): void {
    if (this.destroyed) return;
    if (this.currentSurah >= this.opts.surahEnd) {
      const rangeTotal = Math.max(1, this.opts.rangeRepeatCount ?? 1);
      if (this.opts.loop || this.currentRangeRepeat < rangeTotal) {
        this.currentRangeRepeat += 1;
        this.opts.onRangeRepeatChange?.(this.currentRangeRepeat, rangeTotal);
        if (!this.startBismillahPreroll(this.opts.surahStart, this.opts.ayahStart)) {
          this.loadSurah(this.opts.surahStart, this.opts.ayahStart);
        }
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
    if (this.startBismillahPreroll(next, 1)) {
      this.opts.onTrackChange?.({ surahNumber: next, ayahNumber: 1 });
      return;
    }
    this.loadSurah(next, 1);
  }

}
