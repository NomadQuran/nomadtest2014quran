import { useState, useCallback, useEffect, useRef } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { playAudioUrl, stopCurrentPlayback, preparePlayback } from '@/lib/webAudioPlayer';

// Audio files from Wikimedia Commons - reliable Arabic letter pronunciations
const LETTER_AUDIO_MAP: Record<string, string> = {
  'alif': 'https://upload.wikimedia.org/wikipedia/commons/d/d4/Alif.ogg',
  'ba': 'https://upload.wikimedia.org/wikipedia/commons/8/88/Ba.ogg',
  'ta': 'https://upload.wikimedia.org/wikipedia/commons/4/4b/Ta.ogg',
  'tha': 'https://upload.wikimedia.org/wikipedia/commons/c/c3/Tha.ogg',
  'jim': 'https://upload.wikimedia.org/wikipedia/commons/5/5c/Jiim.ogg',
  'ha': 'https://upload.wikimedia.org/wikipedia/commons/4/46/7aa.ogg',
  'kha': 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Khaa.ogg',
  'dal': 'https://upload.wikimedia.org/wikipedia/commons/f/f7/Daal.ogg',
  'dhal': 'https://upload.wikimedia.org/wikipedia/commons/0/0a/Dhaal.ogg',
  'ra': 'https://upload.wikimedia.org/wikipedia/commons/1/16/Raa.ogg',
  'zay': 'https://upload.wikimedia.org/wikipedia/commons/c/c4/Zaay.ogg',
  'sin': 'https://upload.wikimedia.org/wikipedia/commons/4/44/Siin.ogg',
  'shin': 'https://upload.wikimedia.org/wikipedia/commons/d/d6/Shiin.ogg',
  'sad': 'https://upload.wikimedia.org/wikipedia/commons/9/9a/Saad.ogg',
  'dad': 'https://upload.wikimedia.org/wikipedia/commons/4/42/Daad.ogg',
  'taa': 'https://upload.wikimedia.org/wikipedia/commons/a/ae/Taa.ogg',
  'dhaa': 'https://upload.wikimedia.org/wikipedia/commons/c/c1/Dhaa.ogg',
  'ayn': 'https://upload.wikimedia.org/wikipedia/commons/f/f3/Ayn.ogg',
  'ghayn': 'https://upload.wikimedia.org/wikipedia/commons/8/87/Ghayn.ogg',
  'fa': 'https://upload.wikimedia.org/wikipedia/commons/4/44/Faa.ogg',
  'qaf': 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Qaaf.ogg',
  'kaf': 'https://upload.wikimedia.org/wikipedia/commons/6/64/Kaaf.ogg',
  'lam': 'https://upload.wikimedia.org/wikipedia/commons/b/bf/Laam.ogg',
  'mim': 'https://upload.wikimedia.org/wikipedia/commons/a/a8/Miim.ogg',
  'nun': 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Nuun.ogg',
  'ha2': 'https://upload.wikimedia.org/wikipedia/commons/1/1b/Haa.ogg',
  'waw': 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Waaw.ogg',
  'ya': 'https://upload.wikimedia.org/wikipedia/commons/e/e4/Yaa.ogg',
};

interface UseArabicLetterAudioOptions {
  onEnded?: () => void;
  onError?: (error: Error) => void;
}

export const useArabicLetterAudio = (options: UseArabicLetterAudioOptions = {}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCurrentPlayback();
    };
  }, []);

  const play = useCallback(async (letterId: string) => {
    const audioUrl = LETTER_AUDIO_MAP[letterId];
    
    if (!audioUrl) {
      console.warn(`No audio file for letter: ${letterId}`);
      return false;
    }

    setIsLoading(true);
    triggerHaptic('light');

    // CRITICAL: prepare playback SYNCHRONOUSLY inside the gesture handler
    // before any async work. This ensures iOS Safari counts the AudioContext
    // resume as user-initiated.
    const prepared = preparePlayback();

    const result = await playAudioUrl(audioUrl, {
      prepared,
      onPlay: () => {
        if (mountedRef.current) {
          setIsLoading(false);
          setIsPlaying(true);
        }
      },
      onEnded: () => {
        if (mountedRef.current) {
          setIsPlaying(false);
          options.onEnded?.();
        }
      },
      onError: (error) => {
        if (mountedRef.current) {
          setIsLoading(false);
          setIsPlaying(false);
          options.onError?.(error);
        }
      },
    });

    if (!result && mountedRef.current) {
      setIsLoading(false);
      setIsPlaying(false);
    }

    return result;
  }, [options]);

  const stop = useCallback(() => {
    stopCurrentPlayback();
    setIsPlaying(false);
  }, []);

  const hasAudio = useCallback((letterId: string) => {
    return !!LETTER_AUDIO_MAP[letterId];
  }, []);

  return {
    isPlaying,
    isLoading,
    play,
    stop,
    hasAudio,
  };
};
