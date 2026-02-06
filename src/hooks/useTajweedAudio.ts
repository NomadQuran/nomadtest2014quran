import { useState, useRef, useCallback, useEffect } from 'react';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

const SURAH_NAME_TO_NUMBER: Record<string, number> = {
  'Al-Fatiha': 1, 'Al-Baqarah': 2, 'Aal-Imran': 3, 'An-Nisa': 4,
  'Al-Maidah': 5, "Al-An'am": 6, "Al-A'raf": 7, 'Al-Anfal': 8,
  'At-Tawbah': 9, 'Yunus': 10, 'Hud': 11, 'Yusuf': 12,
  "Ar-Ra'd": 13, 'Ibrahim': 14, 'Al-Hijr': 15, 'An-Nahl': 16,
  'Al-Isra': 17, 'Al-Kahf': 18, 'Maryam': 19, 'Ta-Ha': 20,
  'Al-Anbiya': 21, 'Al-Hajj': 22, "Al-Mu'minun": 23, 'An-Nur': 24,
  'Al-Furqan': 25, "Ash-Shu'ara": 26, 'An-Naml': 27, 'Al-Qasas': 28,
  "Al-'Ankabut": 29, 'Ar-Rum': 30, 'Luqman': 31, 'As-Sajdah': 32,
  'Al-Ahzab': 33, 'Saba': 34, 'Fatir': 35, 'Ya-Sin': 36,
  'As-Saffat': 37, 'Sad': 38, 'Az-Zumar': 39, 'Ghafir': 40,
  'Fussilat': 41, 'Ash-Shura': 42, 'Az-Zukhruf': 43, 'Ad-Dukhan': 44,
  'Al-Jathiyah': 45, 'Al-Ahqaf': 46, 'Muhammad': 47, 'Al-Fath': 48,
  'Al-Hujurat': 49, 'Qaf': 50, 'Adh-Dhariyat': 51, 'At-Tur': 52,
  'An-Najm': 53, 'Al-Qamar': 54, 'Ar-Rahman': 55, "Al-Waqi'ah": 56,
  'Al-Hadid': 57, 'Al-Mujadila': 58, 'Al-Hashr': 59, 'Al-Mumtahanah': 60,
  'As-Saff': 61, "Al-Jumu'ah": 62, 'Al-Munafiqun': 63, 'At-Taghabun': 64,
  'At-Talaq': 65, 'At-Tahrim': 66, 'Al-Mulk': 67, 'Al-Qalam': 68,
  'Al-Haqqah': 69, "Al-Ma'arij": 70, 'Nuh': 71, 'Al-Jinn': 72,
  'Al-Muzzammil': 73, 'Al-Muddaththir': 74, 'Al-Qiyamah': 75, 'Al-Insan': 76,
  'Al-Mursalat': 77, 'An-Naba': 78, "An-Nazi'at": 79, 'Abasa': 80,
  'At-Takwir': 81, 'Al-Infitar': 82, 'Al-Mutaffifin': 83, 'Al-Inshiqaq': 84,
  'Al-Buruj': 85, 'At-Tariq': 86, "Al-A'la": 87, 'Al-Ghashiyah': 88,
  'Al-Fajr': 89, 'Al-Balad': 90, 'Ash-Shams': 91, 'Al-Layl': 92,
  'Ad-Duha': 93, 'Ash-Sharh': 94, 'At-Tin': 95, "Al-'Alaq": 96,
  'Al-Qadr': 97, 'Al-Bayyinah': 98, 'Az-Zalzalah': 99, "Al-'Adiyat": 100,
  "Al-Qari'ah": 101, 'At-Takathur': 102, "Al-'Asr": 103, 'Al-Humazah': 104,
  'Al-Fil': 105, 'Quraysh': 106, "Al-Ma'un": 107, 'Al-Kawthar': 108,
  'Al-Kafirun': 109, 'An-Nasr': 110, 'Al-Masad': 111, 'Al-Ikhlas': 112,
  'Al-Falaq': 113, 'An-Nas': 114,
};

export const resolveSurahNumber = (name: string): number | null => {
  return SURAH_NAME_TO_NUMBER[name] ?? null;
};

export const useTajweedAudio = () => {
  const { selectedReciter } = useQuran();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.preload = 'auto';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const play = useCallback((surahName: string, ayah: number, key?: string) => {
    const surahNumber = SURAH_NAME_TO_NUMBER[surahName];
    if (!surahNumber || !ayah) return;

    triggerHaptic('light');
    const audio = getOrCreateAudio();

    // Stop any current playback
    audio.pause();
    audio.currentTime = 0;

    setIsLoading(true);
    setPlayingKey(key || `${surahName}-${ayah}`);

    const audioUrl = getAudioUrl(selectedReciter.id, surahNumber, ayah);

    audio.oncanplay = () => setIsLoading(false);
    audio.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    audio.onended = () => {
      setIsPlaying(false);
      setPlayingKey(null);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setPlayingKey(null);
    };

    audio.src = audioUrl;
    audio.load();
    audio.play().catch(() => {
      setIsPlaying(false);
      setIsLoading(false);
      setPlayingKey(null);
    });
  }, [selectedReciter.id, getOrCreateAudio]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      setPlayingKey(null);
    }
  }, []);

  // Auto-cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.oncanplay = null;
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  return { isPlaying, isLoading, playingKey, play, stop };
};
