import React, { createContext, useContext, useState, useCallback, useRef, useMemo, ReactNode } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahMap } from '@/data/surahs';
import { toast } from 'sonner';
import {
  ContinuousAudioStream,
  isMSEAudioSupported,
  type StreamTrack,
} from '@/lib/continuousAudioStream';
import { requestWakeLock, releaseWakeLock } from '@/lib/wakeLock';

export interface RangePlaybackState {
  surahNumber: number;
  start: number;
  end: number;
  current: number;
  loop: boolean;
  repeatCount: number;
  currentRepeat: number;
  continueNextSurah: boolean;
}

export interface AudioDiagnosticsSnapshot {
  engine: 'mse' | 'html5' | 'idle';
  stream?: {
    bufferedAhead: number;
    tracksTotal: number;
    currentIndex: number;
    appendsTotal: number;
    fetchesTotal: number;
    fetchesFailed: number;
    lastAppendAt: number;
    lastError: string | null;
  };
}

interface AudioContextType {
  isPlaying: boolean;
  isLoading: boolean;
  currentTrack: { surahNumber: number; ayahNumber: number } | null;
  playAyah: (surahNumber: number, ayahNumber: number) => Promise<void>;
  pauseAudio: () => void;
  resumePlayback: () => void;
  stopAudio: () => void;
  rangePlayback: RangePlaybackState | null;
  startRangePlayback: (surahNumber: number, start: number, end: number, loop: boolean, repeatCount?: number, continueNext?: boolean) => void;
  stopRangePlayback: () => void;
  skipNextAyah: () => void;
  skipPrevAyah: () => void;
  getDiagnostics: () => AudioDiagnosticsSnapshot;
}

const AudioCtx = createContext<AudioContextType | undefined>(undefined);

export const useAudio = () => {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
};

/** Detect iOS Safari — needs explicit audio.load() after src change. */
const detectIOS = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1);
};

