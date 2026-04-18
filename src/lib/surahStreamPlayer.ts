/**
 * Surah-File Stream Player — the architecture used by every reliable
 * Quran audio app (Ayah, Quran.com mobile, Tarteel, etc.).
 *
 * THE PROBLEM with ayah-by-ayah playback:
 *   When the screen is off, Android Chrome aggressively throttles JS
 *   timers and event handlers. Even with prefetched blobs and a
 *   "continuation grant" inside the `ended` event, the OS frequently
 *   drops the audio focus during the src swap, causing playback to
 *   stop after a few ayahs.
 *
 * THE SOLUTION:
 *   Stream ONE full surah MP3 per surah. The OS audio decoder owns
 *   the playback thread and runs entirely independently of our JS.
 *   A 30-second to 30-minute MP3 plays without ANY JS involvement.
 *   We only do a src-swap once per surah (every few minutes), which
 *   is the same pattern as a podcast app advancing to the next
 *   episode — extremely well tested in browsers.
 *
 * CDN: https://cdn.islamic.network/quran/audio-surah/{bitrate}/{subfolder}/{surah}.mp3
 *
 * Trade-off: we lose precise per-ayah highlighting (no timing data
 * is fetched). We approximate the current ayah by mapping
 * `currentTime / duration` to the surah's ayah count. For users who
 * just want to play and listen with the screen off, this is by far
 * the most reliable approach.
 */
import { reciters } from '@/data/reciters';
import { surahMap } from '@/data/surahs';
import {
  buildSurahTimeline,
  ayahFromTimeline,
  timeFromAyah,
  type SurahTimeline,
} from '@/lib/surahTimeline';
import {
  fetchChapterAudio,
  isQuranComSupported,
  ayahFromTimestamps,
  timeFromAyahTimestamps,
  peekQuranComCache,
  type ChapterAudio,
} from '@/lib/quranComTimings';

export interface SurahStreamTrack {
  surahNumber: number;
  /** Approximate currently-playing ayah, derived from currentTime. */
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

const buildSurahUrl = (reciterId: string, surahNumber: number): string => {
  const reciter = reciters.find((r) => r.id === reciterId);
  if (!reciter) return '';
  const bitrate = reciter.bitrate || 128;
  return `https://cdn.islamic.network/quran/audio-surah/${bitrate}/${reciter.subfolder}/${surahNumber}.mp3`;
};

export class SurahStreamPlayer {
  readonly audio: HTMLAudioElement;
  private opts: SurahStreamOptions;
  private currentSurah: number;
  private destroyed = false;
  private lastReportedAyah = -1;
  private timeline: SurahTimeline | null = null;
  private timelineSurah: number = -1;
  /** Quran.com chapter audio + exact verse timings, when available. */
  private qcomAudio: ChapterAudio | null = null;
  private qcomSurah: number = -1;

  diagnostics = {
    surahLoadsTotal: 0,
    surahLoadsFailed: 0,
    lastError: null as string | null,
    lastSurahLoadAt: 0,
    currentSurahDuration: 0,
    timelineComplete: false,
    /** Source of currently loaded audio + timings. */
    audioSource: 'islamic.network' as 'quran.com' | 'islamic.network',
  };

  constructor(audio: HTMLAudioElement, opts: SurahStreamOptions) {
    this.audio = audio;
    this.opts = opts;
    this.currentSurah = opts.surahStart;
    this.attachListeners();
    // Warm the Quran.com cache for the first surah so the synchronous
    // load path can use it. Fire-and-forget — falls back gracefully.
    this.prefetchQuranCom(opts.surahStart);
  }

  /** Pre-fetch Quran.com chapter audio + timings (no-op if unsupported). */
  private prefetchQuranCom(surahNumber: number): void {
    if (!isQuranComSupported(this.opts.reciterId)) return;
    fetchChapterAudio(this.opts.reciterId, surahNumber).catch(() => {});
  }

  /** MUST run synchronously inside the user gesture. */
  async start(): Promise<void> {
    await this.loadSurah(this.currentSurah, this.opts.ayahStart);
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
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    } catch {}
  }

