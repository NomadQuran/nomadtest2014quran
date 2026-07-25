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
import { getCachedAudioBlob, getCachedSurahAudioBlob, buildMergedRangeBlob, type MergedRangeSegment } from '@/lib/audioOfflineCache';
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
  loop?: boolean;
  /** How many times to repeat each ayah before advancing. Default 1. */
  repeatCount?: number;
  /**
   * How many times to play the whole range before stopping (default 1).
   * `loop: true` overrides this and plays forever.
   */
  rangeRepeatCount?: number;
  /** Called when the per-ayah repeat counter changes (1-based). */
  onRepeatChange?: (currentRepeat: number, total: number) => void;
  /** Called when the whole-range repeat counter changes (1-based). */
  onRangeRepeatChange?: (currentRepeat: number, total: number) => void;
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
  /** When non-null, the entire range plays from one merged offline blob. */
  private mergedSegments: MergedRangeSegment[] | null = null;
  private mergedAyahLookup: Map<number, MergedRangeSegment> | null = null;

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
      loop || this.opts.repeatCount > 1 || this.opts.rangeRepeatCount > 1;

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

    // Merged-range mode was chosen because no repeats/loop were needed.
    // If the user just enabled one, drop the merged blob so the per-surah
    // timing engine can enforce boundaries. Audio keeps playing from the
    // merged source until the next surah advance, which then loads via
    // the normal path.
    if (needsTimer && this.mergedSegments) {
      this.mergedSegments = null;
      this.mergedAyahLookup = null;
    }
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
    // Bind a network source synchronously inside the user gesture so iOS
    // grants playback permission. We swap to the merged offline blob
    // moments later if the entire range turned out to be downloaded.
    this.bindSource(immediateAudioUrl);
    this.playNow('initial range start');

    // Try the screen-off-safe merged-blob path. This is the Quran.com
    // iOS approach in spirit: hand the OS audio decoder ONE long file
    // for the whole range so background continuation never depends on
    // the JS event loop firing `ended` handlers.
    void this.tryActivateMergedRangePlayback();

    this.prepareUpcomingOfflineSurahs(this.currentSurah);
    void this.loadSurah(this.currentSurah, this.opts.ayahStart);
  }

  private async tryActivateMergedRangePlayback(): Promise<void> {
    // Loop + per-ayah repeats still need the per-surah timing engine,
    // so skip merged mode in those cases.
    if (this.opts.loop || (this.opts.repeatCount ?? 1) > 1 || (this.opts.rangeRepeatCount ?? 1) > 1) return;
    // Online: keep the continuous Quran.com chapter recording bound —
    // stitching per-ayah files together produces audible gaps and
    // per-file mastering shifts that sound worse than the chapter MP3.
    // Merged-blob mode is reserved for offline playback where the
    // chapter file isn't available.
    if (typeof navigator !== 'undefined' && navigator.onLine) return;

    try {
      const merged = await buildMergedRangeBlob(
        this.opts.reciterId,
        this.opts.surahStart,
        this.opts.ayahStart,
        this.opts.surahEnd,
        this.opts.ayahEnd,
      );
      if (this.destroyed || !merged) return;
      // Once activated, loadSurah() side effects (timings fetch, etc.)
      // are still useful for nicer ayah highlighting on first surah,
      // but range advancement is now driven entirely by the merged blob.
      this.mergedSegments = merged.segments;
      this.mergedAyahLookup = new Map(
        merged.segments.map((s) => [s.surahNumber * 1000 + s.ayahNumber, s]),
      );
      const blobUrl = URL.createObjectURL(merged.blob);
      // Preserve currentTime if the user already started playing — for
      // the first surah, the merged blob's start aligns with ayahStart.
      const wasPlaying = !this.audio.paused;
      this.bindSource(blobUrl);
      this.currentBlobUrl = blobUrl;
      if (wasPlaying) this.playNow('merged range activate');
      this.diagnostics.audioSource = 'quran.com';
    } catch {
      /* fall back to chained playback silently */
    }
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
    this.mergedSegments = null;
    this.mergedAyahLookup = null;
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
    getCachedAudioBlob(networkUrl).then((blob) => blob || getCachedSurahAudioBlob(this.opts.reciterId, surahNumber)).then((blob) => {
      this.pendingBlobPrepares.delete(networkUrl);
      if (!blob || this.destroyed || this.preparedAudioBlobs.has(networkUrl)) return;
      this.preparedAudioBlobs.set(networkUrl, blob);
    }).catch(() => {
      this.pendingBlobPrepares.delete(networkUrl);
    });
  }

  private async createOfflineObjectUrl(networkUrl: string, surahNumber: number): Promise<string | null> {
    const blob = await getCachedAudioBlob(networkUrl) || await getCachedSurahAudioBlob(this.opts.reciterId, surahNumber);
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
          if (e instanceof Error && e.name === 'NotAllowedError') {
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
    this.createOfflineObjectUrl(networkUrl, this.currentSurah).then((blobUrl) => {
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
    if (this.mergedSegments) {
      const seg = this.findMergedSegmentAt(this.audio.currentTime);
      if (seg) {
        // Side-effect: keep currentSurah in sync as we cross surah boundaries
        // inside the merged blob, so UI/track callbacks remain accurate.
        if (seg.surahNumber !== this.currentSurah) this.currentSurah = seg.surahNumber;
        return seg.ayahNumber;
      }
    }
    if (this.qcomAudio && this.qcomSurah === this.currentSurah) {
      return ayahFromTimestamps(this.qcomAudio.timestamps, this.audio.currentTime);
    }
    return 1;
  }

  private findMergedSegmentAt(time: number): MergedRangeSegment | null {
    if (!this.mergedSegments) return null;
    // Binary search by `from`.
    let lo = 0, hi = this.mergedSegments.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = this.mergedSegments[mid];
      if (time < s.from) hi = mid - 1;
      else if (time >= s.to) lo = mid + 1;
      else return s;
    }
    // After last segment → return last.
    return this.mergedSegments[Math.min(lo, this.mergedSegments.length - 1)] ?? null;
  }

  private seekToAyah(ayahNumber: number): void {
    if (!this.audio.duration) return;
    if (this.mergedSegments && this.mergedAyahLookup) {
      const key = this.currentSurah * 1000 + ayahNumber;
      const seg = this.mergedAyahLookup.get(key);
      if (seg) {
        this.audio.currentTime = Math.max(0, Math.min(seg.from, this.audio.duration - 0.1));
        return;
      }
    }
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
    let blobUrlBound = this.takePreparedBlobUrl(immediateAudioUrl);
    if (blobUrlBound) {
      sourceToBind = blobUrlBound;
    } else if (!this.audio.currentSrc) {
      try {
        const blobUrl = await this.createOfflineObjectUrl(immediateAudioUrl, surahNumber);
        if (blobUrl && !this.destroyed) {
          sourceToBind = blobUrl;
          blobUrlBound = blobUrl;
        }
      } catch { /* fall through to network URL */ }
    } else {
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
        if (this.destroyed) return;
        if (fetched) cached = fetched;
      } catch {}
    }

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
    if ((this.opts.repeatCount ?? 1) > 1 || this.opts.loop || (this.opts.rangeRepeatCount ?? 1) > 1) {
      this.repeatBoundaryTimer = window.setInterval(() => {
        this.handleRepeatBoundary();
      }, 25);
    }
  }

  private handleTimeUpdate(): void {
    if (this.destroyed) return;

    // Halfway-mark deeper prefetch — by this point the next surah's
    // timings + MP3 should already be cached, but reissue the request
    // anyway in case the initial prefetch failed (network race) or got
    // throttled before the audio body landed in the SW cache.
    // Skip the prefetch loop entirely when the merged blob is active —
    // the whole range is already in memory and bound as one source.
    const dur = this.audio.duration;
    if (
      !this.mergedSegments &&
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
    // (Skipped in merged mode — the blob already ends exactly at ayahEnd.)
    if (!this.mergedSegments && !this.loopingRangeRestart && this.currentSurah === this.opts.surahEnd) {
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
    if (
      this.destroyed ||
      (repeatTotal <= 1 && !this.opts.loop && (this.opts.rangeRepeatCount ?? 1) <= 1) ||
      this.audio.paused ||
      this.audio.seeking ||
      this.loopingRangeRestart ||
      !this.qcomAudio ||
      this.qcomSurah !== this.currentSurah ||
      !Number.isFinite(this.audio.currentTime)
    ) {
      return false;
    }

    // Initialize / re-sync to actual playback position. Always trust
    // estimateAyah() so that an initial seek to ayahStart, a manual
    // skip, or a surah change all reset the repeat tracking correctly.
    const playingAyah = this.estimateAyah();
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
    const BOUNDARY_LOOKAHEAD = 0.18;
    if (this.audio.currentTime < boundary - BOUNDARY_LOOKAHEAD) return false;

    if (this.currentRepeatCount < repeatTotal) {
      this.audio.currentTime = Math.max(0, seg.from);
      this.currentRepeatCount += 1;
      this.opts.onRepeatChange?.(this.currentRepeatCount, repeatTotal);
      return true;
    }

    // Final repeat finished. If this was the last ayah of the user's
    // selected range, stop now instead of bleeding into the next ayah.
    if (
      this.currentSurah === this.opts.surahEnd &&
      this.currentRepeatAyah >= this.opts.ayahEnd
    ) {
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
    // Merged blob = entire selected range in one source. `ended` here
    // genuinely means the user's range finished playing.
    if (this.mergedSegments) {
      this.opts.onEnded?.();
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
