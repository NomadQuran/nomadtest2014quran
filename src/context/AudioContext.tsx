import React, { createContext, useContext, useState, useCallback, useRef, useMemo, ReactNode } from 'react';
import { getStreamingAudioUrl } from '@/data/reciters';
import { getCachedAudioObjectUrl } from '@/lib/audioOfflineCache';
import { useQuran } from '@/context/QuranContext';
import { surahMap } from '@/data/surahs';
import { toast } from 'sonner';
import { SurahStreamPlayer, type SurahStreamTrack } from '@/lib/surahStreamPlayer';
import { isQuranComSupported } from '@/lib/quranComTimings';
import { requestWakeLock, releaseWakeLock } from '@/lib/wakeLock';


export interface RangePlaybackState {
  surahNumber: number;
  start: number;
  end: number;
  current: number;
  loop: boolean;
  repeatCount: number;
  currentRepeat: number;
  /** How many times the whole range should play (default 1). */
  rangeRepeatCount: number;
  /** 1-based pass counter for the whole range. */
  currentRangeRepeat: number;
  continueNextSurah: boolean;
}

export interface AudioDiagnosticsSnapshot {
  engine: 'surah-stream' | 'html5' | 'idle';
  stream?: {
    bufferedAhead: number;
    surahLoadsTotal: number;
    surahLoadsFailed: number;
    lastSurahLoadAt: number;
    currentSurahDuration: number;
    timelineComplete: boolean;
    audioSource: 'quran.com' | 'islamic.network';
    lastError: string | null;
    currentTime: number;
    currentSurah: number;
    currentAyah: number;
    lastSyncAt: number;
  } | undefined;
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
  /**
   * Start range playback. `surahEnd`/`ayahEnd` may differ from
   * `surahStart`/`ayahStart` to play across multiple surahs in one go.
   */
  startRangePlayback: (
    surahStart: number,
    ayahStart: number,
    surahEnd: number,
    ayahEnd: number,
    loop: boolean,
    repeatCount?: number,
    rangeRepeatCount?: number,
  ) => void;
  stopRangePlayback: () => void;
  /** Instantly seek the running range/loop stream to an ayah. False = not possible in place. */
  jumpToAyah: (surahNumber: number, ayahNumber: number, mode: 'range' | 'loop') => boolean;
  /**
   * Live-update repeat/loop settings on the active range playback without
   * tearing down audio. No-op if no range is currently playing.
   */
  updateRangeRepeat: (loop: boolean, repeatCount: number, rangeRepeatCount?: number) => void;
  skipNextAyah: () => void;
  skipPrevAyah: () => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  getDiagnostics: () => AudioDiagnosticsSnapshot;
  /** Absolute playback position (seconds) inside the current chapter file. */
  getPlaybackTime: () => number;
  /** Seek to an absolute position (seconds) inside the current chapter file. */
  seekToTime: (seconds: number) => void;
  /** Re-read timings for the active surah (after admin calibration save). */
  refreshTimings: () => void;

}

const AudioCtx = createContext<AudioContextType | undefined>(undefined);

export const useAudio = () => {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
};

