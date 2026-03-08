import { useRef, useState, useCallback, useEffect } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { toast } from 'sonner';

const surahMap = new Map(surahList.map(s => [s.number, s]));

interface UseQuranAudioOptions {
  onEnded?: () => void;
  onError?: (error: string) => void;
  onMediaPause?: () => void;
  onMediaPlay?: () => void;
}

export const useQuranAudio = (options: UseQuranAudioOptions = {}) => {
  const { selectedReciter } = useQuran();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Stabilize options via ref so callbacks don't depend on object identity
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const reciterRef = useRef(selectedReciter);
  reciterRef.current = selectedReciter;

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
          optionsRef.current.onMediaPause?.();
        });
        navigator.mediaSession.setActionHandler('play', () => {
          audio.play().catch(() => {});
          setIsPlaying(true);
          navigator.mediaSession.playbackState = 'playing';
          optionsRef.current.onMediaPlay?.();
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
    
    const audioUrl = getAudioUrl(reciterRef.current.id, surahNumber, ayahNumber);

    audio.oncanplay = () => {
      setIsLoading(false);
    };

    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      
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
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      optionsRef.current.onEnded?.();
    };

    audio.onerror = (e: Event) => {
      const audioElement = e.target as HTMLAudioElement;
      setIsPlaying(false);
      setIsLoading(false);
      
      let userMessage = 'Could not play audio';
      if (audioElement.error?.code === MediaError.MEDIA_ERR_NETWORK) {
        userMessage = 'Network error. Check your connection.';
      } else if (audioElement.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        userMessage = 'Audio format not supported. Try a different reciter.';
      }
      
      toast.error(userMessage);
      optionsRef.current.onError?.(userMessage);
    };

    audio.onabort = () => {
      if (audioRef.current?.src) {
        setIsPlaying(false);
        setIsLoading(false);
      }
    };

    try {
      audio.src = audioUrl;
      audio.load();
      await audio.play();
    } catch (error) {
      setIsLoading(false);
      setIsPlaying(false);
      
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          toast.error('Tap the play button to enable audio');
        } else if (error.name === 'NotSupportedError') {
          toast.error('Audio format not supported');
        } else {
          toast.error('Could not play audio');
        }
      }
    }
  }, [getOrCreateAudio]);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    }
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
    }
  }, []);

  const toggle = useCallback(async (surahNumber: number, ayahNumber: number) => {
    if (isPlaying) {
      pause();
    } else {
      await play(surahNumber, ayahNumber);
    }
  }, [isPlaying, pause, play]);

  const cleanup = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      // Remove event handlers BEFORE clearing src to avoid triggering error toasts
      audioRef.current.oncanplay = null;
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onabort = null;
      audioRef.current.src = '';
      audioRef.current = null;
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  // Auto-cleanup on unmount so consumers don't need to remember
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

  return {
    isPlaying,
    isLoading,
    play,
    pause,
    stop,
    toggle,
    cleanup,
    audioRef,
  };
};