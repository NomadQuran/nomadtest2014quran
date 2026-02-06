import { useState, useRef, useCallback } from 'react';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

/**
 * Wikimedia Commons filenames for dhikr that don't have a direct audio URL.
 * These are native Arabic speaker recordings resolved via the Wikimedia API.
 */
const WIKIMEDIA_DHIKR_MAP: Record<string, string> = {
  'subhanallah': 'Ar-سبحان الله.ogg',
  'alhamdulillah': 'Ar-الحمد لله.ogg',
  'allahu-akbar': 'Ar-الله أكبر.ogg',
  'subhanallah-al-adhim': 'Ar-سبحان الله العظيم.ogg',
  'la-hawla': 'Ar-لا حول ولا قوة إلا بالله.ogg',
  'after-salah-1': 'Ar-أستغفر الله.ogg',
  'forgiveness-parents': 'Ar-غفر.ogg',
  'sujud-sahw': 'Ar-سبحان الله.ogg',
};

// Cache resolved URLs to avoid repeated API calls
const urlCache = new Map<string, string>();

/**
 * Resolve a Wikimedia Commons filename to a direct upload URL via the API.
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

interface UseDhikrAudioReturn {
  isPlaying: boolean;
  isLoading: boolean;
  play: (dhikrId: string, directUrl?: string) => Promise<boolean>;
  stop: () => void;
}

export const useDhikrAudio = (): UseDhikrAudioReturn => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = 'auto';
    }
    return audioRef.current;
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  }, []);

  const play = useCallback(async (dhikrId: string, directUrl?: string): Promise<boolean> => {
    setIsLoading(true);
    triggerHaptic('light');

    let audioUrl = directUrl || null;

    // If no direct URL, try Wikimedia resolution
    if (!audioUrl) {
      const wikimediaFile = WIKIMEDIA_DHIKR_MAP[dhikrId];
      if (wikimediaFile) {
        audioUrl = await resolveWikimediaUrl(wikimediaFile);
      }
    }

    if (!audioUrl) {
      setIsLoading(false);
      console.warn(`No audio available for dhikr: ${dhikrId}`);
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
          console.error('Failed to play dhikr audio:', error);
          setIsPlaying(false);
          resolve(false);
        });
      };

      audio.onended = () => {
        setIsPlaying(false);
        resolve(true);
      };

      audio.onerror = () => {
        setIsLoading(false);
        setIsPlaying(false);
        console.error('Dhikr audio error');
        resolve(false);
      };

      audio.src = audioUrl!;
      audio.load();
    });
  }, [getOrCreateAudio]);

  return { isPlaying, isLoading, play, stop };
};
