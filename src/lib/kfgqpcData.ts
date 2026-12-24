import { KFGQPC_R2_URL } from './quranDataHost';
/**
 * KFGQPC Hafs v18 Dataset Fetcher
 *
 * Fetches the official KFGQPC Hafs Uthmanic v18 dataset whose Unicode encoding
 * is specifically designed for the KFGQPC font. The full dataset (~6236 ayahs)
 * is fetched once and cached in memory for the session lifetime.
 *
 * Source: https://github.com/thetruetruth/quran-data-kfgqpc
 */

const KFGQPC_JSON_URL =
  'https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/main/hafs/data/hafsData_v18.json';
const KFGQPC_JSON_FALLBACK =
  'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs/data/hafsData_v18.json';

interface KfgqpcAyah {
  id: number;
  jozz: number;
  sora: number;
  sora_name_en: string;
  sora_name_ar: string;
  page: number;
  line_start: number;
  line_end: number;
  aya_no: number;
  aya_text: string;
  aya_text_emlaey: string;
}

/**
 * Strip the trailing ayah number marker from aya_text.
 * Keep the text as-is — preserve ayah end markers for display
 * (the app displays ayah numbers separately).
 */
function stripAyahNumberSuffix(text: string): string {
  return text.trim();
}

/** In-memory cache: surah number → array of { verse, text } */
let kfgqpcCache: Map<number, { verse: number; text: string }[]> | null = null;
let fetchPromise: Promise<Map<number, { verse: number; text: string }[]>> | null = null;

// IndexedDB persistence so the dataset survives offline reloads
const DB_NAME = 'quran_kfgqpc_db';
const DB_VERSION = 1;
const STORE = 'dataset';
const DATASET_KEY = 'hafs_v18';

let dbPromise: Promise<IDBDatabase> | null = null;
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}

async function readDatasetFromDB(): Promise<Map<number, { verse: number; text: string }[]> | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(DATASET_KEY);
      req.onsuccess = () => {
        const raw = req.result as { verse: number; text: string }[][] | null;
        if (!raw) return resolve(null);
        // raw is stored as an array indexed by surah-1
        const map = new Map<number, { verse: number; text: string }[]>();
        for (let i = 0; i < raw.length; i++) {
          if (raw[i]?.length) map.set(i + 1, raw[i]!);
        }
        resolve(map.size > 0 ? map : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeDatasetToDB(map: Map<number, { verse: number; text: string }[]>): Promise<void> {
  try {
    const db = await openDB();
    // Convert map to compact array (index = surah - 1)
    const arr: { verse: number; text: string }[][] = new Array(114);
    for (let i = 1; i <= 114; i++) arr[i - 1] = map.get(i) || [];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(arr, DATASET_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('KFGQPC IndexedDB write failed:', err);
  }
}

async function loadFullDataset(): Promise<Map<number, { verse: number; text: string }[]>> {
  // 1) Try IndexedDB first (works offline)
  const fromDb = await readDatasetFromDB();
  if (fromDb) {
    console.log(`KFGQPC dataset loaded from IndexedDB: ${fromDb.size} surahs`);
    return fromDb;
  }

  // 2) Fetch from network and persist
  const urls = [KFGQPC_R2_URL, KFGQPC_JSON_URL, KFGQPC_JSON_FALLBACK];

  // Retry a few times before giving up — this is our ONLY Arabic source now,
  // so we prefer to wait/loop rather than serve a font-incompatible fallback.
  const MAX_ATTEMPTS = 4;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;

        const data: KfgqpcAyah[] = await res.json();
        const map = new Map<number, { verse: number; text: string }[]>();

        for (const entry of data) {
          const surahNum = entry.sora;
          if (!map.has(surahNum)) {
            map.set(surahNum, []);
          }
          map.get(surahNum)!.push({
            verse: entry.aya_no,
            text: stripAyahNumberSuffix(entry.aya_text),
          });
        }

        console.log(`KFGQPC dataset loaded from network: ${data.length} ayahs across ${map.size} surahs`);
        writeDatasetToDB(map);
        return map;
      } catch (err) {
        console.warn('KFGQPC fetch failed from', url, err);
      }
    }
    // Exponential-ish backoff between full-cycle retries
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }

  throw new Error('Failed to load KFGQPC dataset from all sources');
}

/**
 * Get the KFGQPC dataset, fetching once if not already loaded.
 * Multiple callers will share the same in-flight promise.
 */
async function getDataset(): Promise<Map<number, { verse: number; text: string }[]>> {
  if (kfgqpcCache) return kfgqpcCache;

  if (!fetchPromise) {
    fetchPromise = loadFullDataset().then((map) => {
      kfgqpcCache = map;
      fetchPromise = null;
      return map;
    }).catch((err) => {
      fetchPromise = null;
      throw err;
    });
  }

  return fetchPromise;
}

/**
 * Get plain Arabic text for a specific surah from the KFGQPC v18 dataset.
 * Returns null if the dataset can't be loaded or the surah isn't found.
 */
export async function getKfgqpcSurah(
  surahNumber: number
): Promise<{ chapter: { verse: number; text: string }[] } | null> {
  try {
    const dataset = await getDataset();
    const chapter = dataset.get(surahNumber);
    if (!chapter || chapter.length === 0) return null;
    return { chapter };
  } catch (err) {
    console.error('Failed to get KFGQPC surah:', err);
    return null;
  }
}

/**
 * Pre-load the dataset (call early during app init for faster first surah load).
 */
export function preloadKfgqpcData(): void {
  getDataset().catch(() => {
    // Silently fail; will retry on next getSurah call
  });
}
