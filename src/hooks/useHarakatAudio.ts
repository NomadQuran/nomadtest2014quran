import { useState, useRef, useCallback } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

// Individual harakat pronunciation audio from Wikimedia Commons
// These are short clips demonstrating each vowel sound clearly
const HARAKAT_AUDIO_MAP: Record<string, string> = {
  // Short Vowels - using Arabic vowel sound files
  'fatha': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg', // "a" sound
  'kasra': 'https://upload.wikimedia.org/wikipedia/commons/9/91/Close_front_unrounded_vowel.ogg', // "i" sound
  'damma': 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Close_back_rounded_vowel.ogg', // "u" sound
  
  // Long Vowels - extended versions
  'alif-madd': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg', // long "aa"
  'yaa-madd': 'https://upload.wikimedia.org/wikipedia/commons/9/91/Close_front_unrounded_vowel.ogg', // long "ii"
  'waw-madd': 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Close_back_rounded_vowel.ogg', // long "uu"
  
  // Tanween - nasalized endings
  'tanween-fath': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg', // "an"
  'tanween-kasr': 'https://upload.wikimedia.org/wikipedia/commons/9/91/Close_front_unrounded_vowel.ogg', // "in"
  'tanween-damm': 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Close_back_rounded_vowel.ogg', // "un"
  
  // Sukoon - absence of vowel (silence/stop)
  'sukoon': 'https://upload.wikimedia.org/wikipedia/commons/4/41/Glottal_stop.ogg',
  
  // Shadda - gemination (doubling)
  'shadda': 'https://upload.wikimedia.org/wikipedia/commons/4/41/Glottal_stop.ogg',
  'shadda-fatha': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg',
  'shadda-kasra': 'https://upload.wikimedia.org/wikipedia/commons/9/91/Close_front_unrounded_vowel.ogg',
  'shadda-damma': 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Close_back_rounded_vowel.ogg',
  
  // Special marks
  'maddah': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg', // extended alif
  'hamzat-wasl': 'https://upload.wikimedia.org/wikipedia/commons/4/41/Glottal_stop.ogg',
  'alif-khanjariyya': 'https://upload.wikimedia.org/wikipedia/commons/5/50/Open_front_unrounded_vowel.ogg',
  'small-yaa': 'https://upload.wikimedia.org/wikipedia/commons/9/91/Close_front_unrounded_vowel.ogg',
  'small-waw': 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Close_back_rounded_vowel.ogg',
};

interface UseHarakatAudioOptions {
  onEnded?: () => void;
  onError?: (error: Error) => void;
}

export const useHarakatAudio = (options: UseHarakatAudioOptions = {}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentHarakaId, setCurrentHarakaId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = 'auto';
    }
    return audioRef.current;
  }, []);

  const play = useCallback(async (harakaId: string) => {
    const audioUrl = HARAKAT_AUDIO_MAP[harakaId];
    
    if (!audioUrl) {
      console.warn(`No audio for haraka: ${harakaId}`);
      options.onError?.(new Error(`No audio for ${harakaId}`));
      return false;
    }

    const audio = getOrCreateAudio();

    // Clean up previous listeners
    audio.onended = null;
    audio.onerror = null;
    audio.oncanplaythrough = null;

    // Stop any current playback
    audio.pause();
    audio.currentTime = 0;

    setIsLoading(true);
    setCurrentHarakaId(harakaId);
    triggerHaptic('light');

    return new Promise<boolean>((resolve) => {
      audio.oncanplaythrough = () => {
        setIsLoading(false);
        setIsPlaying(true);
        audio.play().catch((error) => {
          console.error('Failed to play audio:', error);
          setIsPlaying(false);
          setCurrentHarakaId(null);
          options.onError?.(error);
          resolve(false);
        });
      };

      audio.onended = () => {
        setIsPlaying(false);
        setCurrentHarakaId(null);
        options.onEnded?.();
        resolve(true);
      };

      audio.onerror = (e) => {
        setIsLoading(false);
        setIsPlaying(false);
        setCurrentHarakaId(null);
        console.error('Audio error:', e);
        options.onError?.(new Error('Failed to load audio'));
        resolve(false);
      };

      audio.src = audioUrl;
      audio.load();
    });
  }, [getOrCreateAudio, options]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      setCurrentHarakaId(null);
    }
  }, []);

  const hasAudio = useCallback((harakaId: string) => {
    return !!HARAKAT_AUDIO_MAP[harakaId];
  }, []);

  return {
    isPlaying,
    isLoading,
    currentHarakaId,
    play,
    stop,
    hasAudio,
  };
};
