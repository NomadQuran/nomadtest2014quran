import { useState, useRef, useCallback, useEffect } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { playAudioUrl, stopCurrentPlayback, preparePlayback } from '@/lib/webAudioPlayer';

// Self-hosted MP3 audio in Lovable Cloud storage (bucket: arabic-audio).
const AUDIO_BASE = 'https://kwvwzmaxfowupcnrktfz.supabase.co/storage/v1/object/public/arabic-audio/harakat';

const HARAKAT_INFO: Record<string, { word: string; transliteration: string }> = {
  'fatha': { word: 'بَاب', transliteration: 'bāb (door)' },
  'kasra': { word: 'كِتَاب', transliteration: 'kitāb (book)' },
  'damma': { word: 'هُوَ', transliteration: 'huwa (he)' },
  'alif-madd': { word: 'نَار', transliteration: 'nār (fire)' },
  'yaa-madd': { word: 'بَعِيد', transliteration: "ba'eed (far)" },
  'waw-madd': { word: 'وُصُول', transliteration: 'wuṣūl (arrival)' },
  'tanween-fath': { word: 'بَعِيدًا', transliteration: "ba'eedan" },
  'tanween-kasr': { word: 'نَادٍ', transliteration: 'nādin (club)' },
  'tanween-damm': { word: 'نِظَامٌ', transliteration: 'niẓāmun (system)' },
  'sukoon': { word: 'نِصْف', transliteration: 'niṣf (half)' },
  'shadda': { word: 'تَسَبَّبَ', transliteration: 'tasabbaba (caused)' },
  'shadda-fatha': { word: 'تَسَبَّبَ', transliteration: 'tasabbaba (caused)' },
  'shadda-kasra': { word: 'تَقْرِيبِيّ', transliteration: 'taqreebiyy (approximate)' },
  'shadda-damma': { word: 'تَطَوُّر', transliteration: 'taṭawwur (development)' },
  'maddah': { word: 'قَمَر', transliteration: 'qamar (moon)' },
  'hamzat-wasl': { word: 'الإسلام', transliteration: 'al-islām (Islam)' },
  'alif-khanjariyya': { word: 'هٰكَذَا', transliteration: 'hākadhā (like this)' },
  'small-yaa': { word: 'بَعِيد', transliteration: "ba'eed (far)" },
  'small-waw': { word: 'وُجُود', transliteration: 'wujūd (existence)' },
};

const audioUrl = (id: string) => `${AUDIO_BASE}/${id}.mp3`;

interface UseHarakatAudioOptions {
  onEnded?: (() => void) | undefined;
  onError?: ((error: Error) => void) | undefined;
}

export const useHarakatAudio = (options: UseHarakatAudioOptions = {}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentHarakaId, setCurrentHarakaId] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCurrentPlayback();
    };
  }, []);

  const play = useCallback(async (harakaId: string) => {
    if (!HARAKAT_INFO[harakaId]) {
      console.warn(`No audio for haraka: ${harakaId}`);
      options.onError?.(new Error(`No audio for ${harakaId}`));
      return false;
    }

    setIsLoading(true);
    setCurrentHarakaId(harakaId);
    triggerHaptic('light');

    const prepared = preparePlayback();

    const result = await playAudioUrl(audioUrl(harakaId), {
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
          setCurrentHarakaId(null);
          options.onEnded?.();
        }
      },
      onError: (error) => {
        if (mountedRef.current) {
          setIsLoading(false);
          setIsPlaying(false);
          setCurrentHarakaId(null);
          options.onError?.(error);
        }
      },
    });

    if (!result && mountedRef.current) {
      setIsLoading(false);
      setIsPlaying(false);
      setCurrentHarakaId(null);
    }

    return result;
  }, [options]);

  const stop = useCallback(() => {
    stopCurrentPlayback();
    setIsPlaying(false);
    setCurrentHarakaId(null);
  }, []);

  const hasAudio = useCallback((harakaId: string) => !!HARAKAT_INFO[harakaId], []);

  const getAudioInfo = useCallback((harakaId: string) => {
    const entry = HARAKAT_INFO[harakaId];
    return entry ? { word: entry.word, transliteration: entry.transliteration } : null;
  }, []);

  return {
    isPlaying,
    isLoading,
    currentHarakaId,
    play,
    stop,
    hasAudio,
    getAudioInfo,
  };
};