export const AudioProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { selectedReciter } = useQuran();

  // ─────────────────────────────────────────────────────────────────────
  // Single shared <audio> element used by both the MSE stream engine
  // (range playback) and the HTML5 engine (single-ayah taps).
  // ─────────────────────────────────────────────────────────────────────
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<ContinuousAudioStream | null>(null);
  const engineRef = useRef<'mse' | 'html5' | 'idle'>('idle');

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<{ surahNumber: number; ayahNumber: number } | null>(null);
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState | null>(null);

  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const isIOS = useMemo(() => detectIOS(), []);

  // ─────────────────────────────────────────────────────────────────────
  // Media Session helpers
  // ─────────────────────────────────────────────────────────────────────
  const updateMediaMetadata = useCallback((surahNumber: number, ayahNumber: number) => {
    if (!('mediaSession' in navigator)) return;
    const surah = surahMap.get(surahNumber);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Ayah ${ayahNumber}`,
        artist: reciterRef.current.name,
        album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
      });
    } catch {}
  }, []);

  const updateMediaPosition = useCallback(() => {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        position: Math.min(audio.currentTime, audio.duration),
        playbackRate: audio.playbackRate || 1,
      });
    } catch {}
  }, []);

  const positionTimerRef = useRef<number | null>(null);
  const startPositionTicker = useCallback(() => {
    if (positionTimerRef.current !== null) return;
    positionTimerRef.current = window.setInterval(updateMediaPosition, 1000);
  }, [updateMediaPosition]);
  const stopPositionTicker = useCallback(() => {
    if (positionTimerRef.current !== null) {
      clearInterval(positionTimerRef.current);
      positionTimerRef.current = null;
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────
  // Audio element lifecycle (HTML5 path — used for single-ayah taps)
  // ─────────────────────────────────────────────────────────────────────
  const ensureAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.preload = 'auto';
      audioRef.current = audio;

      // Media Session action handlers — wired once for the lifetime of the element
      if ('mediaSession' in navigator) {
        navigator.mediaSession.setActionHandler('pause', () => pauseAudioInternal());
        navigator.mediaSession.setActionHandler('play', () => resumePlaybackInternal());
        navigator.mediaSession.setActionHandler('stop', () => stopAudioInternal());
        navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevInternal());
        navigator.mediaSession.setActionHandler('nexttrack', () => skipNextInternal());
      }
    }
    return audioRef.current;
  }, []);

  // Forward refs so action handlers can call the latest implementations.
  // We declare the actual functions below, then assign the refs in an effect.
  const pauseAudioInternalRef = useRef<() => void>(() => {});
  const resumePlaybackInternalRef = useRef<() => void>(() => {});
  const stopAudioInternalRef = useRef<() => void>(() => {});
  const skipNextInternalRef = useRef<() => void>(() => {});
  const skipPrevInternalRef = useRef<() => void>(() => {});

  const pauseAudioInternal = () => pauseAudioInternalRef.current();
  const resumePlaybackInternal = () => resumePlaybackInternalRef.current();
  const stopAudioInternal = () => stopAudioInternalRef.current();
  const skipNextInternal = () => skipNextInternalRef.current();
  const skipPrevInternal = () => skipPrevInternalRef.current();

  // ─────────────────────────────────────────────────────────────────────
  // HTML5 single-ayah playback (used for taps on individual ayah cards)
  // ─────────────────────────────────────────────────────────────────────
  const playSingleAyah = useCallback(async (surahNumber: number, ayahNumber: number) => {
    // Tear down any active MSE stream
    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }
    releaseWakeLock();

    const audio = ensureAudio();
    audio.pause();
    audio.currentTime = 0;
    setIsLoading(true);
    setCurrentTrack({ surahNumber, ayahNumber });
    engineRef.current = 'html5';

    const url = getAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);

    // Replace handlers for HTML5 mode
    audio.onended = () => {
      setIsPlaying(false);
      stopPositionTicker();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    };
    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      updateMediaMetadata(surahNumber, ayahNumber);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      updateMediaPosition();
      startPositionTicker();
    };
    audio.onpause = () => {
      setIsPlaying(false);
      stopPositionTicker();
    };
    audio.oncanplay = () => setIsLoading(false);
    audio.onerror = () => {
      setIsLoading(false);
      setIsPlaying(false);
      toast.error('Could not play audio');
    };

    try {
      audio.src = url;
      if (isIOS) audio.load();
      await audio.play();
    } catch (e) {
      setIsLoading(false);
      setIsPlaying(false);
      if (e instanceof Error && e.name === 'NotAllowedError') {
        toast.error('Tap the play button to enable audio');
      } else {
        toast.error('Could not play audio');
      }
    }
  }, [ensureAudio, isIOS, startPositionTicker, stopPositionTicker, updateMediaMetadata, updateMediaPosition]);

  // ─────────────────────────────────────────────────────────────────────
  // MSE-based range playback (PRIMARY path for screen-off reliability)
  // ─────────────────────────────────────────────────────────────────────
  const startRangePlaybackMSE = useCallback((
    surahNumber: number,
    start: number,
    end: number,
    loop: boolean,
    repeatCount: number,
    continueNext: boolean
  ) => {
    const audio = ensureAudio();
    // Detach HTML5 listeners — the stream class adds its own
    audio.onended = null;
    audio.onplay = null;
    audio.onpause = null;
    audio.oncanplay = null;
    audio.onerror = null;

    // Tear down any prior stream
    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }

    // Determine ending surah/ayah for "continueNextSurah"
    const surahEnd = continueNext ? 114 : surahNumber;
    const ayahEnd = continueNext
      ? (surahMap.get(114)?.numberOfAyahs || 6)
      : end;

    setCurrentTrack({ surahNumber, ayahNumber: start });
    setIsLoading(true);
    engineRef.current = 'mse';

    const initialState: RangePlaybackState = {
      surahNumber,
      start,
      end,
      current: start,
      loop,
      repeatCount,
      currentRepeat: 1,
      continueNextSurah: continueNext,
    };
    setRangePlayback(initialState);

    const stream = new ContinuousAudioStream(audio, {
      reciterId: reciterRef.current.id,
      surahStart: surahNumber,
      ayahStart: start,
      surahEnd,
      ayahEnd,
      loop,
      repeatCount,
      continueNextSurah: continueNext,
      onTrackChange: (track: StreamTrack | null) => {
        if (!track) return;
        setCurrentTrack({ surahNumber: track.surahNumber, ayahNumber: track.ayahNumber });
        setRangePlayback((prev) => prev ? {
          ...prev,
          surahNumber: track.surahNumber,
          // When crossing into a new surah while continueNext is on, expand range
          end: track.surahNumber !== prev.surahNumber
            ? (surahMap.get(track.surahNumber)?.numberOfAyahs || prev.end)
            : prev.end,
          start: track.surahNumber !== prev.surahNumber ? 1 : prev.start,
          current: track.ayahNumber,
        } : prev);
        updateMediaMetadata(track.surahNumber, track.ayahNumber);
        updateMediaPosition();
      },
      onPlay: () => {
        setIsPlaying(true);
        setIsLoading(false);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        startPositionTicker();
      },
      onPause: () => {
        setIsPlaying(false);
        stopPositionTicker();
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      },
      onEnded: () => {
        setIsPlaying(false);
        setRangePlayback(null);
        stopPositionTicker();
        releaseWakeLock();
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        toast.success('Finished playing selected range');
      },
      onError: (msg) => {
        // Swallow most errors — stream auto-recovers on next ayah
        console.warn('[stream]', msg);
      },
    });

    streamRef.current = stream;
    requestWakeLock();
    stream.play().catch(() => {
      setIsLoading(false);
      setIsPlaying(false);
      toast.error('Tap play to enable audio');
    });
  }, [ensureAudio, startPositionTicker, stopPositionTicker, updateMediaMetadata, updateMediaPosition]);

  // ─────────────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────────────
  const playAyah = useCallback(async (surahNumber: number, ayahNumber: number) => {
    setRangePlayback(null);
    await playSingleAyah(surahNumber, ayahNumber);
  }, [playSingleAyah]);

  const pauseAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) audio.pause();
    setIsPlaying(false);
    stopPositionTicker();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  }, [stopPositionTicker]);

  const resumePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      // Nothing to resume; if there was a track, restart it
      const track = currentTrackRef.current;
      if (track) playSingleAyah(track.surahNumber, track.ayahNumber);
      return;
    }
    if (audio.paused) {
      audio.play()
        .then(() => {
          setIsPlaying(true);
          if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
          startPositionTicker();
        })
        .catch(() => {
          const track = currentTrackRef.current;
          if (track) playSingleAyah(track.surahNumber, track.ayahNumber);
        });
    }
  }, [playSingleAyah, startPositionTicker]);

  const stopAudio = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.onended = null;
      audioRef.current.onplay = null;
      audioRef.current.onpause = null;
      audioRef.current.oncanplay = null;
      audioRef.current.onerror = null;
    }
    audioRef.current = null;
    engineRef.current = 'idle';
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTrack(null);
    setRangePlayback(null);
    stopPositionTicker();
    releaseWakeLock();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
      try { navigator.mediaSession.metadata = null; } catch {}
    }
  }, [stopPositionTicker]);

  const startRangePlayback = useCallback((
    surahNumber: number,
    start: number,
    end: number,
    loop: boolean,
    repeatCount = 1,
    continueNext = false
  ) => {
    if (isMSEAudioSupported()) {
      startRangePlaybackMSE(surahNumber, start, end, loop, repeatCount, continueNext);
    } else {
      // Fallback for older iOS without MSE for audio: use HTML5 path
      // (still gets dual-element advantage from preload)
      toast('Using legacy audio engine (your browser lacks MSE for audio)');
      playSingleAyah(surahNumber, start);
      // For non-MSE we let the user manually advance; full chained playback
      // requires MSE. Most modern devices including Samsung S25 support it.
      setRangePlayback({
        surahNumber, start, end, current: start, loop, repeatCount,
        currentRepeat: 1, continueNextSurah: continueNext,
      });
    }
  }, [startRangePlaybackMSE, playSingleAyah]);

  const stopRangePlayback = useCallback(() => stopAudio(), [stopAudio]);

  const skipNextAyah = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.skipNext();
      return;
    }
    // HTML5 fallback
    const r = rangePlayback;
    if (r && r.current < r.end) {
      const next = r.current + 1;
      setRangePlayback({ ...r, current: next, currentRepeat: 1 });
      playSingleAyah(r.surahNumber, next);
    }
  }, [rangePlayback, playSingleAyah]);

  const skipPrevAyah = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.skipPrev();
      return;
    }
    const r = rangePlayback;
    if (r && r.current > r.start) {
      const prev = r.current - 1;
      setRangePlayback({ ...r, current: prev, currentRepeat: 1 });
      playSingleAyah(r.surahNumber, prev);
    }
  }, [rangePlayback, playSingleAyah]);

  // Wire the action-handler refs to the latest implementations
  pauseAudioInternalRef.current = pauseAudio;
  resumePlaybackInternalRef.current = resumePlayback;
  stopAudioInternalRef.current = stopAudio;
  skipNextInternalRef.current = skipNextAyah;
  skipPrevInternalRef.current = skipPrevAyah;

  // ─────────────────────────────────────────────────────────────────────
  // Diagnostics
  // ─────────────────────────────────────────────────────────────────────
  const getDiagnostics = useCallback((): AudioDiagnosticsSnapshot => {
    const stream = streamRef.current;
    const snap: AudioDiagnosticsSnapshot = { engine: engineRef.current };
    if (stream && engineRef.current === 'mse') {
      snap.stream = {
        bufferedAhead: stream.getBufferedAheadSeconds(),
        tracksTotal: (stream as any).tracks?.length ?? 0,
        currentIndex: (stream as any).currentTrackIndex ?? -1,
        appendsTotal: stream.diagnostics.appendsTotal,
        fetchesTotal: stream.diagnostics.fetchesTotal,
        fetchesFailed: stream.diagnostics.fetchesFailed,
        lastAppendAt: stream.diagnostics.lastAppendAt,
        lastError: stream.diagnostics.lastError,
      };
    }
    return snap;
  }, []);

  const contextValue = useMemo(() => ({
    isPlaying, isLoading, currentTrack,
    playAyah, pauseAudio, resumePlayback, stopAudio,
    rangePlayback, startRangePlayback, stopRangePlayback,
    skipNextAyah, skipPrevAyah,
    getDiagnostics,
  }), [isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback, startRangePlayback, stopRangePlayback, skipNextAyah, skipPrevAyah, getDiagnostics]);

  return (
    <AudioCtx.Provider value={contextValue}>
      {children}
    </AudioCtx.Provider>
  );
};
