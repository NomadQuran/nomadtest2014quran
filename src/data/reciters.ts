import { Reciter } from '@/types/quran';
import { getQuranComAyahUrl, getEveryAyahHqUrl } from '@/lib/quranComTimings';

/**
 * Reciter catalog — restricted to reciters Quran.com hosts so we get
 * exact verse timings for range playback AND consistent per-ayah audio
 * for tap-play. Subfolder fields are kept for legacy compatibility but
 * are no longer used to build URLs.
 */
export const reciters: Reciter[] = [
  {
    id: 'mishary',
    name: 'Mishary Rashid Alafasy',
    style: 'Murattal',
    subfolder: 'Alafasy/mp3',
  },
  {
    id: 'sudais',
    name: 'Abdul Rahman Al-Sudais',
    style: 'Murattal',
    subfolder: 'Sudais/mp3',
  },
  {
    id: 'shuraym',
    name: 'Saud Ash-Shuraym',
    style: 'Murattal',
    subfolder: 'Shuraym/mp3',
  },
  {
    id: 'shatri',
    name: 'Abu Bakr Ash-Shatri',
    style: 'Murattal',
    subfolder: 'Shatri/mp3',
  },
  {
    id: 'hanirifai',
    name: 'Hani Ar-Rifai',
    style: 'Murattal',
    subfolder: 'Rifai/mp3',
  },
  {
    id: 'husary',
    name: 'Mahmoud Khalil Al-Husary',
    style: 'Murattal',
    subfolder: 'Husary_64kbps',
  },
  {
    id: 'minshawi',
    name: 'Mohamed Siddiq Al-Minshawi',
    style: 'Mujawwad',
    subfolder: 'Minshawi/Murattal/mp3',
  },
  {
    id: 'abdulbasit',
    name: 'Abdul Basit Abdul Samad',
    style: 'Mujawwad',
    subfolder: 'AbdulBaset/Mujawwad/mp3',
  },
  {
    id: 'abdulbasitmurattal',
    name: 'Abdul Basit Abdul Samad',
    style: 'Murattal',
    subfolder: 'AbdulBaset/Murattal/mp3',
  },
];

/** Reciter ids that the app considers valid. Used to migrate stale settings. */
export const VALID_RECITER_IDS = new Set(reciters.map((r) => r.id));

/** Default reciter when a stored selection is no longer in the catalog. */
export const DEFAULT_RECITER_ID = 'mishary';

// Calculate global ayah number from surah and ayah number (kept for callers
// that still need a 1..6236 index, e.g. analytics).
const ayahCountBySurah = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
  89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
  12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
  30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6
];

export const getGlobalAyahNumber = (surahNumber: number, ayahNumber: number): number => {
  let globalNumber = 0;
  for (let i = 0; i < surahNumber - 1; i++) {
    globalNumber += ayahCountBySurah[i];
  }
  return globalNumber + ayahNumber;
};

/**
 * Per-ayah audio URL. Uses Quran.com's CDN exclusively (the catalog
 * only contains reciters they host). Returns an empty string for
 * unknown reciter ids — caller is responsible for handling that.
 */
export const getAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  return getQuranComAyahUrl(reciterId, surahNumber, ayahNumber) || '';
};
