import React, { createContext, useContext, useRef, useState, useCallback, useEffect, ReactNode } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { toast } from 'sonner';

interface AudioTrack {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  reciterName: string;
}

export interface RangePlaybackState {
  active: boolean;
  surahNumber: number;
  start: number;
  end: number;
  current: number;
  loop: boolean;
  repeatCount: number;
  currentRepeat: number;
  continueNextSurah: boolean;
}

const INITIAL_RANGE: RangePlaybackState = {
  active: false,
  surahNumber: 0,
  start: 1,
  end: 1,
  current: 1,
  loop: false,
  repeatCount: 1,
  currentRepeat: 1,
  continueNextSurah: false,
};

interface AudioPlayerContextType {
  // State
  isPlaying: boolean;
  isLoading: boolean;
  currentTrack: AudioTrack | null;

  // Range playback state (persists across navigation)
  rangePlayback: RangePlaybackState;

  // Controls
  play: (surahNumber: number, ayahNumber: number) => Promise<void>;
  pause: () => void;
  stop: () => void;
  resume: () => void;

  // Range playback controls
  startRangePlayback: (surahNumber: number, start: number, end: number, loop: boolean, repeatCount?: number, continueNextSurah?: boolean) => void;
  pauseRange: () => void;
  resumeRange: () => void;
  stopRange: () => void;

  // Navigation callback for "continue to next surah"
  navigateRef: React.MutableRefObject<((path: string) => void) | null>;

  // Optional external onEnded hook for page-local repeat modes (ayah/surah repeat in focus mode)
  localOnEnded: React.MutableRefObject<(() => void) | null>;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | undefined>(undefined);

export const AudioPlayerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { selectedReciter } = useQuran();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState>(INITIAL_RANGE);

