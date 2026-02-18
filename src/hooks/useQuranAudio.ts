import { useRef, useState, useCallback, useEffect } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { toast } from 'sonner';

interface UseQuranAudioOptions {
  onEnded?: () => void;
  onError?: (error: string) => void;
}

export const useQuranAudio = (options: UseQuranAudioOptions & { onMediaPause?: () => void; onMediaPlay?: () => void } = {}) => {
  const { selectedReciter } = useQuran();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      // Critical for iOS Safari
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      // Don't set crossOrigin here; some CDNs reject CORS media loads and browsers surface it as "no supported source".
      audio.preload = 'auto';
      
      audioRef.current = audio;

      // Register Media Session action handlers for lock screen controls
      if ('mediaSession' in navigator) {
        navigator.mediaSession.setActionHandler('pause', () => {
          audio.pause();
          setIsPlaying(false);
          navigator.mediaSession.playbackState = 'paused';
          options.onMediaPause?.();
        });
        navigator.mediaSession.setActionHandler('play', () => {
          audio.play().catch(() => {});
          setIsPlaying(true);
          navigator.mediaSession.playbackState = 'playing';
          options.onMediaPlay?.();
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
    
    // Stop any current playback
    audio.pause();
    audio.currentTime = 0;
    
    setIsLoading(true);
    
    const audioUrl = getAudioUrl(selectedReciter.id, surahNumber, ayahNumber);
    console.log('[QuranAudio] Playing:', audioUrl);

    // Set up event handlers
    const handleCanPlay = () => {
      console.log('[QuranAudio] Can play');
      setIsLoading(false);
    };

    const handlePlay = () => {
      console.log('[QuranAudio] Playing');
      setIsPlaying(true);
      setIsLoading(false);
      
      // Set Media Session metadata for lock screen controls
      if ('mediaSession' in navigator) {
        const surah = surahList.find(s => s.number === surahNumber);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${ayahNumber}`,
          artist: selectedReciter.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    };

    const handleEnded = () => {
      console.log('[QuranAudio] Ended');
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        // Keep session as 'paused' (not 'none') so the OS doesn't kill
        // the audio session between ayahs during range/continuous playback.
        // This prevents lockscreen playback from stopping.
        navigator.mediaSession.playbackState = 'paused';
      }
      options.onEnded?.();
    };

    const handleError = (e: Event) => {
      const audioElement = e.target as HTMLAudioElement;
      const errorMessage = audioElement.error?.message || 'Unknown audio error';
      console.error('[QuranAudio] Error:', audioElement.error?.code, errorMessage);
      setIsPlaying(false);
      setIsLoading(false);
      
      // Provide user-friendly error messages
      let userMessage = 'Could not play audio';
      if (audioElement.error?.code === MediaError.MEDIA_ERR_NETWORK) {
        userMessage = 'Network error. Check your connection.';
      } else if (audioElement.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        userMessage = 'Audio format not supported. Try a different reciter.';
      }
      
      toast.error(userMessage);
      options.onError?.(userMessage);
    };

    const handleAbort = () => {
      // Only log abort if src is set (ignore cleanup-triggered aborts)
      if (audioRef.current?.src) {
        console.log('[QuranAudio] Aborted');
      }
      setIsPlaying(false);
      setIsLoading(false);
    };

    // Remove old listeners and add new ones
    audio.oncanplay = handleCanPlay;
    audio.onplay = handlePlay;
    audio.onended = handleEnded;
    audio.onerror = handleError;
    audio.onabort = handleAbort;

    try {
      // Set source and load
      audio.src = audioUrl;
      audio.load();
      
      // Wait for the audio to be ready enough to play
      await audio.play();
    } catch (error) {
      console.error('[QuranAudio] Play failed:', error);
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
  }, [selectedReciter.id, selectedReciter.name, getOrCreateAudio, options]);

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