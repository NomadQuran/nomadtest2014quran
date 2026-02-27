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

interface AudioPlayerContextType {
  // State
  isPlaying: boolean;
  isLoading: boolean;
  currentTrack: AudioTrack | null;
  
  // Controls
  play: (surahNumber: number, ayahNumber: number) => Promise<void>;
  pause: () => void;
  stop: () => void;
  resume: () => void;
  
  // For range playback integration
  onEnded: React.MutableRefObject<(() => void) | null>;
  onMediaPause: React.MutableRefObject<(() => void) | null>;
  onMediaPlay: React.MutableRefObject<(() => void) | null>;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | undefined>(undefined);

export const AudioPlayerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { selectedReciter } = useQuran();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  
  // Callback refs so SurahPage can wire in its range playback logic
  const onEnded = useRef<(() => void) | null>(null);
  const onMediaPause = useRef<(() => void) | null>(null);
  const onMediaPlay = useRef<(() => void) | null>(null);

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
          onMediaPause.current?.();
        });
        navigator.mediaSession.setActionHandler('play', () => {
          audio.play().catch(() => {});
          setIsPlaying(true);
          navigator.mediaSession.playbackState = 'playing';
          onMediaPlay.current?.();
        });
        navigator.mediaSession.setActionHandler('stop', () => {
          audio.pause();
          audio.currentTime = 0;
          setIsPlaying(false);
          navigator.mediaSession.playbackState = 'none';
        });
      }
    }
    return audioRef.current;
  }, []);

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
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      onEnded.current?.();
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
    setCurrentTrack(null);
  }, []);

  // Cleanup on unmount (app-level, so rarely called)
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
      play,
      pause,
      stop,
      resume,
      onEnded,
      onMediaPause,
      onMediaPlay,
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