export const AudioProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { selectedReciter } = useQuran();

  // ─────────────────────────────────────────────────────────────────────
  // Single shared <audio> element used by both the MSE stream engine
  // (range playback) and the HTML5 engine (single-ayah taps).
  // ─────────────────────────────────────────────────────────────────────
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<SurahStreamPlayer | null>(null);
  const engineRef = useRef<'surah-stream' | 'html5' | 'idle'>('idle');

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<{ surahNumber: number; ayahNumber: number } | null>(null);
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState | null>(null);
  const [playbackRate, setPlaybackRateState] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('nomad-playback-rate') || '');
    return Number.isFinite(v) && v > 0 ? v : 1;
  });
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    playbackRateRef.current = rate;
    try { localStorage.setItem('nomad-playback-rate', String(rate)); } catch {}
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, []);

  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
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

      // ── Wake lock follows actual playback state ────────────────────
      // Acquired on every `play` (including the play() that fires when
      // the stream player swaps src to the next surah during auto-
      // advance) and released on `pause`. This guarantees the screen
      // never times out while audio is actually playing, regardless of
      // which engine (single-ayah tap, range, merged-blob) is driving
      // the element. Note: the OS auto-releases wake lock when the tab
      // becomes hidden — `requestWakeLock` re-acquires on visibility
      // change so playback continues smoothly when the user wakes the
      // screen.
      audio.addEventListener('play', () => { void requestWakeLock(); });
      audio.addEventListener('playing', () => { void requestWakeLock(); });
      audio.addEventListener('pause', () => {
        // Pause fires briefly during src swaps between surahs — only
        // release if the element is genuinely stopped (no pending play).
        if (audio.ended || (audio.paused && !audio.seeking)) {
          // Defer slightly so a near-immediate auto-resume keeps the lock.
          window.setTimeout(() => {
            if (audio.paused && !audio.seeking) releaseWakeLock();
          }, 250);
        }
      });
      audio.addEventListener('ended', () => { releaseWakeLock(); });

      // Keep playbackRate consistent whenever src changes / play starts.
      const applyRate = () => { audio.playbackRate = playbackRateRef.current; };
      audio.addEventListener('loadedmetadata', applyRate);
      audio.addEventListener('play', applyRate);
      audio.addEventListener('ratechange', () => {
        // Some engines may reset rate on src swap; force back if drifted.
        if (Math.abs(audio.playbackRate - playbackRateRef.current) > 0.001) {
          audio.playbackRate = playbackRateRef.current;
        }
      });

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

  // Drop the current <audio> element so the next playback starts from a
  // clean one. Needed after a stream ends, because tearing a stream down
  // empties the element's src and leaves it in an errored media state.
  const discardAudioElement = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.pause();
      audio.onended = null;
      audio.onplay = null;
      audio.onpause = null;
      audio.oncanplay = null;
      audio.onerror = null;
    } catch {}
    audioRef.current = null;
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

    const url = getStreamingAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);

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

    // Resolve the playback source: if the surah has been explicitly
    // downloaded, swap in a blob URL backed by Cache Storage so playback
    // works fully offline. Otherwise fall back to the network URL.
    let resolvedSrc = url;
    let createdBlobUrl: string | null = null;
    try {
      const blobUrl = await getCachedAudioObjectUrl(url);
      if (blobUrl) {
        resolvedSrc = blobUrl;
        createdBlobUrl = blobUrl;
      }
    } catch { /* fall through to network */ }

    try {
      audio.src = resolvedSrc;
      // Always call load() — without it, browsers may keep the previous
      // (full-surah) buffer attached and ignore the new per-ayah src,
      // which manifests as "tap doesn't play anything" after range mode.
      audio.load();
      await audio.play();
    } catch (e) {
      setIsLoading(false);
      setIsPlaying(false);
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
      if (e instanceof Error && e.name === 'NotAllowedError') {
        toast.error('Tap the play button to enable audio');
      } else {
        toast.error('Could not play audio');
      }
    }
    // Revoke the blob URL when this track ends or is replaced. We piggy-back
    // on the existing onended/onpause hooks via a one-shot cleanup.
    if (createdBlobUrl) {
      const cleanup = () => {
        try { URL.revokeObjectURL(createdBlobUrl!); } catch {}
        audio.removeEventListener('ended', cleanup);
        audio.removeEventListener('emptied', cleanup);
      };
      audio.addEventListener('ended', cleanup);
      audio.addEventListener('emptied', cleanup);
    }
  }, [ensureAudio, discardAudioElement, startPositionTicker, stopPositionTicker, updateMediaMetadata, updateMediaPosition]);

  // ─────────────────────────────────────────────────────────────────────
  // Dual-audio range playback (PRIMARY path for screen-off reliability)
  //
  // CRITICAL: this function MUST run synchronously inside the user gesture
  // (the click that started range playback). DualAudioStream.start() calls
  // audio.play() synchronously inside its constructor flow — that's what
  // grants the OS media session and keeps it alive across ayah transitions
  // when the screen is off.
  // ─────────────────────────────────────────────────────────────────────
  const startRangePlaybackDual = useCallback((
    surahStart: number,
    ayahStart: number,
    surahEnd: number,
    ayahEnd: number,
    loop: boolean,
    repeatCount: number,
    rangeRepeatCount: number,
  ) => {
    const audio = ensureAudio();
    audio.onended = null;
    audio.onplay = null;
    audio.onpause = null;
    audio.oncanplay = null;
    audio.onerror = null;

    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }

    setCurrentTrack({ surahNumber: surahStart, ayahNumber: ayahStart });
    setIsLoading(true);
    engineRef.current = 'surah-stream';

    setRangePlayback({
      surahNumber: surahStart,
      start: ayahStart,
      end: surahStart === surahEnd ? ayahEnd : (surahMap.get(surahStart)?.numberOfAyahs || ayahEnd),
      current: ayahStart,
      loop,
      repeatCount,
      currentRepeat: 1,
      rangeRepeatCount,
      currentRangeRepeat: 1,
      continueNextSurah: surahEnd > surahStart,
    });

    const stream = new SurahStreamPlayer(audio, {
      reciterId: reciterRef.current.id,
      surahStart,
      ayahStart,
      surahEnd,
      ayahEnd,
      loop,
      repeatCount,
      rangeRepeatCount,
      onRepeatChange: (currentRepeat) => {
        setRangePlayback((prev) => prev ? { ...prev, currentRepeat } : prev);
      },
      onRangeRepeatChange: (currentRangeRepeat) => {
        setRangePlayback((prev) => prev ? { ...prev, currentRangeRepeat } : prev);
      },
      onTrackChange: (track: SurahStreamTrack) => {
        setCurrentTrack({ surahNumber: track.surahNumber, ayahNumber: track.ayahNumber });
        setRangePlayback((prev) => prev ? {
          ...prev,
          surahNumber: track.surahNumber,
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
        // Clear the stream ref so the next single-ayah tap doesn't try
        // to tear down a stale (already-ended) stream.
        if (streamRef.current) {
          streamRef.current.stop();
          streamRef.current = null;
        }
        engineRef.current = 'idle';
        // Same reason as tap playback: the torn-down stream leaves the
        // element empty/errored, so the next tap would fail.
        discardAudioElement();
        toast.success('Finished playing selected range');
      },
      onError: (msg) => {
        console.warn('[stream]', msg);
        // Never fail silently: clear the loading state so the play button
        // is usable again and tell the user what happened.
        setIsLoading(false);
        setIsPlaying(false);
        toast.error(msg);
      },

    });

    streamRef.current = stream;
    requestWakeLock();

    // Synchronous start — keeps the user-gesture grant intact.
    stream.start().catch(() => {
      setIsLoading(false);
      setIsPlaying(false);
      toast.error('Tap play to enable audio');
    });
  }, [ensureAudio, discardAudioElement, startPositionTicker, stopPositionTicker, updateMediaMetadata, updateMediaPosition]);

  // ─────────────────────────────────────────────────────────────────────
  // Chapter-file single-ayah playback (mirrors quran_android "gapless
  // seek"): load the SAME continuous MP3 used by range playback and
  // seek to the ayah's start time, stopping at its end time.
  //   - Identical audio quality/mastering across tap-play and range-play
  //   - Bismillah is included naturally (baked into ayah 1's timing)
  //   - No per-ayah-file stitching artifacts between consecutive taps
  // MUST run synchronously inside the user gesture (start() calls
  // audio.play() synchronously so iOS grants playback permission).
  // ─────────────────────────────────────────────────────────────────────
  const playSingleAyahGapless = useCallback((surahNumber: number, ayahNumber: number) => {
    const audio = ensureAudio();
    audio.onended = null;
    audio.onplay = null;
    audio.onpause = null;
    audio.oncanplay = null;
    audio.onerror = null;

    if (streamRef.current) {
      streamRef.current.stop();
      streamRef.current = null;
    }

    setCurrentTrack({ surahNumber, ayahNumber });
    setIsLoading(true);
    engineRef.current = 'surah-stream';

    const stream = new SurahStreamPlayer(audio, {
      reciterId: reciterRef.current.id,
      surahStart: surahNumber,
      ayahStart: ayahNumber,
      surahEnd: surahNumber,
      ayahEnd: ayahNumber,
      loop: false,
      repeatCount: 1,
      rangeRepeatCount: 1,
      onTrackChange: (track: SurahStreamTrack) => {
        setCurrentTrack({ surahNumber: track.surahNumber, ayahNumber: track.ayahNumber });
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
        stopPositionTicker();
        releaseWakeLock();
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        if (streamRef.current) {
          streamRef.current.stop();
          streamRef.current = null;
        }
        engineRef.current = 'idle';
        setCurrentTrack(null);
        // stop() empties the element's src, which leaves it in an errored /
        // empty media state. Reusing it makes the NEXT tap fail silently
        // ("every other tap works"), so discard it and let ensureAudio()
        // build a fresh element inside the next user gesture.
        discardAudioElement();
        // No toast — this is single-tap playback, not a range session.
      },
      onError: (msg) => { console.warn('[tap-play stream]', msg); },
    });

    streamRef.current = stream;
    requestWakeLock();
    stream.start().catch(() => {
      setIsLoading(false);
      setIsPlaying(false);
      toast.error('Tap play to enable audio');
    });
  }, [ensureAudio, discardAudioElement, startPositionTicker, stopPositionTicker, updateMediaMetadata, updateMediaPosition]);

  // ─────────────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────────────
  // Single-ayah taps always use the standalone per-ayah file so playback
  // ends exactly at the ayah's end (no bleed into the next ayah). Range /
  // continuous playback keeps using the full-chapter stream.
  const playAyah = useCallback(async (surahNumber: number, ayahNumber: number) => {
    setRangePlayback(null);
    await playSingleAyah(surahNumber, ayahNumber);
  }, [playSingleAyah]);
  void playSingleAyahGapless;
  void isQuranComSupported;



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
    surahStart: number,
    ayahStart: number,
    surahEnd: number,
    ayahEnd: number,
    loop: boolean,
    repeatCount = 1,
    rangeRepeatCount = 1,
  ) => {
    startRangePlaybackDual(surahStart, ayahStart, surahEnd, ayahEnd, loop, repeatCount, rangeRepeatCount);
  }, [startRangePlaybackDual]);

  const stopRangePlayback = useCallback(() => stopAudio(), [stopAudio]);

  const jumpToAyah = useCallback((surahNumber: number, ayahNumber: number, mode: 'range' | 'loop') => {
    const s = streamRef.current;
    if (!s || engineRef.current !== 'surah-stream') return false;
    if (!s.jumpToAyah(surahNumber, ayahNumber, mode)) return false;
    setRangePlayback((prev) => prev ? {
      ...prev,
      start: ayahNumber,
      end: mode === 'loop' ? ayahNumber : prev.end,
      current: ayahNumber,
      currentRepeat: 1,
    } : prev);
    setCurrentTrack({ surahNumber, ayahNumber });
    return true;
  }, []);

  const updateRangeRepeat = useCallback((
    loop: boolean,
    repeatCount: number,
    rangeRepeatCount = 1,
  ) => {
    if (streamRef.current) {
      streamRef.current.setRepeatOptions(loop, repeatCount, rangeRepeatCount);
    }
    setRangePlayback((prev) => prev ? {
      ...prev,
      loop,
      repeatCount: Math.max(1, repeatCount),
      rangeRepeatCount: Math.max(1, rangeRepeatCount),
      currentRepeat: 1,
      currentRangeRepeat: 1,
    } : prev);
  }, []);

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
    if (stream && engineRef.current === 'surah-stream') {
      snap.stream = {
        bufferedAhead: stream.getBufferedAheadSeconds(),
        surahLoadsTotal: stream.diagnostics.surahLoadsTotal,
        surahLoadsFailed: stream.diagnostics.surahLoadsFailed,
        lastSurahLoadAt: stream.diagnostics.lastSurahLoadAt,
        currentSurahDuration: stream.diagnostics.currentSurahDuration,
        timelineComplete: stream.diagnostics.timelineComplete,
        audioSource: stream.diagnostics.audioSource,
        lastError: stream.diagnostics.lastError,
        currentTime: stream.getCurrentTime(),
        currentSurah: stream.getCurrentSurah(),
        currentAyah: stream.getCurrentAyah(),
        lastSyncAt: stream.diagnostics.lastSyncAt,
      };
    }
    return snap;
  }, []);

  const getPlaybackTime = useCallback((): number => {
    if (streamRef.current) return streamRef.current.getCurrentTime();
    const a = audioRef.current;
    return a && Number.isFinite(a.currentTime) ? a.currentTime : 0;
  }, []);

  const seekToTime = useCallback((seconds: number) => {
    if (streamRef.current) {
      streamRef.current.seekTo(seconds);
      return;
    }
    const a = audioRef.current;
    if (a && Number.isFinite(seconds)) a.currentTime = Math.max(0, seconds);
  }, []);


  const refreshTimings = useCallback(() => {
    streamRef.current?.refreshTimings();
  }, []);

  const contextValue = useMemo(() => ({
    isPlaying, isLoading, currentTrack,
    playAyah, pauseAudio, resumePlayback, stopAudio,
    rangePlayback, startRangePlayback, stopRangePlayback, jumpToAyah, updateRangeRepeat,
    skipNextAyah, skipPrevAyah,
    playbackRate, setPlaybackRate,
    getDiagnostics, getPlaybackTime, seekToTime, refreshTimings,
  }), [isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback, startRangePlayback, stopRangePlayback, jumpToAyah, updateRangeRepeat, skipNextAyah, skipPrevAyah, playbackRate, setPlaybackRate, getDiagnostics, getPlaybackTime, seekToTime, refreshTimings]);


  return (
    <AudioCtx.Provider value={contextValue}>
      {children}
    </AudioCtx.Provider>
  );
};
