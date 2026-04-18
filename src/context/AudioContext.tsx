import React, { createContext, useContext, useState, useCallback, useRef, useMemo, ReactNode } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahMap } from '@/data/surahs';
import { toast } from 'sonner';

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
}

const AudioCtx = createContext<AudioContextType | undefined>(undefined);

export const useAudio = () => {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
};

export const AudioProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { selectedReciter } = useQuran();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<{ surahNumber: number; ayahNumber: number } | null>(null);
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState | null>(null);
  const rangeRef = useRef<RangePlaybackState | null>(null);
  const corePlayRef = useRef<(sn: number, an: number, isTransition?: boolean) => Promise<void>>();
  const transitionInFlightRef = useRef(false);
  const transitionRetryUrlRef = useRef<string | null>(null);
  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

  // Stable ref for event handlers to read current track info without re-binding closures
  const playingTrackRef = useRef<{ surahNumber: number; ayahNumber: number; audioUrl: string } | null>(null);

  const transitionWatchdogRef = useRef<number | null>(null);

  const clearTransitionWatchdog = () => {
    if (transitionWatchdogRef.current !== null) {
      clearTimeout(transitionWatchdogRef.current);
      transitionWatchdogRef.current = null;
    }
  };

  const armTransitionWatchdog = () => {
    clearTransitionWatchdog();
    // If a transition doesn't complete within 8s (e.g. background throttling
    // killed the play promise on iOS), force-clear the flag and retry the
    // current ayah so playback recovers instead of stalling silently.
    transitionWatchdogRef.current = window.setTimeout(() => {
      if (transitionInFlightRef.current) {
        transitionInFlightRef.current = false;
        const r = rangeRef.current;
        if (r) {
          // Use sync transition path — same constraints as onended handler
          playSyncTransition(r.surahNumber, r.current);
        }
      }
    }, 8000);
  };

  // Detect iOS — only iOS Safari needs audio.load() after src change
  const isIOS = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1);
  }, []);

  // SYNCHRONOUS transition: swap src + play immediately, no awaits, no React
  // state updates before play(). Required on Chrome Android with screen off —
  // any microtask between the `ended` event and play() forfeits Chrome's
  // implicit gesture grant and silently rejects the play promise.
  const playSyncTransition = (surahNumber: number, ayahNumber: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const audioUrl = getAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);
    playingTrackRef.current = { surahNumber, ayahNumber, audioUrl };
    transitionInFlightRef.current = true;
    armTransitionWatchdog();
    try {
      audio.src = audioUrl;
      // Only iOS Safari requires explicit load(); on Android Chrome,
      // calling load() resets the media session and breaks lockscreen playback.
      if (isIOS) audio.load();
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Schedule a deferred recovery via the watchdog — don't toast
          // because background errors here are usually transient.
        });
      }
    } catch {
      // Watchdog will retry
    }
    // Defer non-essential React state updates — do NOT block the play() call
    setCurrentTrack({ surahNumber, ayahNumber });
  };

  const advanceRangePlayback = useCallback(() => {
    const r = rangeRef.current;
    if (!r) return false;

    // Repeat current ayah
    if (r.currentRepeat < r.repeatCount) {
      r.currentRepeat += 1;
      playSyncTransition(r.surahNumber, r.current);
      setRangePlayback({ ...r });
      return true;
    }

    r.currentRepeat = 1;
    const next = r.current + 1;
    if (next <= r.end) {
      r.current = next;
      playSyncTransition(r.surahNumber, next);
      setRangePlayback({ ...r });
      return true;
    }

    if (r.loop) {
      r.current = r.start;
      playSyncTransition(r.surahNumber, r.start);
      setRangePlayback({ ...r });
      return true;
    }

    if (r.continueNextSurah && r.surahNumber < 114) {
      const nextSurah = r.surahNumber + 1;
      const nextSurahInfo = surahMap.get(nextSurah);
      const totalAyahs = nextSurahInfo?.numberOfAyahs || 286;
      const newState: RangePlaybackState = {
        surahNumber: nextSurah,
        start: 1,
        end: totalAyahs,
        current: 1,
        loop: r.loop,
        repeatCount: r.repeatCount,
        currentRepeat: 1,
        continueNextSurah: true,
      };
      rangeRef.current = newState;
      playSyncTransition(nextSurah, 1);
      setRangePlayback(newState);
      return true;
    }

    // Range finished
    rangeRef.current = null;
    setRangePlayback(null);
    setIsPlaying(false);
    transitionInFlightRef.current = false;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    toast.success('Finished playing selected range');
    return true;
  }, []);

  // Stable event handlers — assigned once, read mutable refs for per-track state
  const handleCanPlay = useCallback(() => {
    setIsLoading(false);
    transitionInFlightRef.current = false;
    clearTransitionWatchdog();
  }, []);

  const handlePlay = useCallback(() => {
    setIsPlaying(true);
    setIsLoading(false);
    transitionInFlightRef.current = false;
    transitionRetryUrlRef.current = null;
    clearTransitionWatchdog();
    if ('mediaSession' in navigator) {
      const track = playingTrackRef.current;
      if (track) {
        const surah = surahMap.get(track.surahNumber);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${track.ayahNumber}`,
          artist: reciterRef.current.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${track.surahNumber}`,
        });
      }
      navigator.mediaSession.playbackState = 'playing';
    }
  }, []);

  const handleEnded = useCallback(() => {
    if (advanceRangePlayback()) return;
    // Single ayah ended
    setIsPlaying(false);
    transitionInFlightRef.current = false;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  }, [advanceRangePlayback]);

  const handleTimeUpdate = useCallback(() => {
    if (document.visibilityState !== 'hidden') return;
    if (transitionInFlightRef.current) return;

    const r = rangeRef.current;
    if (!r) return;
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;

    const remaining = audio.duration - audio.currentTime;
    if (remaining <= 0.18 && remaining > 0) {
      if (!advanceRangePlayback()) {
        transitionInFlightRef.current = false;
      }
    }
  }, [advanceRangePlayback]);

  const handleError = useCallback((e: Event) => {
    const el = e.target as HTMLAudioElement;
    const track = playingTrackRef.current;

    // iOS/lockscreen transitions can emit transient source errors; retry once silently
    if (transitionInFlightRef.current && track && transitionRetryUrlRef.current !== track.audioUrl) {
      transitionRetryUrlRef.current = track.audioUrl;
      setTimeout(() => {
        corePlayRef.current?.(track.surahNumber, track.ayahNumber, true);
      }, 0);
      return;
    }

    transitionInFlightRef.current = false;
    setIsPlaying(false);
    setIsLoading(false);
    let msg = 'Could not play audio';
    if (el.error?.code === MediaError.MEDIA_ERR_NETWORK) msg = 'Network error. Check your connection.';
    else if (el.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) msg = 'Audio format not supported. Try a different reciter.';
    toast.error(msg);
  }, []);

  const handleAbort = useCallback(() => {
    // During transitions, ignore abort events from source swap
    if (rangeRef.current) return;
    if (audioRef.current?.src) {
      setIsPlaying(false);
      setIsLoading(false);
    }
  }, []);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.preload = 'auto';
      audioRef.current = audio;

      // Assign stable handlers once — they read from refs for per-track data
      audio.oncanplay = handleCanPlay;
      audio.onplay = handlePlay;
      audio.onended = handleEnded;
      audio.ontimeupdate = handleTimeUpdate;
      audio.onerror = handleError;
      audio.onabort = handleAbort;

      if ('mediaSession' in navigator) {
        navigator.mediaSession.setActionHandler('pause', () => {
          audio.pause();
          setIsPlaying(false);
          navigator.mediaSession.playbackState = 'paused';
        });
        navigator.mediaSession.setActionHandler('play', () => {
          audio.play().catch(() => {});
          setIsPlaying(true);
          navigator.mediaSession.playbackState = 'playing';
        });
        navigator.mediaSession.setActionHandler('stop', () => {
          audio.pause();
          audio.currentTime = 0;
          setIsPlaying(false);
          navigator.mediaSession.playbackState = 'none';
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          const r = rangeRef.current;
          if (r && r.current > r.start) {
            r.current -= 1;
            r.currentRepeat = 1;
            setRangePlayback({ ...r });
            corePlayRef.current?.(r.surahNumber, r.current);
          }
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          const r = rangeRef.current;
          if (r && r.current < r.end) {
            r.current += 1;
            r.currentRepeat = 1;
            setRangePlayback({ ...r });
            corePlayRef.current?.(r.surahNumber, r.current);
          }
        });
      }
    }
    return audioRef.current;
  }, [handleCanPlay, handlePlay, handleEnded, handleTimeUpdate, handleError, handleAbort]);

  // Core play — does NOT touch range state
  // isTransition flag prevents pausing/state resets that kill lock-screen sessions
  const corePlay = useCallback(async (surahNumber: number, ayahNumber: number, isTransition = false) => {
    const audio = getOrCreateAudio();

    if (!isTransition) {
      audio.pause();
      audio.currentTime = 0;
    }

    setIsLoading(true);
    setCurrentTrack(prev =>
      prev && prev.surahNumber === surahNumber && prev.ayahNumber === ayahNumber
        ? prev
        : { surahNumber, ayahNumber }
    );

    const audioUrl = getAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);

    // Update the ref so stable handlers can read current track info
    playingTrackRef.current = { surahNumber, ayahNumber, audioUrl };

    try {
      transitionInFlightRef.current = isTransition;
      if (isTransition) armTransitionWatchdog();
      audio.src = audioUrl;
      // Only iOS Safari requires explicit load() after src change. On Android
      // Chrome, load() resets the active media session and breaks lockscreen
      // playback after a few ayahs.
      if (!isTransition || isIOS) audio.load();
      await audio.play();
    } catch (error) {
      setIsLoading(false);

      // Retry once silently for transition failures on lock screen/background
      if (isTransition && transitionRetryUrlRef.current !== audioUrl) {
        transitionRetryUrlRef.current = audioUrl;
        setTimeout(() => {
          corePlayRef.current?.(surahNumber, ayahNumber, true);
        }, 0);
        return;
      }

      transitionInFlightRef.current = false;
      setIsPlaying(false);
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') toast.error('Tap the play button to enable audio');
        else if (error.name === 'NotSupportedError') toast.error('Audio format not supported');
        else toast.error('Could not play audio');
      }
    }
  }, [getOrCreateAudio]);

  corePlayRef.current = corePlay;

  // Public play — clears range, plays single ayah
  const playAyah = useCallback(async (surahNumber: number, ayahNumber: number) => {
    rangeRef.current = null;
    setRangePlayback(null);
    await corePlay(surahNumber, ayahNumber);
  }, [corePlay]);

  const pauseAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    }
  }, []);

  const resumePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.src && audio.paused) {
      audio.play().then(() => {
        setIsPlaying(true);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      }).catch(() => {
        const r = rangeRef.current;
        const track = r ? { surahNumber: r.surahNumber, ayahNumber: r.current } : currentTrackRef.current;
        if (track) corePlay(track.surahNumber, track.ayahNumber);
      });
      return;
    }
    const r = rangeRef.current;
    const track = r ? { surahNumber: r.surahNumber, ayahNumber: r.current } : currentTrackRef.current;
    if (track) corePlay(track.surahNumber, track.ayahNumber);
  }, [corePlay]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      // Clear handlers on stop to fully release the audio element
      audioRef.current.oncanplay = null;
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onerror = null;
      audioRef.current.onabort = null;
      setIsPlaying(false);
      setCurrentTrack(null);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    }
    // Reset the audio instance so getOrCreateAudio re-binds handlers on next play
    audioRef.current = null;
    playingTrackRef.current = null;
    rangeRef.current = null;
    setRangePlayback(null);
  }, []);

  const startRangePlayback = useCallback((surahNumber: number, start: number, end: number, loop: boolean, repeatCount = 1, continueNext = false) => {
    const state: RangePlaybackState = {
      surahNumber, start, end, current: start, loop, repeatCount, currentRepeat: 1, continueNextSurah: continueNext,
    };
    rangeRef.current = state;
    setRangePlayback(state);
    corePlay(surahNumber, start);
  }, [corePlay]);

  const stopRangePlayback = useCallback(() => {
    stopAudio();
  }, [stopAudio]);

  const skipNextAyah = useCallback(() => {
    const r = rangeRef.current;
    if (r && r.current < r.end) {
      r.current += 1;
      r.currentRepeat = 1;
      setRangePlayback({ ...r });
      corePlay(r.surahNumber, r.current);
    }
  }, [corePlay]);

  const skipPrevAyah = useCallback(() => {
    const r = rangeRef.current;
    if (r && r.current > r.start) {
      r.current -= 1;
      r.currentRepeat = 1;
      setRangePlayback({ ...r });
      corePlay(r.surahNumber, r.current);
    }
  }, [corePlay]);

  const contextValue = useMemo(() => ({
    isPlaying, isLoading, currentTrack,
    playAyah, pauseAudio, resumePlayback, stopAudio,
    rangePlayback, startRangePlayback, stopRangePlayback,
    skipNextAyah, skipPrevAyah,
  }), [isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback, startRangePlayback, stopRangePlayback, skipNextAyah, skipPrevAyah]);

  return (
    <AudioCtx.Provider value={contextValue}>
      {children}
    </AudioCtx.Provider>
  );
};
