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
 * Standard-quality per-ayah audio URL (Quran.com CDN, ~64 kbps).
 * Always available offline once a surah has been downloaded in
 * standard quality. Returns an empty string for unknown reciter ids.
 */
export const getStandardAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  return getQuranComAyahUrl(reciterId, surahNumber, ayahNumber) || '';
};

/**
 * High-quality per-ayah audio URL (everyayah.com, 128–192 kbps).
 * Falls back to the standard URL if the reciter has no HQ folder.
 */
export const getHqAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  return (
    getEveryAyahHqUrl(reciterId, surahNumber, ayahNumber) ||
    getStandardAudioUrl(reciterId, surahNumber, ayahNumber)
  );
};

/**
 * Persisted user preference: download surah audio in high quality.
 * When enabled, the download flow fetches the larger HQ files AND
 * offline cache lookups read the HQ URL so playback uses what was
 * actually saved.
 */
const HQ_DOWNLOAD_KEY = 'audio_hq_downloads';

export const getHqDownloadPref = (): boolean => {
  try { return localStorage.getItem(HQ_DOWNLOAD_KEY) === '1'; } catch { return false; }
};

export const setHqDownloadPref = (v: boolean): void => {
  try { localStorage.setItem(HQ_DOWNLOAD_KEY, v ? '1' : '0'); } catch {}
};

/**
 * URL to use when *downloading* and when looking up cached audio.
 * Driven by the HQ-download preference so the URL written into the
 * cache and the URL read out of it are always consistent.
 */
export const getDownloadAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  return getHqDownloadPref()
    ? getHqAudioUrl(reciterId, surahNumber, ayahNumber)
    : getStandardAudioUrl(reciterId, surahNumber, ayahNumber);
};

/**
 * URL to use when *streaming* (tap-play, online).
 * Online → always HQ for best fidelity.
 * Offline → fall back to whatever was downloaded so the cache hits.
 */
export const getStreamingAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (online) return getHqAudioUrl(reciterId, surahNumber, ayahNumber);
  return getDownloadAudioUrl(reciterId, surahNumber, ayahNumber);
};

/**
 * Legacy entry point. Used by the offline cache + merged-range blob
 * builder, which must read the same URL it wrote during download.
 * Kept as an alias for `getDownloadAudioUrl` to preserve cache integrity.
 */
export const getAudioUrl = (reciterId: string, surahNumber: number, ayahNumber: number): string => {
  return getDownloadAudioUrl(reciterId, surahNumber, ayahNumber);
};
