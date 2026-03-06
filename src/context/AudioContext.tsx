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
  const transitionRetryUrlRef = useRef<string | null>(null);
  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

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
  // isTransition flag prevents pausing/state resets that kill lock-screen sessions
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
      transitionInFlightRef.current = false;
    };
    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      transitionInFlightRef.current = false;
      transitionRetryUrlRef.current = null;
      if ('mediaSession' in navigator) {
        const surah = surahList.find(s => s.number === surahNumber);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${ayahNumber}`,
          artist: reciterRef.current.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    };
    audio.onended = () => {
      const r = rangeRef.current;
      if (r) {
        // Repeat current ayah
        if (r.currentRepeat < r.repeatCount) {
          r.currentRepeat += 1;
          setRangePlayback({ ...r });
          corePlayRef.current?.(r.surahNumber, r.current, true);
          return;
        }
        r.currentRepeat = 1;
        const next = r.current + 1;
        if (next <= r.end) {
          r.current = next;
          setRangePlayback({ ...r });
          corePlayRef.current?.(r.surahNumber, next, true);
          return;
        }
        if (r.loop) {
          r.current = r.start;
          setRangePlayback({ ...r });
          corePlayRef.current?.(r.surahNumber, r.start, true);
          return;
        }
        if (r.continueNextSurah && surahNumber < 114) {
          const nextSurah = surahNumber + 1;
          const nextSurahInfo = surahList.find(s => s.number === nextSurah);
          const totalAyahs = nextSurahInfo?.numberOfAyahs || 286;
          const newState: RangePlaybackState = {
            surahNumber: nextSurah, start: 1, end: totalAyahs,
            current: 1, loop: r.loop, repeatCount: r.repeatCount,
            currentRepeat: 1, continueNextSurah: true,
          };
          rangeRef.current = newState;
          setRangePlayback(newState);
          corePlayRef.current?.(nextSurah, 1, true);
          return;
        }
        // Range finished
        rangeRef.current = null;
        setRangePlayback(null);
        setIsPlaying(false);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        toast.success('Finished playing selected range');
        return;
      }
      // Single ayah ended
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    };
    audio.onerror = (e: Event) => {
      const el = e.target as HTMLAudioElement;

      // iOS/lockscreen transitions can emit transient source errors; retry once silently
      if (transitionInFlightRef.current && transitionRetryUrlRef.current !== audioUrl) {
        transitionRetryUrlRef.current = audioUrl;
        setTimeout(() => {
          corePlayRef.current?.(surahNumber, ayahNumber, true);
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
    };
    audio.onabort = () => {
      // During transitions, ignore abort events from source swap
      if (rangeRef.current) return;
      if (audioRef.current?.src) {
        setIsPlaying(false);
        setIsLoading(false);
      }
    };

    try {
      transitionInFlightRef.current = isTransition;
      audio.src = audioUrl;
      if (!isTransition) audio.load();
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
      audioRef.current.oncanplay = null;
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onabort = null;
      setIsPlaying(false);
      setCurrentTrack(null);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    }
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
