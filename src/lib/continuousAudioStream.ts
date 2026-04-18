/**
 * Continuous audio stream player using MediaSource Extensions (MSE).
 *
 * The fundamental problem with screen-off playback on Android (Samsung
 * Chrome especially) is that the browser suspends the JS thread after a
 * few minutes. Each ayah is a separate MP3 file, so a JS-driven
 * "swap audio.src on `ended`" approach inevitably stalls — the `ended`
 * event handler never gets to run.
 *
 * This module instead concatenates ayah MP3s into ONE continuous stream
 * via MediaSource. The OS audio decoder runs in a dedicated process
 * unaffected by JS throttling, so already-buffered audio keeps playing
 * even if Chrome freezes the tab. When JS gets a CPU slice it tops up
 * the buffer.
 *
 * The player buffers ~10 ayahs (~5 minutes) ahead and prunes already-
 * played audio to keep memory bounded across the full 6,236-ayah Quran.
 */

import { getAudioUrl } from '@/data/reciters';
import { AYAH_COUNT_BY_SURAH } from '@/lib/audioOfflineCache';

export interface StreamTrack {
  surahNumber: number;
  ayahNumber: number;
  /** Start position of this segment in `audio.currentTime` seconds. */
  startTime: number;
  /** Duration in seconds (filled in once decoded). */
  duration: number | null;
}

export interface ContinuousStreamOptions {
  reciterId: string;
  surahStart: number;
  ayahStart: number;
  /** Last surah to include, inclusive. */
  surahEnd: number;
  /** Last ayah of `surahEnd`, inclusive. */
  ayahEnd: number;
  /** If true, repeats the entire range from start when finished. */
  loop?: boolean;
  /** Repeat each ayah this many times before advancing. Default 1. */
  repeatCount?: number;
  /** Whether the range was started with continueNextSurah semantics. */
  continueNextSurah?: boolean;
  onTrackChange?: (track: StreamTrack | null) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
}

/** Number of ayahs to keep buffered ahead of the current playback position. */
const BUFFER_AHEAD_AYAHS = 10;

/** SourceBuffer can only hold ~50 MB safely on mobile; prune behind us. */
const PRUNE_BEHIND_SECONDS = 60;

/** MIME type used for MP3 in MSE. */
const MIME_MP3 = 'audio/mpeg';

export function isMSEAudioSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof MediaSource === 'undefined') return false;
  try {
    return MediaSource.isTypeSupported(MIME_MP3);
  } catch {
    return false;
  }
}

interface PendingSegment {
  surahNumber: number;
  ayahNumber: number;
  data: ArrayBuffer;
}

export class ContinuousAudioStream {
  readonly audio: HTMLAudioElement;
  private mediaSource: MediaSource | null = null;
  private sourceBuffer: SourceBuffer | null = null;
  private objectUrl: string | null = null;

  private opts: ContinuousStreamOptions;
  private tracks: StreamTrack[] = [];
  private currentTrackIndex = -1;
  private appendQueue: PendingSegment[] = [];
  private isAppending = false;
  private pruneTimer: number | null = null;

  /** Sequence of {surah, ayah} we still need to fetch and append. */
  private upcoming: Array<{ surahNumber: number; ayahNumber: number; repeatRemaining: number }> = [];
  private fetchInFlight = 0;
  private destroyed = false;
  private endedEmitted = false;

  /** Diagnostics — read by AudioDiagnostics panel. */
  diagnostics = {
    appendsTotal: 0,
    fetchesTotal: 0,
    fetchesFailed: 0,
    lastError: null as string | null,
    lastAppendAt: 0,
  };

  constructor(audio: HTMLAudioElement, opts: ContinuousStreamOptions) {
    this.audio = audio;
    this.opts = opts;
    this.buildUpcomingQueue();
    this.attachMediaSource();
    this.attachAudioListeners();
  }

  // ─────────────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────────────