  // Mutable ref mirrors rangePlayback for synchronous access in onEnded
  const rangeRef = useRef<RangePlaybackState>(INITIAL_RANGE);
  const navigateRef = useRef<((path: string) => void) | null>(null);
  const localOnEnded = useRef<(() => void) | null>(null);
  const playFnRef = useRef<(surahNumber: number, ayahNumber: number) => Promise<void>>();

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
        // Do NOT register a 'stop' handler — on mobile lockscreen, 'stop' kills
        // the audio session and prevents continued background playback.
        // Pausing is sufficient; users can stop via the app UI.
      }
    }
    return audioRef.current;
  }, []);

  // ─── Core play function ───
  const play = useCallback(async (surahNumber: number, ayahNumber: number) => {
    const audio = getOrCreateAudio();
    audio.pause();
    audio.currentTime = 0;
    setIsLoading(true);

    const audioUrl = getAudioUrl(selectedReciter.id, surahNumber, ayahNumber);
    const surah = surahList.find(s => s.number === surahNumber);

    setCurrentTrack({
      surahNumber,
      ayahNumber,
      surahName: surah?.englishName || `Surah ${surahNumber}`,
      reciterName: selectedReciter.name,
    });

    audio.oncanplay = () => setIsLoading(false);
    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${ayahNumber}`,
          artist: selectedReciter.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    };
    audio.onended = () => {
      // Keep mediaSession in 'paused' (not 'none') to preserve the audio session
      // on mobile lockscreen between ayahs, preventing the OS from killing JS execution.
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      handleOnEnded();
    };
    audio.onerror = (e: Event) => {
      const el = e.target as HTMLAudioElement;
      setIsPlaying(false);
      setIsLoading(false);
      let msg = 'Could not play audio';
      if (el.error?.code === MediaError.MEDIA_ERR_NETWORK) msg = 'Network error. Check your connection.';
      else if (el.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) msg = 'Audio format not supported. Try a different reciter.';
      toast.error(msg);
    };
    audio.onabort = () => {
      setIsPlaying(false);
      setIsLoading(false);
    };

    try {
      audio.src = audioUrl;
      audio.load();
      await audio.play();
    } catch (error) {
      setIsLoading(false);
      setIsPlaying(false);
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') toast.error('Tap the play button to enable audio');
        else if (error.name === 'NotSupportedError') toast.error('Audio format not supported');
        else toast.error('Could not play audio');
      }
    }
  }, [selectedReciter.id, selectedReciter.name, getOrCreateAudio]);

  // Keep playFnRef in sync
  playFnRef.current = play;

  // ─── Range playback onEnded handler ───
  const handleOnEnded = useCallback(() => {
    const r = rangeRef.current;

    if (!r.active) {
      // Delegate to page-local handler (e.g., focus-mode ayah/surah repeat)
      localOnEnded.current?.();
      return;
    }

    // Repeat current ayah?
    if (r.currentRepeat < r.repeatCount) {
      rangeRef.current = { ...r, currentRepeat: r.currentRepeat + 1 };
      setRangePlayback(rangeRef.current);
      playFnRef.current?.(r.surahNumber, r.current);
      return;
    }

    // Move to next ayah
    rangeRef.current = { ...r, currentRepeat: 1 };
    const nextAyah = r.current + 1;

    if (nextAyah <= r.end) {
      rangeRef.current = { ...rangeRef.current, current: nextAyah };
      setRangePlayback(rangeRef.current);
      playFnRef.current?.(r.surahNumber, nextAyah);
    } else if (r.loop) {
      rangeRef.current = { ...rangeRef.current, current: r.start };
      setRangePlayback(rangeRef.current);
      playFnRef.current?.(r.surahNumber, r.start);
    } else if (r.continueNextSurah) {
      if (r.surahNumber < 114) {
        // Stop current range, start next surah
        rangeRef.current = { ...INITIAL_RANGE };
        setRangePlayback(rangeRef.current);
        sessionStorage.setItem('autoPlayNextSurah', 'true');
        navigateRef.current?.(`/surah/${r.surahNumber + 1}`);
      } else {
        rangeRef.current = { ...INITIAL_RANGE };
        setRangePlayback(rangeRef.current);
        toast.success('Finished playing — last surah reached');
      }
    } else {
      // End playback
      rangeRef.current = { ...INITIAL_RANGE };
      setRangePlayback(rangeRef.current);
      toast.success('Finished playing selected range');
    }
  }, []);

  // ─── Range controls ───
  const startRangePlayback = useCallback((surahNumber: number, start: number, end: number, loop: boolean, repeatCount = 1, continueNextSurah = false) => {
    const state: RangePlaybackState = {
      active: true,
      surahNumber,
      start,
      end,
      current: start,
      loop,
      repeatCount,
      currentRepeat: 1,
      continueNextSurah,
    };
    rangeRef.current = state;
    setRangePlayback(state);
    play(surahNumber, start);

    const repeatInfo = repeatCount > 1 ? ` · ${repeatCount}x each` : '';
    const nextSurahInfo = continueNextSurah ? ' → next surah' : '';
    toast.info(`Playing ayahs ${start} to ${end}${loop ? ' (looping)' : ''}${repeatInfo}${nextSurahInfo}`);
  }, [play]);

  const pauseRange = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    }
    rangeRef.current = { ...rangeRef.current, active: false };
    setRangePlayback({ ...rangeRef.current });
  }, []);

  const resumeRange = useCallback(() => {
    const r = rangeRef.current;
    rangeRef.current = { ...r, active: true };
    setRangePlayback(rangeRef.current);
    play(r.surahNumber, r.current);
  }, [play]);

  const stopRange = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    }
    rangeRef.current = { ...INITIAL_RANGE };
    setRangePlayback(INITIAL_RANGE);
    setCurrentTrack(null);
  }, []);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current && currentTrack) {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    }
  }, [currentTrack]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    }
    rangeRef.current = { ...INITIAL_RANGE };
    setRangePlayback(INITIAL_RANGE);
    setCurrentTrack(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.oncanplay = null;
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.onabort = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  return (
    <AudioPlayerContext.Provider value={{
      isPlaying,
      isLoading,
      currentTrack,
      rangePlayback,
      play,
      pause,
      stop,
      resume,
      startRangePlayback,
      pauseRange,
      resumeRange,
      stopRange,
      navigateRef,
      localOnEnded,
    }}>
      {children}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  return ctx;
};
