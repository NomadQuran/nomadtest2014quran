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
  const transitionRetryCountRef = useRef(0);
  const stallWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

  // Stable ref for event handlers to read current track info without re-binding closures
  const playingTrackRef = useRef<{ surahNumber: number; ayahNumber: number; audioUrl: string } | null>(null);

  const advanceRangePlayback = useCallback(() => {
    const r = rangeRef.current;
    if (!r) return false;

    // Repeat current ayah
    if (r.currentRepeat < r.repeatCount) {
      r.currentRepeat += 1;
      setRangePlayback({ ...r });
      transitionInFlightRef.current = true;
      corePlayRef.current?.(r.surahNumber, r.current, true);
      return true;
    }

    r.currentRepeat = 1;
    const next = r.current + 1;
    if (next <= r.end) {
      r.current = next;
      setRangePlayback({ ...r });
      transitionInFlightRef.current = true;
      corePlayRef.current?.(r.surahNumber, next, true);
      return true;
    }

    if (r.loop) {
      r.current = r.start;
      setRangePlayback({ ...r });
      transitionInFlightRef.current = true;
      corePlayRef.current?.(r.surahNumber, r.start, true);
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
      setRangePlayback(newState);
      transitionInFlightRef.current = true;
      corePlayRef.current?.(nextSurah, 1, true);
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
  }, []);

  const handlePlay = useCallback(() => {
    setIsPlaying(true);
    setIsLoading(false);
    transitionInFlightRef.current = false;
    transitionRetryUrlRef.current = null;
    transitionRetryCountRef.current = 0;
    // Clear stall watchdog — playback succeeded
    if (stallWatchdogRef.current) {
      clearTimeout(stallWatchdogRef.current);
      stallWatchdogRef.current = null;
    }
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

    // iOS/lockscreen transitions can emit transient source errors; retry with escalating delays
    if (transitionInFlightRef.current && track && rangeRef.current && transitionRetryCountRef.current < 3) {
      transitionRetryCountRef.current += 1;
      const delay = 350 * Math.pow(2, transitionRetryCountRef.current - 1);
      setTimeout(() => {
        corePlayRef.current?.(track.surahNumber, track.ayahNumber, true);
      }, delay);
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
      transitionRetryCountRef.current = 0;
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

    // Clear any previous stall watchdog
    if (stallWatchdogRef.current) {
      clearTimeout(stallWatchdogRef.current);
      stallWatchdogRef.current = null;
    }

    try {
      transitionInFlightRef.current = isTransition;
      audio.src = audioUrl;
      if (!isTransition) audio.load();
      await audio.play();

      // Start a stall watchdog for lock-screen transitions.
      // If after 12s we're still not actually playing (currentTime hasn't advanced),
      // force a retry.
      if (isTransition && rangeRef.current) {
        const startTime = audio.currentTime;
        stallWatchdogRef.current = setTimeout(() => {
          stallWatchdogRef.current = null;
          if (!audioRef.current) return;
          const track = playingTrackRef.current;
          if (!track || track.audioUrl !== audioUrl) return;
          // Check if audio actually advanced
          if (audioRef.current.currentTime <= startTime + 0.5 && rangeRef.current) {
            transitionRetryCountRef.current += 1;
            if (transitionRetryCountRef.current <= 3) {
              corePlayRef.current?.(surahNumber, ayahNumber, true);
            }
          }
        }, 12000);
      }
    } catch (error) {
      setIsLoading(false);

      // Retry with escalating delays for transition failures on lock screen/background
      // Up to 3 retries: 350ms, 700ms, 1400ms
      if (isTransition && rangeRef.current && transitionRetryCountRef.current < 3) {
        transitionRetryCountRef.current += 1;
        const delay = 350 * Math.pow(2, transitionRetryCountRef.current - 1);
        setTimeout(() => {
          corePlayRef.current?.(surahNumber, ayahNumber, true);
        }, delay);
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
    // Clear stall watchdog
    if (stallWatchdogRef.current) {
      clearTimeout(stallWatchdogRef.current);
      stallWatchdogRef.current = null;
    }
    transitionRetryCountRef.current = 0;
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

  // When screen wakes up, if range playback is active but audio stalled, resume it
  React.useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const r = rangeRef.current;
      const audio = audioRef.current;
      if (!r || !audio) return;
      // If audio is paused but we expect playback, restart the current ayah
      if (audio.paused && rangeRef.current) {
        const track = playingTrackRef.current;
        if (track) {
          transitionRetryCountRef.current = 0;
          audio.play().catch(() => {
            corePlayRef.current?.(r.surahNumber, r.current, false);
          });
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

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
