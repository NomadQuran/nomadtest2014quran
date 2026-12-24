import { fetchTranslation, fetchWbwChapter } from '@/lib/quranDataHost';
/**
 * First-visit background pre-warm.
 *
 * On the very first app boot (and any subsequent boot where the work
 * isn't yet complete) this fetches the resources every user needs no
 * matter which surah they open:
 *
 *   1. The KFGQPC Hafs woff2 font  (one file, ~700 KB)
 *   2. The KFGQPC Naskh woff2 font (one file, used for non-Quranic text)
 *   3. Roman-script transliteration for all 114 surahs
 *   4. The user's currently-selected translation for all 114 surahs
 *
 * Tajweed and word-by-word stay lazy — they're only needed when a surah
 * is actually opened, and they're heavy.
 *
 * The work runs in the background after the app shell has rendered so
 * the first paint isn't blocked. Each surah-level fetch is a no-op if
 * the entry is already in the translation cache, so re-runs are cheap.
 */
import {
  getCachedTranslation,
  setCachedTranslation,
  hasTransliterationCached,
  hasTranslationCached,
  hydrateTranslationCache,
  type CachedSurahData,
} from '@/lib/translationCache';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';

const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';
// Fawaz repo lives on raw.githubusercontent.com only — jsDelivr 403s every
// file in this repo because it exceeds the 50 MB per-package limit. The
// previous fallback wasted one request per surah for nothing.
const FAWAZ_RAW = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';

const HAFS_FONT_URL =
  'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2';
const NASKH_FONT_URL =
  'https://sunnah.com/css/fonts/KFGQPCUthmanTahaNaskh.woff2';

const FLAG_KEY = 'first_visit_prefetch_v2';

/** Per-surah Fawaz fetch — raw.github only (jsDelivr can no longer serve this repo). */
async function fetchFawazSurah(edition: string, surahNumber: number): Promise<{ verse: number; text: string }[] | null> {
  try {
    const r = await fetchTranslation(edition, surahNumber).catch(() => new Response(null, { status: 404 }));
    if (!r.ok) return null;
    const data = await r.json();
    if (Array.isArray(data)) {
      return data.map((v: any) => ({
        verse: typeof v.verse === 'string' ? parseInt(v.verse, 10) : v.verse,
        text: v.text,
      }));
    }
    if (Array.isArray(data?.chapter)) {
      return data.chapter.map((v: any) => ({
        verse: typeof v.verse === 'string' ? parseInt(v.verse, 10) : v.verse,
        text: v.text,
      }));
    }
  } catch {}
  return null;
}

async function fetchTransliterationSurah(surahNumber: number): Promise<{ verse: number; text: string }[]> {
  try {
    const r = await fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/en.transliteration`);
    if (!r.ok) return [];
    const json = await r.json();
    const ayahs = json?.data?.ayahs;
    if (!Array.isArray(ayahs)) return [];
    return ayahs.map((a: any) => ({ verse: a.numberInSurah, text: a.text }));
  } catch {
    return [];
  }
}

/** Warm the SW font caches. The browser also caches via @font-face, but
 *  forcing a fetch puts the response into the workbox CacheFirst entry. */
async function warmFonts(): Promise<void> {
  try {
    await Promise.all([
      fetch(HAFS_FONT_URL, { mode: 'no-cors' }),
      fetch(NASKH_FONT_URL, { mode: 'no-cors' }),
    ]);
  } catch {}
}

export interface PrefetchOptions {
  /** Edition id for the user's current default translation (e.g. "eng-mustafakhlat"). */
  editionId: string;
  /** Language code for the cache key (e.g. "en"). */
  languageCode: string;
  /** Per-surah delay to be polite to the source APIs. */
  surahDelayMs?: number | undefined;
}

/**
 * Run the first-visit prefetch. Idempotent — safe to call on every boot;
 * it skips work that's already cached and finishes silently.
 *
 * Returns when all four resources are warmed (or after best-effort).
 */
export async function runFirstVisitPrefetch(opts: PrefetchOptions): Promise<void> {
  const { editionId, languageCode, surahDelayMs = 80 } = opts;

  // Make sure the in-memory cache mirror is loaded before we start
  // skip-checking — otherwise we'd re-download already-cached surahs.
  await hydrateTranslationCache();

  // Plain Quran dataset (idempotent, persisted in IDB by kfgqpcData).
  await getKfgqpcSurah(1).catch(() => {});

  // Fonts in parallel with surah fetches — they're independent.
  const fontsPromise = warmFonts();

  const cacheKey = `${languageCode}_${editionId}`;

  for (let n = 1; n <= 114; n++) {
    const needsTranslation = !hasTranslationCached(n, languageCode);
    const needsTransliteration = !hasTransliterationCached(n);
    if (!needsTranslation && !needsTransliteration) continue;

    const existing: CachedSurahData =
      getCachedTranslation(n, cacheKey, false) ||
      getCachedTranslation(n, languageCode, false) || {
        arabic: [],
        translation: [],
        transliteration: [],
      };

    // Pull plain Arabic from the already-cached KFGQPC dataset so the
    // entry is fully self-contained when read by useQuranData.fetchSurah.
    let arabic = existing.arabic;
    if (arabic.length === 0) {
      try {
        const k = await getKfgqpcSurah(n);
        if (k?.chapter?.length) {
          arabic = k.chapter.map((a) => ({
            number: a.verse,
            text: a.text,
            numberInSurah: a.verse,
          }));
        }
      } catch {}
    }

    let translation = existing.translation;
    if (needsTranslation) {
      const fetched = await fetchFawazSurah(editionId, n);
      if (fetched && fetched.length > 0) {
        translation = fetched.map((t) => ({
          number: t.verse,
          text: t.text,
          numberInSurah: t.verse,
        }));
      }
    }

    let transliteration = existing.transliteration;
    if (needsTransliteration) {
      const fetched = await fetchTransliterationSurah(n);
      if (fetched.length > 0) {
        transliteration = fetched.map((t) => ({
          number: t.verse,
          text: t.text,
          numberInSurah: t.verse,
        }));
      }
    }

    const merged: CachedSurahData = { arabic, translation, transliteration };
    if (merged.arabic.length || merged.translation.length || merged.transliteration.length) {
      // Persist under both the edition-scoped key and the bare language
      // key so any read path (with or without edition) finds it.
      setCachedTranslation(n, cacheKey, false, merged);
      setCachedTranslation(n, languageCode, false, merged);
      setCachedTranslation(n, cacheKey, true, merged);
    }

    if (surahDelayMs > 0) await new Promise((r) => setTimeout(r, surahDelayMs));
  }

  await fontsPromise;
  try {
    localStorage.setItem(FLAG_KEY, JSON.stringify({ at: Date.now(), editionId, languageCode }));
  } catch {}
}

/**
 * Schedule the prefetch to run after the app has rendered. Uses
 * `requestIdleCallback` if available so we never compete with the
 * critical render path. Safe to call repeatedly — only one run is
 * active at a time.
 */
let scheduled = false;
export function scheduleFirstVisitPrefetch(opts: PrefetchOptions): void {
  if (scheduled) return;
  scheduled = true;
  const start = () => {
    runFirstVisitPrefetch(opts)
      .catch((err) => console.warn('[firstVisitPrefetch] failed:', err))
      .finally(() => { scheduled = false; });
  };
  // Wait for the app to be interactive before grabbing bandwidth.
  const ric: any = (window as any).requestIdleCallback;
  if (typeof ric === 'function') {
    ric(start, { timeout: 5000 });
  } else {
    setTimeout(start, 2500);
  }
}
