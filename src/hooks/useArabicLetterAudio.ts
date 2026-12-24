import { useState, useCallback, useEffect, useRef } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { playAudioUrl, stopCurrentPlayback, preparePlayback } from '@/lib/webAudioPlayer';

// Self-hosted MP3 audio in Lovable Cloud storage (bucket: arabic-audio).
// MP3 plays natively on every browser including iOS Safari — no OGG decode needed.
const AUDIO_BASE = 'https://kwvwzmaxfowupcnrktfz.supabase.co/storage/v1/object/public/arabic-audio/letters';

const LETTER_IDS = new Set([
  'alif','ba','ta','tha','jim','ha','kha','dal','dhal','ra','zay','sin','shin',
  'sad','dad','taa','dhaa','ayn','ghayn','fa','qaf','kaf','lam','mim','nun',
  'ha2','waw','ya',
]);

// Version bump to bust any stale 0-byte cached responses from a previous upload.
const AUDIO_VERSION = '3';
const audioUrl = (id: string) => `${AUDIO_BASE}/${id}.mp3?v=${AUDIO_VERSION}`;

interface UseArabicLetterAudioOptions {
  onEnded?: (() => void) | undefined;
  onError?: ((error: Error) => void) | undefined;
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
    if (!LETTER_IDS.has(letterId)) {
      console.warn(`No audio file for letter: ${letterId}`);
      return false;
    }

    setIsLoading(true);
    triggerHaptic('light');

    // Synchronously prepare playback inside the gesture frame for iOS.
    const prepared = preparePlayback();

    const result = await playAudioUrl(audioUrl(letterId), {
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

  const hasAudio = useCallback((letterId: string) => LETTER_IDS.has(letterId), []);

  return {
    isPlaying,
    isLoading,
    play,
    stop,
    hasAudio,
  };
};
