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

/** In-memory cache: surah number → array of { verse, text } */
let kfgqpcCache: Map<number, { verse: number; text: string }[]> | null = null;
let fetchPromise: Promise<Map<number, { verse: number; text: string }[]>> | null = null;

/**
 * Strip the trailing ayah number marker from aya_text.
 * KFGQPC data appends an Arabic-Indic digit sequence at the end, e.g. "… ١" or "… ١٢٣".
 * We strip it so it doesn't render as a visible number inside the ayah text
 * (the app displays ayah numbers separately).
 */
function stripAyahNumberSuffix(text: string): string {
  // Arabic-Indic digits: ٠١٢٣٤٥٦٧٨٩  (U+0660–U+0669)
  // The dataset appends a space + digits + optional non-breaking space at the end
  return text.replace(/[\s\u00A0]*[٠-٩]+[\s\u00A0]*$/, '').trim();
}

async function loadFullDataset(): Promise<Map<number, { verse: number; text: string }[]>> {
  const urls = [KFGQPC_JSON_URL, KFGQPC_JSON_FALLBACK];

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

      console.log(`KFGQPC dataset loaded: ${data.length} ayahs across ${map.size} surahs`);
      return map;
    } catch (err) {
      console.warn('KFGQPC fetch failed from', url, err);
    }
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
