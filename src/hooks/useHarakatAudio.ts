import { useState, useRef, useCallback, useEffect } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

// Arabic word pronunciation files from Wikimedia Commons (Shtooka Project)
// Native Arabic speaker recordings that demonstrate each harakat
// We store filenames and resolve direct URLs via the Wikimedia API (CORS-enabled)
const HARAKAT_AUDIO_MAP: Record<string, { filename: string; word: string; transliteration: string }> = {
  // Short Vowels
  'fatha': {
    filename: 'Ar-باب.ogg',
    word: 'بَاب',
    transliteration: 'bāb (door)',
  },
  'kasra': {
    filename: 'Ar-كتاب.ogg',
    word: 'كِتَاب',
    transliteration: 'kitāb (book)',
  },
  'damma': {
    filename: 'Ar-هو.ogg',
    word: 'هُوَ',
    transliteration: 'huwa (he)',
  },

  // Long Vowels
  'alif-madd': {
    filename: 'Ar-نار.ogg',
    word: 'نَار',
    transliteration: 'nār (fire)',
  },
  'yaa-madd': {
    filename: 'Ar-بعيد.ogg',
    word: 'بَعِيد',
    transliteration: "ba'eed (far)",
  },
  'waw-madd': {
    filename: 'Ar-وصول.ogg',
    word: 'وُصُول',
    transliteration: 'wuṣūl (arrival)',
  },

  // Tanween
  'tanween-fath': {
    filename: 'Ar-بعيداً.ogg',
    word: 'بَعِيدًا',
    transliteration: "ba'eedan",
  },
  'tanween-kasr': {
    filename: 'Ar-نادٍ.ogg',
    word: 'نَادٍ',
    transliteration: 'nādin (club)',
  },
  'tanween-damm': {
    filename: 'Ar-نظام.ogg',
    word: 'نِظَامٌ',
    transliteration: 'niẓāmun (system)',
  },

  // Sukoon
  'sukoon': {
    filename: 'Ar-نصف.ogg',
    word: 'نِصْف',
    transliteration: 'niṣf (half)',
  },

  // Shadda
  'shadda': {
    filename: 'Ar-تسبب.ogg',
    word: 'تَسَبَّبَ',
    transliteration: 'tasabbaba (caused)',
  },
  'shadda-fatha': {
    filename: 'Ar-تسبب.ogg',
    word: 'تَسَبَّبَ',
    transliteration: 'tasabbaba (caused)',
  },
  'shadda-kasra': {
    filename: 'Ar-تقريبي.ogg',
    word: 'تَقْرِيبِيّ',
    transliteration: 'taqreebiyy (approximate)',
  },
  'shadda-damma': {
    filename: 'Ar-تطور.ogg',
    word: 'تَطَوُّر',
    transliteration: 'taṭawwur (development)',
  },

  // Special marks
  'maddah': {
    filename: 'Ar-قمر.ogg',
    word: 'قَمَر',
    transliteration: 'qamar (moon)',
  },
  'hamzat-wasl': {
    filename: 'Ar-al islam.ogg',
    word: 'الإسلام',
    transliteration: 'al-islām (Islam)',
  },
  'alif-khanjariyya': {
    filename: 'Ar-هكذا.ogg',
    word: 'هٰكَذَا',
    transliteration: 'hākadhā (like this)',
  },
  'small-yaa': {
    filename: 'Ar-بعيد.ogg',
    word: 'بَعِيد',
    transliteration: "ba'eed (far)",
  },
  'small-waw': {
    filename: 'Ar-وجود.ogg',
    word: 'وُجُود',
    transliteration: 'wujūd (existence)',
  },
};

// Cache resolved URLs to avoid repeated API calls
const urlCache = new Map<string, string>();

/**
 * Resolve a Wikimedia Commons filename to a direct upload URL via the API.
 * The API supports CORS via the origin=* parameter.
 */
const resolveWikimediaUrl = async (filename: string): Promise<string | null> => {
  if (urlCache.has(filename)) {
    return urlCache.get(filename)!;
  }

  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${encodeURIComponent(filename)}&prop=imageinfo&iiprop=url&format=json&origin=*`;
    const response = await fetch(apiUrl);
    const data = await response.json();
    const pages = data.query?.pages;
    if (!pages) return null;

    const page = Object.values(pages)[0] as { imageinfo?: { url: string }[] };
    const url = page?.imageinfo?.[0]?.url || null;

    if (url) {
      urlCache.set(filename, url);
    }
    return url;
  } catch (error) {
    console.error('Failed to resolve Wikimedia URL:', error);
    return null;
  }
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
    const entry = HARAKAT_AUDIO_MAP[harakaId];
    
    if (!entry) {
      console.warn(`No audio for haraka: ${harakaId}`);
      options.onError?.(new Error(`No audio for ${harakaId}`));
      return false;
    }

    setIsLoading(true);
    setCurrentHarakaId(harakaId);
    triggerHaptic('light');

    // Resolve the direct URL via Wikimedia API
    const audioUrl = await resolveWikimediaUrl(entry.filename);
    if (!audioUrl) {
      setIsLoading(false);
      setCurrentHarakaId(null);
      options.onError?.(new Error(`Could not resolve audio URL for ${harakaId}`));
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

  // Auto-cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.oncanplaythrough = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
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
