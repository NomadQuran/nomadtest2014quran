import { useState, useRef, useCallback } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

// Arabic word pronunciation audio from Wikimedia Commons (Shtooka Project)
// Native Arabic speaker recordings that clearly demonstrate each harakat
// Using Special:FilePath redirect which resolves to upload.wikimedia.org (CORS-enabled)
const WM = 'https://commons.wikimedia.org/wiki/Special:FilePath/';

const HARAKAT_AUDIO_MAP: Record<string, { url: string; word: string; transliteration: string }> = {
  // Short Vowels - demonstrated with clear Arabic words
  'fatha': {
    url: `${WM}Ar-%D8%A8%D8%A7%D8%A8.ogg`, // Ar-باب.ogg
    word: 'بَاب',
    transliteration: 'bāb (door)',
  },
  'kasra': {
    url: `${WM}Ar-%D8%A8%D9%8A%D9%86.ogg`, // Ar-بين.ogg
    word: 'بَيْن',
    transliteration: 'bayn (between)',
  },
  'damma': {
    url: `${WM}Ar-%D9%87%D9%88.ogg`, // Ar-هو.ogg
    word: 'هُوَ',
    transliteration: 'huwa (he)',
  },

  // Long Vowels - words with extended vowel sounds
  'alif-madd': {
    url: `${WM}Ar-%D9%86%D8%A7%D8%B1.ogg`, // Ar-نار.ogg
    word: 'نَار',
    transliteration: 'nār (fire)',
  },
  'yaa-madd': {
    url: `${WM}Ar-%D8%A8%D8%B9%D9%8A%D8%AF.ogg`, // Ar-بعيد.ogg
    word: 'بَعِيد',
    transliteration: "ba'eed (far)",
  },
  'waw-madd': {
    url: `${WM}Ar-%D9%88%D8%B5%D9%88%D9%84.ogg`, // Ar-وصول.ogg
    word: 'وُصُول',
    transliteration: 'wuṣūl (arrival)',
  },

  // Tanween - nunation endings
  'tanween-fath': {
    url: `${WM}Ar-%D8%A8%D8%B9%D9%8A%D8%AF%D8%A7%D9%8B.ogg`, // Ar-بعيداً.ogg
    word: 'بَعِيدًا',
    transliteration: "ba'eedan",
  },
  'tanween-kasr': {
    url: `${WM}Ar-%D9%86%D8%A7%D8%AF%D9%8D.ogg`, // Ar-نادٍ.ogg
    word: 'نَادٍ',
    transliteration: 'nādin (club)',
  },
  'tanween-damm': {
    url: `${WM}Ar-%D9%86%D8%B8%D8%A7%D9%85.ogg`, // Ar-نظام.ogg
    word: 'نِظَامٌ',
    transliteration: 'niẓāmun (system)',
  },

  // Sukoon - consonant with no vowel
  'sukoon': {
    url: `${WM}Ar-%D9%86%D8%B5%D9%81.ogg`, // Ar-نصف.ogg
    word: 'نِصْف',
    transliteration: 'niṣf (half)',
  },

  // Shadda - geminated consonants
  'shadda': {
    url: `${WM}Ar-%D8%AA%D8%B3%D8%A8%D8%A8.ogg`, // Ar-تسبب.ogg
    word: 'تَسَبَّبَ',
    transliteration: 'tasabbaba (caused)',
  },
  'shadda-fatha': {
    url: `${WM}Ar-%D8%AA%D8%B3%D8%A8%D8%A8.ogg`, // Ar-تسبب.ogg
    word: 'تَسَبَّبَ',
    transliteration: 'tasabbaba (caused)',
  },
  'shadda-kasra': {
    url: `${WM}Ar-%D8%AA%D9%82%D8%B1%D9%8A%D8%A8%D9%8A.ogg`, // Ar-تقريبي.ogg
    word: 'تَقْرِيبِيّ',
    transliteration: 'taqreebiyy (approximate)',
  },
  'shadda-damma': {
    url: `${WM}Ar-%D8%AA%D8%B7%D9%88%D8%B1.ogg`, // Ar-تطور.ogg
    word: 'تَطَوُّر',
    transliteration: 'taṭawwur (development)',
  },

  // Special marks
  'maddah': {
    url: `${WM}Ar-%D9%82%D9%85%D8%B1.ogg`, // Ar-قمر.ogg
    word: 'قَمَر',
    transliteration: 'qamar (moon)',
  },
  'hamzat-wasl': {
    url: `${WM}Ar-al_islam.ogg`, // Ar-al islam.ogg
    word: 'الإسلام',
    transliteration: 'al-islām (Islam)',
  },
  'alif-khanjariyya': {
    url: `${WM}Ar-%D9%87%D9%83%D8%B0%D8%A7.ogg`, // Ar-هكذا.ogg
    word: 'هٰكَذَا',
    transliteration: 'hākadhā (like this)',
  },
  'small-yaa': {
    url: `${WM}Ar-%D8%A8%D8%B9%D9%8A%D8%AF.ogg`, // Ar-بعيد.ogg
    word: 'بَعِيد',
    transliteration: "ba'eed (far)",
  },
  'small-waw': {
    url: `${WM}Ar-%D9%88%D8%AC%D9%88%D8%AF.ogg`, // Ar-وجود.ogg
    word: 'وُجُود',
    transliteration: 'wujūd (existence)',
  },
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
      audioRef.current.crossOrigin = 'anonymous';
    }
    return audioRef.current;
  }, []);

  const play = useCallback(async (harakaId: string) => {
    const entry = HARAKAT_AUDIO_MAP[harakaId];
    
    if (!entry) {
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

      audio.src = entry.url;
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

  const getAudioInfo = useCallback((harakaId: string) => {
    const entry = HARAKAT_AUDIO_MAP[harakaId];
    if (!entry) return null;
    return { word: entry.word, transliteration: entry.transliteration };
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