  async play(): Promise<void> {
    try {
      await this.audio.play();
      if ('mediaSession' in navigator) {
        const track = this.getCurrentTrack();
        if (track) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: `Ayah ${track.ayahNumber}`,
            album: `Surah ${track.surahNumber}`,
          });
          navigator.mediaSession.playbackState = 'playing';
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'play failed';
      this.diagnostics.lastError = msg;
      this.opts.onError?.(msg);
      throw e;
    }
  }

  pause(): void {
    this.audio.pause();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'paused';
    }
  }

  stop(): void {
    this.destroyed = true;
    this.audio.pause();
    if (this.pruneTimer !== null) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
    try {
      if (this.sourceBuffer && this.mediaSource && this.mediaSource.readyState === 'open') {
        try { this.sourceBuffer.abort(); } catch { }
      }
      if (this.mediaSource && this.mediaSource.readyState === 'open') {
        try { this.mediaSource.endOfStream(); } catch { }
      }
    } catch { }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.audio.removeAttribute('src');
    try { this.audio.load(); } catch { }
  }

  /** Seek to the next ayah in the timeline. */
  skipNext(): void {
    const next = this.tracks[this.currentTrackIndex + 1];
    if (next) {
      this.audio.currentTime = next.startTime + 0.01;
    }
  }

  skipPrev(): void {
    const prev = this.tracks[this.currentTrackIndex - 1];
    if (prev) {
      this.audio.currentTime = prev.startTime + 0.01;
    } else if (this.tracks[0]) {
      this.audio.currentTime = this.tracks[0].startTime;
    }
  }

  getCurrentTrack(): StreamTrack | null {
    return this.tracks[this.currentTrackIndex] ?? null;
  }

  getBufferedAheadSeconds(): number {
    if (!this.audio.buffered.length) return 0;
    const end = this.audio.buffered.end(this.audio.buffered.length - 1);
    return Math.max(0, end - this.audio.currentTime);
  }

  // ─────────────────────────────────────────────────────────────────────
  // Setup
  // ─────────────────────────────────────────────────────────────────────

  private buildUpcomingQueue(): void {
    const repeat = Math.max(1, this.opts.repeatCount ?? 1);
    const items: Array<{ surahNumber: number; ayahNumber: number; repeatRemaining: number }> = [];
    let surah = this.opts.surahStart;
    let ayah = this.opts.ayahStart;

    while (surah <= this.opts.surahEnd) {
      const total = AYAH_COUNT_BY_SURAH[surah - 1] || 0;
      const lastAyah = surah === this.opts.surahEnd ? this.opts.ayahEnd : total;
      for (let a = ayah; a <= lastAyah; a++) {
        for (let r = 0; r < repeat; r++) {
          items.push({ surahNumber: surah, ayahNumber: a, repeatRemaining: 0 });
        }
      }
      surah++;
      ayah = 1;
    }

    this.upcoming = items;
  }

  private attachMediaSource(): void {
    const ms = new MediaSource();
    this.mediaSource = ms;
    this.objectUrl = URL.createObjectURL(ms);
    this.audio.src = this.objectUrl;

    ms.addEventListener('sourceopen', () => {
      if (this.destroyed) return;
      try {
        const sb = ms.addSourceBuffer(MIME_MP3);
        sb.mode = 'sequence';
        this.sourceBuffer = sb;
        sb.addEventListener('updateend', () => this.processAppendQueue());
        sb.addEventListener('error', (e) => {
          this.diagnostics.lastError = 'SourceBuffer error';
          this.opts.onError?.('SourceBuffer error');
        });
        this.refillBuffer();
        this.pruneTimer = window.setInterval(() => this.pruneBehind(), 10_000);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'addSourceBuffer failed';
        this.diagnostics.lastError = msg;
        this.opts.onError?.(msg);
      }
    });

    ms.addEventListener('sourceended', () => {
      if (!this.endedEmitted && !this.opts.loop) {
        this.endedEmitted = true;
        this.opts.onEnded?.();
      }
    });
  }

  private attachAudioListeners(): void {
    this.audio.addEventListener('play', () => this.opts.onPlay?.());
    this.audio.addEventListener('pause', () => this.opts.onPause?.());
    this.audio.addEventListener('timeupdate', () => {
      this.handleTimeUpdate();
      if ('mediaSession' in navigator && this.audio.duration > 0) {
        navigator.mediaSession.setPositionState({
          duration: this.audio.duration,
          playbackRate: this.audio.playbackRate,
          position: this.audio.currentTime,
        });
      }
    });
    this.audio.addEventListener('ended', () => {
      if (!this.opts.loop) {
        this.opts.onEnded?.();
        return;
      }
      this.buildUpcomingQueue();
      this.tracks = [];
      this.currentTrackIndex = -1;
      this.endedEmitted = false;
      this.stop();
      this.destroyed = false;
      this.attachMediaSource();
      this.audio.play().catch(() => { });
    });
  }

  // ─────────────────────────────────────────────────────────────────────
  // Buffer management
  // ─────────────────────────────────────────────────────────────────────

  private async refillBuffer(): Promise<void> {
    if (this.destroyed) return;
    const playedCount = Math.max(0, this.currentTrackIndex);
    const queued = this.tracks.length - playedCount;
    const want = BUFFER_AHEAD_AYAHS - queued - this.fetchInFlight;
    if (want <= 0) return;

    for (let i = 0; i < want; i++) {
      const next = this.upcoming.shift();
      if (!next) break;
      this.fetchAndAppend(next.surahNumber, next.ayahNumber);
    }

    if (this.upcoming.length === 0 && this.fetchInFlight === 0 && this.appendQueue.length === 0) {
      this.endStreamSoon();
    }
  }

  private async fetchAndAppend(surahNumber: number, ayahNumber: number): Promise<void> {
    this.fetchInFlight++;
    this.diagnostics.fetchesTotal++;
    try {
      const url = getAudioUrl(this.opts.reciterId, surahNumber, ayahNumber);
      const resp = await fetch(url);
      if (!resp.ok && resp.type !== 'opaque') {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.arrayBuffer();
      this.appendQueue.push({ surahNumber, ayahNumber, data });
      this.processAppendQueue();
    } catch (e) {
      this.diagnostics.fetchesFailed++;
      this.diagnostics.lastError = e instanceof Error ? e.message : 'fetch failed';
      this.opts.onError?.(`Failed to fetch ayah ${surahNumber}:${ayahNumber}`);
    } finally {
      this.fetchInFlight--;
      this.refillBuffer();
    }
  }

  private processAppendQueue(): void {
    if (this.destroyed) return;
    if (this.isAppending) return;
    if (!this.sourceBuffer || this.sourceBuffer.updating) return;
    const next = this.appendQueue.shift();
    if (!next) return;

    this.isAppending = true;
    try {
      const prevBufferedEnd =
        this.sourceBuffer.buffered.length > 0
          ? this.sourceBuffer.buffered.end(this.sourceBuffer.buffered.length - 1)
          : 0;

      this.tracks.push({
        surahNumber: next.surahNumber,
        ayahNumber: next.ayahNumber,
        startTime: prevBufferedEnd,
        duration: null,
      });

      this.sourceBuffer.appendBuffer(next.data);
      this.diagnostics.appendsTotal++;
      this.diagnostics.lastAppendAt = Date.now();
    } catch (e) {
      this.isAppending = false;
      const msg = e instanceof Error ? e.message : 'appendBuffer failed';
      this.diagnostics.lastError = msg;
      if (e instanceof Error && e.name === 'QuotaExceededError') {
        this.pruneBehind(true);
        this.appendQueue.unshift(next);
        setTimeout(() => this.processAppendQueue(), 100);
        return;
      }
      this.opts.onError?.(msg);
    }

    const sb = this.sourceBuffer;
    const onDone = () => {
      this.isAppending = false;
      sb.removeEventListener('updateend', onDone);
      const lastIdx = this.tracks.length - 1;
      const track = this.tracks[lastIdx];
      if (track && sb.buffered.length > 0) {
        const end = sb.buffered.end(sb.buffered.length - 1);
        track.duration = Math.max(0, end - track.startTime);
      }
      this.processAppendQueue();
      this.refillBuffer();
    };
    sb.addEventListener('updateend', onDone);
  }

  private pruneBehind(aggressive = false): void {
    if (!this.sourceBuffer || this.sourceBuffer.updating) return;
    if (this.sourceBuffer.buffered.length === 0) return;
    const cur = this.audio.currentTime;
    const start = this.sourceBuffer.buffered.start(0);
    const removeUntil = Math.max(start, cur - (aggressive ? 10 : PRUNE_BEHIND_SECONDS));
    if (removeUntil > start + 5) {
      try {
        this.sourceBuffer.remove(start, removeUntil);
      } catch { }
    }
  }

  private endStreamSoon(): void {
    if (!this.mediaSource) return;
    const ms = this.mediaSource;
    const tryEnd = () => {
      if (this.destroyed) return;
      if (this.sourceBuffer?.updating || this.appendQueue.length > 0 || this.fetchInFlight > 0) {
        setTimeout(tryEnd, 200);
        return;
      }
      try {
        if (ms.readyState === 'open') ms.endOfStream();
      } catch { }
    };
    setTimeout(tryEnd, 50);
  }

  private handleTimeUpdate(): void {
    if (this.destroyed) return;
    const t = this.audio.currentTime;
    let idx = this.currentTrackIndex >= 0 ? this.currentTrackIndex : 0;
    while (idx + 1 < this.tracks.length && this.tracks[idx + 1].startTime <= t + 0.01) {
      idx++;
    }
    while (idx > 0 && this.tracks[idx].startTime > t + 0.01) {
      idx--;
    }
    if (idx !== this.currentTrackIndex) {
      this.currentTrackIndex = idx;
      this.opts.onTrackChange?.(this.tracks[idx] ?? null);
    }
    if (this.appendQueue.length === 0 && this.upcoming.length > 0) {
      this.refillBuffer();
    }
  }
}
