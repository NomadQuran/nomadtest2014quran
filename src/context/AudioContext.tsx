import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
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
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<{ surahNumber: number; ayahNumber: number } | null>(null);
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState | null>(null);
  const rangeRef = useRef<RangePlaybackState | null>(null);
  const corePlayRef = useRef<(sn: number, an: number, isTransition?: boolean) => Promise<void>>();
  const transitionInFlightRef = useRef(false);
  const advanceGuardRef = useRef(false); // prevents double-advance
  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const retryCountRef = useRef(0);
  const MAX_RETRIES = 2;
  const preloadRef = useRef<HTMLAudioElement | null>(null);

  // Preload the next ayah URL to minimize buffering gap on lockscreen transitions
  const preloadNextAyah = useCallback((surahNumber: number, ayahNumber: number) => {
    try {
      const r = rangeRef.current;
      if (!r) return;

      let nextSurah = surahNumber;
      let nextAyah = ayahNumber + 1;

      if (nextAyah > r.end) {
        // If repeating current ayah, preload same ayah
        if (r.currentRepeat < r.repeatCount) {
          nextAyah = ayahNumber;
        } else if (r.loop) {
          nextAyah = r.start;
        } else if (r.continueNextSurah && surahNumber < 114) {
          nextSurah = surahNumber + 1;
          nextAyah = 1;
        } else {
          return; // nothing to preload
        }
      }

      const url = getAudioUrl(reciterRef.current.id, nextSurah, nextAyah);
      if (!preloadRef.current) {
        preloadRef.current = new Audio();
        preloadRef.current.preload = 'auto';
      }
      preloadRef.current.src = url;
      preloadRef.current.load();
    } catch {
      // Preloading is best-effort
    }
  }, []);

  const advanceRangePlayback = useCallback(() => {
    const r = rangeRef.current;
    if (!r) return false;

    // Guard against double-fire (onended + ontimeupdate race)
    if (advanceGuardRef.current) return true;
    advanceGuardRef.current = true;
    // Reset guard after a delay to allow next advance
    setTimeout(() => { advanceGuardRef.current = false; }, 800);

    retryCountRef.current = 0;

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
      const nextSurahInfo = surahList.find(s => s.number === nextSurah);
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

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.preload = 'auto';
      audioRef.current = audio;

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
  }, []);

  // Core play — does NOT touch range state
  // isTransition flag keeps the audio session alive for seamless background playback
  const corePlay = useCallback(async (surahNumber: number, ayahNumber: number, isTransition = false) => {
    const audio = getOrCreateAudio();

    if (!isTransition) {
      audio.pause();
      audio.currentTime = 0;
    }

    setIsLoading(true);
    setCurrentTrack({ surahNumber, ayahNumber });

    const audioUrl = getAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);

    audio.oncanplay = () => {
      setIsLoading(false);
    };
    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      transitionInFlightRef.current = false;
      retryCountRef.current = 0;
      if ('mediaSession' in navigator) {
        const surah = surahList.find(s => s.number === surahNumber);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${ayahNumber}`,
          artist: reciterRef.current.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
        });
        navigator.mediaSession.playbackState = 'playing';
      }
      // Preload next ayah as soon as current starts playing
      preloadNextAyah(surahNumber, ayahNumber);
    };
    audio.onended = () => {
      if (advanceRangePlayback()) return;

      // Single ayah ended
      setIsPlaying(false);
      transitionInFlightRef.current = false;
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    };

    // Fallback for lock screen/background where onended can be delayed or dropped.
    // iOS throttles timeupdate to ~1/sec in background, so use a generous threshold.
    audio.ontimeupdate = () => {
      if (document.visibilityState !== 'hidden') return;
      if (transitionInFlightRef.current) return;
      if (advanceGuardRef.current) return;

      const r = rangeRef.current;
      if (!r) return;
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;

      const remaining = audio.duration - audio.currentTime;
      if (remaining <= 0.8 && remaining >= 0) {
        advanceRangePlayback();
      }
    };

    // Recovery for stalled playback in background
    audio.onstalled = () => {
      if (document.visibilityState === 'hidden' && transitionInFlightRef.current) {
        // Audio stalled during a background transition — retry loading
        audio.load();
        audio.play().catch(() => {});
      }
    };

    audio.onerror = () => {
      // Retry with escalating delay for background/lockscreen transient errors
      if (transitionInFlightRef.current && retryCountRef.current < MAX_RETRIES) {
        retryCountRef.current += 1;
        const delay = retryCountRef.current * 350;
        setTimeout(() => {
          if (rangeRef.current) {
            corePlayRef.current?.(surahNumber, ayahNumber, true);
          }
        }, delay);
        return;
      }

      transitionInFlightRef.current = false;
      retryCountRef.current = 0;
      setIsPlaying(false);
      setIsLoading(false);

      const el = audio;
      let msg = 'Could not play audio';
      if (el.error?.code === MediaError.MEDIA_ERR_NETWORK) msg = 'Network error. Check your connection.';
      else if (el.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) msg = 'Audio format not supported. Try a different reciter.';
      toast.error(msg);
    };
    audio.onabort = () => {
      // During transitions, ignore abort events from source swap
      if (rangeRef.current || transitionInFlightRef.current) return;
      if (audioRef.current?.src) {
        setIsPlaying(false);
        setIsLoading(false);
      }
    };

    try {
      transitionInFlightRef.current = isTransition;

      if (isTransition) {
        // For transitions (especially background/lockscreen):
        // Set src, call load() to start fetching, then play once ready.
        // This keeps the audio session alive while ensuring the new source loads.
        audio.src = audioUrl;
        audio.load();

        // Wait for the audio to be ready before playing
        await new Promise<void>((resolve, reject) => {
          const onReady = () => {
            audio.removeEventListener('canplay', onReady);
            audio.removeEventListener('error', onErr);
            clearTimeout(timeout);
            resolve();
          };
          const onErr = () => {
            audio.removeEventListener('canplay', onReady);
            audio.removeEventListener('error', onErr);
            clearTimeout(timeout);
            reject(new Error('Audio load failed'));
          };
          // Timeout: if canplay doesn't fire within 10s, try playing anyway
          const timeout = setTimeout(() => {
            audio.removeEventListener('canplay', onReady);
            audio.removeEventListener('error', onErr);
            resolve();
          }, 10000);

          // If already ready (e.g., cached), resolve immediately
          if (audio.readyState >= 3) {
            clearTimeout(timeout);
            audio.removeEventListener('canplay', onReady);
            audio.removeEventListener('error', onErr);
            resolve();
          } else {
            audio.addEventListener('canplay', onReady, { once: true });
            audio.addEventListener('error', onErr, { once: true });
          }
        });

        await audio.play();
      } else {
        audio.src = audioUrl;
        audio.load();
        await audio.play();
      }
    } catch (error) {
      setIsLoading(false);

      // Retry for transition failures (lockscreen/background)
      if (isTransition && retryCountRef.current < MAX_RETRIES) {
        retryCountRef.current += 1;
        const delay = retryCountRef.current * 350;
        setTimeout(() => {
          if (rangeRef.current) {
            corePlayRef.current?.(surahNumber, ayahNumber, true);
          }
        }, delay);
        return;
      }

      transitionInFlightRef.current = false;
      retryCountRef.current = 0;
      setIsPlaying(false);
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') toast.error('Tap the play button to enable audio');
        else if (error.name === 'NotSupportedError') toast.error('Audio format not supported');
        else if (error.message !== 'Audio load failed') toast.error('Could not play audio');
      }
    }
  }, [getOrCreateAudio, advanceRangePlayback]);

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
      audioRef.current.oncanplay = null;
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onerror = null;
      audioRef.current.onabort = null;
      audioRef.current.onstalled = null;
      setIsPlaying(false);
      setCurrentTrack(null);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    }
    rangeRef.current = null;
    setRangePlayback(null);
    retryCountRef.current = 0;
    transitionInFlightRef.current = false;
    advanceGuardRef.current = false;
  }, []);

  const startRangePlayback = useCallback((surahNumber: number, start: number, end: number, loop: boolean, repeatCount = 1, continueNext = false) => {
    const state: RangePlaybackState = {
      surahNumber, start, end, current: start, loop, repeatCount, currentRepeat: 1, continueNextSurah: continueNext,
    };
    rangeRef.current = state;
    setRangePlayback(state);
    retryCountRef.current = 0;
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

  return (
    <AudioCtx.Provider value={{
      isPlaying, isLoading, currentTrack,
      playAyah, pauseAudio, resumePlayback, stopAudio,
      rangePlayback, startRangePlayback, stopRangePlayback,
      skipNextAyah, skipPrevAyah,
    }}>
      {children}
    </AudioCtx.Provider>
  );
};