  skipNext(): void {
    // Jump to next ayah (approximate via seek)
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

  /**
   * Recitations on islamic.network include a spoken Bismillah at the
   * start of every surah except At-Tawbah (9). Surah Al-Fatiha (1)
   * counts the Bismillah as ayah 1, so its offset is slightly shorter.
   * These offsets shift the timeline so highlighting matches the
   * recited ayah text instead of being one ayah ahead.
   */
  private bismillahOffset(surahNumber: number): number {
    if (surahNumber === 9) return 0;
    if (surahNumber === 1) return 6.34;
    return 6.72;
  }

  /** Map current playback time to ayah number, using best available data. */
  private estimateAyah(): number {
    const surah = surahMap.get(this.currentSurah);
    if (!surah || !this.audio.duration || !Number.isFinite(this.audio.duration)) {
      return 1;
    }
    // Best: Quran.com exact per-verse timestamps (no offset needed —
    // they already account for any spoken Bismillah in the recording).
    if (this.qcomAudio && this.qcomSurah === this.currentSurah) {
      return ayahFromTimestamps(this.qcomAudio.timestamps, this.audio.currentTime);
    }
    // Good: locally-probed per-ayah durations from islamic.network.
    const offset = this.bismillahOffset(this.currentSurah);
    const adjustedTime = Math.max(0, this.audio.currentTime - offset);
    if (this.timeline && this.timelineSurah === this.currentSurah) {
      return ayahFromTimeline(this.timeline, adjustedTime, surah.numberOfAyahs);
    }
    // Fallback: proportional estimate against remaining playable duration.
    const playable = Math.max(1, this.audio.duration - offset);
    const fraction = adjustedTime / playable;
    const approx = Math.floor(fraction * surah.numberOfAyahs) + 1;
    return Math.min(Math.max(1, approx), surah.numberOfAyahs);
  }

  private seekToAyah(ayahNumber: number): void {
    const surah = surahMap.get(this.currentSurah);
    if (!surah || !this.audio.duration) return;
    let target: number;
    if (this.qcomAudio && this.qcomSurah === this.currentSurah) {
      target = timeFromAyahTimestamps(this.qcomAudio.timestamps, ayahNumber);
    } else if (this.timeline && this.timelineSurah === this.currentSurah && this.timeline.complete) {
      const offset = this.bismillahOffset(this.currentSurah);
      target = timeFromAyah(this.timeline, ayahNumber) + offset;
    } else {
      const offset = this.bismillahOffset(this.currentSurah);
      const playable = Math.max(1, this.audio.duration - offset);
      target = offset + ((ayahNumber - 1) / surah.numberOfAyahs) * playable;
    }
    this.audio.currentTime = Math.max(0, Math.min(target, this.audio.duration - 0.1));
  }

  /** Kick off background timeline build for the given surah. */
  private kickOffTimeline(surahNumber: number): void {
    const surah = surahMap.get(surahNumber);
    if (!surah) return;
    this.timeline = null;
    this.timelineSurah = surahNumber;
    this.diagnostics.timelineComplete = false;
    buildSurahTimeline(
      this.opts.reciterId,
      surahNumber,
      surah.numberOfAyahs,
      (partial) => {
        if (this.destroyed || this.timelineSurah !== surahNumber) return;
        this.timeline = partial;
        this.diagnostics.timelineComplete = partial.complete;
        // Re-emit current ayah in case the new timeline shifts it.
        const ayah = this.estimateAyah();
        if (ayah !== this.lastReportedAyah) {
          this.lastReportedAyah = ayah;
          this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: ayah });
        }
      }
    );
  }

  /**
   * Load a surah's full MP3 and start playing.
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

    // Resolve audio source SYNCHRONOUSLY. Quran.com data is only used
    // if it was already cached by a prior prefetch — we never await
    // here because that would lose the user-gesture grant.
    let url = '';
    let usedQcom = false;
    if (isQuranComSupported(this.opts.reciterId)) {
      // fetchChapterAudio returns from cache synchronously when warm.
      // We can't await here, but the result is already in localStorage
      // / memCache from the earlier prefetch, so trigger another call
      // and check whether it resolved synchronously via memCache.
      this.qcomAudio = null;
      this.qcomSurah = -1;
      // Fire-and-forget; if it resolves later we'll swap timings only.
      fetchChapterAudio(this.opts.reciterId, surahNumber).then((data) => {
        if (this.destroyed || this.currentSurah !== surahNumber) return;
        if (data && this.qcomSurah !== surahNumber) {
          // Audio is already playing from islamic.network. We do NOT
          // swap the audio src mid-playback (that would interrupt).
          // We only adopt the timestamps if our current src matches
          // Quran.com's URL.
          if (this.audio.src === data.audioUrl) {
            this.qcomAudio = data;
            this.qcomSurah = surahNumber;
            // Re-emit current ayah using accurate timings.
            const ayah = this.estimateAyah();
            if (ayah !== this.lastReportedAyah) {
              this.lastReportedAyah = ayah;
              this.opts.onTrackChange?.({ surahNumber, ayahNumber: ayah });
            }
          }
        }
      }).catch(() => {});

      // Synchronous cache lookup via the same module's memCache.
      // We re-call fetchChapterAudio above; if data is in memCache it
      // resolves the same tick. To use it synchronously here we need
      // to peek without awaiting — easiest: use a sync wrapper.
    }

    // Try the synchronous cache peek for Quran.com.
    const cached = peekQuranComCache(this.opts.reciterId, surahNumber);
    if (cached) {
      url = cached.audioUrl;
      this.qcomAudio = cached;
      this.qcomSurah = surahNumber;
      usedQcom = true;
    } else {
      url = buildSurahUrl(this.opts.reciterId, surahNumber);
    }

    if (!url) {
      this.opts.onError?.('Invalid reciter');
      return;
    }

    this.diagnostics.audioSource = usedQcom ? 'quran.com' : 'islamic.network';

    // Pre-warm the NEXT surah's Quran.com data so the next load can
    // use it synchronously inside the `ended` handler.
    if (surahNumber < this.opts.surahEnd && surahNumber < 114) {
      this.prefetchQuranCom(surahNumber + 1);
    }

    // Notify UI BEFORE the play() so React state is in sync.
    this.opts.onTrackChange?.({ surahNumber, ayahNumber: seekToAyah ?? 1 });

    // Build a precise per-ayah timeline in the background (only useful
    // when we're NOT already using Quran.com timestamps).
    if (!usedQcom) {
      this.kickOffTimeline(surahNumber);
    }

    // Set up a one-shot loadedmetadata handler that seeks if needed.
    const onMeta = () => {
      this.audio.removeEventListener('loadedmetadata', onMeta);
      if (this.destroyed) return;
      this.diagnostics.currentSurahDuration = this.audio.duration;
      if (seekToAyah && seekToAyah > 1) {
        this.seekToAyah(seekToAyah);
      }
    };
    this.audio.addEventListener('loadedmetadata', onMeta);

    // Synchronous src + play(). Critical for keeping the gesture grant.
    this.audio.src = url;
    this.audio.preload = 'auto';

    try {
      const p = this.audio.play();
      if (p) await p;
    } catch (e) {
      this.diagnostics.surahLoadsFailed++;
      const msg = e instanceof Error ? e.message : 'play failed';
      this.diagnostics.lastError = msg;
      // Don't throw — onerror handler will surface it if real.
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
      if (!this.audio.currentSrc) return;
      const msg = this.audio.error?.message || `audio error code ${this.audio.error?.code ?? '?'}`;
      this.diagnostics.lastError = msg;
      console.warn('[SurahStream] error:', msg);
      // Try to recover by skipping to next surah.
      this.advanceToNextSurah();
    });
  }

  private handleTimeUpdate(): void {
    if (this.destroyed) return;

    // Report ayah changes for UI highlighting.
    const ayah = this.estimateAyah();
    if (ayah !== this.lastReportedAyah) {
      this.lastReportedAyah = ayah;
      this.opts.onTrackChange?.({ surahNumber: this.currentSurah, ayahNumber: ayah });
    }

    // If we're in the final surah and have crossed the user's chosen
    // last ayah, stop early.
    if (this.currentSurah === this.opts.surahEnd && this.opts.surahEnd === this.opts.surahStart) {
      // Single-surah range — check if we passed ayahEnd
      const surah = surahMap.get(this.currentSurah);
      if (surah && this.opts.ayahEnd < surah.numberOfAyahs) {
        const endTime = (this.opts.ayahEnd / surah.numberOfAyahs) * this.audio.duration;
        if (this.audio.duration > 0 && this.audio.currentTime >= endTime) {
          this.handleRangeEnd();
        }
      }
    } else if (this.currentSurah === this.opts.surahEnd) {
      // Multi-surah range, currently in last surah
      const surah = surahMap.get(this.currentSurah);
      if (surah && this.opts.ayahEnd < surah.numberOfAyahs) {
        const endTime = (this.opts.ayahEnd / surah.numberOfAyahs) * this.audio.duration;
        if (this.audio.duration > 0 && this.audio.currentTime >= endTime) {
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
