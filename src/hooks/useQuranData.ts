import { fetchTranslation, fetchWbwChapter } from '@/lib/quranDataHost';
import { useState, useCallback, useRef } from 'react';
import { Surah } from '@/types/quran';
import { FawazEdition } from '@/hooks/useEditions';
import { getCachedTranslation, hydrateTranslationCache, setCachedTranslation, CachedSurahData } from '@/lib/translationCache';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { correctTransliterationList } from '@/data/transliterationCorrections';

const QURAN_API = 'https://quranapi.pages.dev/api';
const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';
// Fawaz repo lives on raw.githubusercontent.com only — jsDelivr 403s every
// file in this repo because it exceeds the 50 MB per-package limit.
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';

// Strip Unicode characters that KFGQPC font can't render (end-of-ayah markers, ornate symbols)
function stripEndOfAyahMarkers(text: string): string {
  return text
    .replace(/<span\s+class=end>.*?<\/span>/gi, '')  // tajweed end markers
    .replace(/[\u06DD\u0600-\u0605\u08E2]/g, '')     // Unicode end-of-ayah / number signs
    .replace(/\s{2,}/g, ' ')                          // collapse double spaces
    .trim();
}

// Per-surah Fawaz fetch. Single source of truth used by every code path.
async function fetchSurahFileFromFawazDir(edition: string, surahNumber: number): Promise<any> {
  try {
    const res = await fetchTranslation(edition, surahNumber).catch(() => new Response(null, { status: 404 }));
    if (!res.ok) return null;
    const data = await res.json();

    // Common format: an array of { verse, text }
    if (Array.isArray(data)) {
      return {
        chapter: data
          .filter((v: any) => v && (v.verse != null || v.text != null))
          .map((v: any) => ({ verse: v.verse, text: v.text })),
      };
    }

    // Some editions may already wrap it
    if (data && typeof data === 'object' && Array.isArray((data as any).chapter)) {
      return data;
    }
  } catch (err) {
    console.log('Per-surah Fawaz fetch failed:', err);
  }

  return null;
}

type TajweedSurahData = { chapter: { verse: number; text: string }[] };

async function fetchPlainUthmaniFromQuranCom(surahNumber: number): Promise<TajweedSurahData | null> {
  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${surahNumber}`
    );
    if (!res.ok) return null;

    const data = await res.json();
    const verses = data?.verses;
    if (!Array.isArray(verses)) return null;

    const chapter = verses
      .map((v: any) => {
        const verseKey = typeof v.verse_key === 'string' ? v.verse_key : '';
        const verseNum = parseInt(verseKey.split(':')[1], 10);
        const text = stripEndOfAyahMarkers(typeof v.text_uthmani === 'string' ? v.text_uthmani : '');
        return { verse: verseNum, text };
      })
      .filter((a: any) => Number.isFinite(a.verse) && a.verse > 0 && a.text.length > 0);

    if (chapter.length === 0) return null;
    return { chapter };
  } catch (err) {
    console.log('Quran.com plain uthmani fetch failed:', err);
    return null;
  }
}



// Default Fawaz dash-form slugs by language. MUST match real per-surah
// files at raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/<slug>/<n>.json
// (the old abbreviated slugs no longer exist in the repo).
const fawazEditionsByLanguage: Record<string, string> = {
  en: 'eng-mustafakhattaba', // The Clear Quran (Allah edition)
  so: 'som-mahmudmuhammada',
  ur: 'urd-fatehmuhammadja',
  tr: 'tur-diyanetvakfi',
  id: 'ind-indonesianislam',
  fr: 'fra-muhammadhamidul',
};

// Per-surah Fawaz fetcher — single source of truth used by every code path
// (replacing the previous whole-edition fetch that pulled 5–10 MB just to
// extract one surah). Tries the per-surah file first on raw GitHub, then
// the jsDelivr mirror.
async function fetchFromFawaz(edition: string, surahNumber: number): Promise<{ chapter: { verse: number; text: string }[] } | null> {
  const data = await fetchSurahFileFromFawazDir(edition, surahNumber);
  if (data?.chapter?.length) return data;
  return null;
}

// Bismillah translation cache: editionKey → translation text
const bismillahCache = new Map<string, string>();

// In-flight request dedup: if multiple components ask for the same surah
// (same lang + edition + tajweed) at the same moment, share the single
// promise instead of firing N identical network waterfalls.
const inflightSurahFetches = new Map<string, Promise<CachedSurahData | null>>();

export const useQuranData = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const fetchSurah = useCallback(async (
    surahNumber: number, 
    useTajweed: boolean = false,
    languageCode: string = 'en',
    edition?: FawazEdition,
    options?: { skipTransliteration?: boolean | undefined }
  ): Promise<CachedSurahData | null> => {
    setError(null);
    setIsOffline(false);
    await hydrateTranslationCache();
    
    // Use edition id for caching if available, otherwise use language code
    const cacheKey = edition ? `${languageCode}_${edition.id}` : languageCode;
    
    // Check cache first. Treat an entry with an empty translation array as a
    // miss when we're online — this happens if a previous offline fetch
    // poisoned the cache with KFGQPC arabic + empty translation.
    const cached = getCachedTranslation(surahNumber, cacheKey, useTajweed);
    const cachedHasTranslation = !!cached && Array.isArray(cached.translation) && cached.translation.length > 0;
    if (cached && (cachedHasTranslation || !navigator.onLine)) {
      return { ...cached, transliteration: correctTransliterationList(surahNumber, cached.transliteration) };
    }
    setLoading(true);

    // In-flight dedup: if an identical request is already running, wait on it
    // instead of starting a parallel network waterfall.
    const inflightKey = `${surahNumber}|${cacheKey}|${useTajweed ? 't' : 'p'}|${options?.skipTransliteration ? 's' : 'f'}`;
    const existing = inflightSurahFetches.get(inflightKey);
    if (existing) {
      try {
        const result = await existing;
        return result;
      } finally {
        setLoading(false);
      }
    }

    const work = (async (): Promise<CachedSurahData | null> => {
      try {
        // Determine which edition to use
        const editionToUse = edition?.id || fawazEditionsByLanguage[languageCode] || 'eng-mustafakhattaba';

        // --- Parallel fetch: Arabic (always KFGQPC plain), translation, transliteration, and fallback data ---
        // KFGQPC is the ONLY Arabic source. If it fails, we throw and the UI
        // stays in loading/error state rather than rendering incompatible
        // Unicode (Quran.com uthmani, quranapi.pages.dev, etc.) that misrenders
        // in the KFGQPC font.
        const arabicPromise = getKfgqpcSurah(surahNumber);

        const translationPromise = fetchFromFawaz(editionToUse, surahNumber);

        const transliterationPromise = options?.skipTransliteration
          ? Promise.resolve(null)
          : fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/en.transliteration`)
              .then(r => r.ok ? r.json() : null)
              .catch(() => null);

        // Fallback data (quranapi.pages.dev) — fetched in parallel in case primary sources fail
        const fallbackPromise = fetch(`${QURAN_API}/${surahNumber}.json`)
          .then(r => r.json())
          .catch(() => null);

        const [arabicData, translationData, translitJson, quranApiData] = await Promise.all([
          arabicPromise,
          translationPromise,
          transliterationPromise,
          fallbackPromise,
        ]);

        // --- Process Arabic ---
        let arabicAyahs: { number: number; text: string; numberInSurah: number }[];
        if (!arabicData || !arabicData.chapter || !Array.isArray(arabicData.chapter)) {
          throw new Error('Failed to fetch Arabic text');
        }
        arabicAyahs = arabicData.chapter.map((ayah: any) => {
          const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
          const rawText = typeof ayah.text === 'string' ? ayah.text : '';
          return { number: verseNum, text: rawText, numberInSurah: verseNum };
        });

        // --- Process translation ---
        let translationAyahs: { number: number; text: string; numberInSurah: number }[];
        if (translationData && translationData.chapter && Array.isArray(translationData.chapter)) {
          translationAyahs = translationData.chapter.map((ayah: any) => {
            const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : Number(ayah.verse);
            return { number: verseNum, text: ayah.text, numberInSurah: verseNum };
          });
        } else {
          console.error('Fawaz Ahmed API failed, using quranapi.pages.dev English fallback');
          translationAyahs = quranApiData?.english?.map((text: string, idx: number) => ({
            number: idx + 1, text, numberInSurah: idx + 1,
          })) || [];
        }

        // --- Process transliteration ---
        let transliterationAyahs: { number: number; text: string; numberInSurah: number }[] = [];
        if (!options?.skipTransliteration) {
          const ayahs = translitJson?.data?.ayahs;
          if (Array.isArray(ayahs)) {
            transliterationAyahs = ayahs.map((a: any) => ({
              number: a.numberInSurah, text: a.text, numberInSurah: a.numberInSurah,
            }));
          }

          // Fallback chain if primary transliteration failed
          if (transliterationAyahs.length === 0) {
            const translitData = await fetchFromFawaz('ara-quran-la', surahNumber);
            if (translitData && translitData.chapter && Array.isArray(translitData.chapter)) {
              transliterationAyahs = translitData.chapter.map((ayah: any) => {
                const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : Number(ayah.verse);
                return { number: verseNum, text: ayah.text, numberInSurah: verseNum };
              });
            } else if (quranApiData?.englishTransliteration) {
              transliterationAyahs = quranApiData.englishTransliteration.map((text: string, idx: number) => ({
                number: idx + 1, text, numberInSurah: idx + 1,
              }));
            }
          }
          transliterationAyahs = correctTransliterationList(surahNumber, transliterationAyahs);
        }

        const result: CachedSurahData = {
          arabic: arabicAyahs,
          translation: translationAyahs,
          transliteration: transliterationAyahs,
        };

        // Only cache when we actually got a translation back. Caching a result
        // with an empty translation poisons the cache: subsequent reads (even
        // when back online) hit the cached empty array and never refetch.
        if (translationAyahs.length > 0) {
          setCachedTranslation(surahNumber, cacheKey, useTajweed, result);

          // Also cache under the base language key so offline lookups always find it
          if (cacheKey !== languageCode) {
            setCachedTranslation(surahNumber, languageCode, useTajweed, result);
          }
        }
        
        // Cache the plain (non-tajweed) variant too when viewing with tajweed,
        // so toggling tajweed off still loads instantly from cache.
        if (useTajweed && translationAyahs.length > 0) {
          const kfgqpcData = await getKfgqpcSurah(surahNumber);
          if (kfgqpcData && kfgqpcData.chapter) {
            const plainArabic = kfgqpcData.chapter.map((ayah: any) => ({
              number: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
              text: ayah.text,
              numberInSurah: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
            }));
            const plainResult: CachedSurahData = {
              arabic: plainArabic,
              translation: translationAyahs,
              transliteration: transliterationAyahs,
            };
            setCachedTranslation(surahNumber, cacheKey, false, plainResult);
            if (cacheKey !== languageCode) {
              setCachedTranslation(surahNumber, languageCode, false, plainResult);
            }
          }
        }
        
        return result;
      } catch (err) {
        // Check if we're offline and try to use cache
        if (!navigator.onLine) {
          setIsOffline(true);
          const offlineCached = getCachedTranslation(surahNumber, cacheKey, useTajweed);
          if (offlineCached) {
            console.log(`Offline: Using cached translation for Surah ${surahNumber}`);
            return offlineCached;
          }
          setError('You are offline and this surah is not cached. Please connect to the internet.');
        } else {
          setError(err instanceof Error ? err.message : 'An error occurred');
        }
        return null;
      }
    })();

    inflightSurahFetches.set(inflightKey, work);
    try {
      return await work;
    } finally {
      inflightSurahFetches.delete(inflightKey);
      setLoading(false);
    }
  }, []);

  const fetchSurahInfo = useCallback(async (surahNumber: number): Promise<Surah | null> => {
    try {
      // Use quranapi.pages.dev for surah info
      const response = await fetch(`${QURAN_API}/${surahNumber}.json`);
      const data = await response.json();
      
      if (!data) {
        throw new Error('Failed to fetch surah info');
      }

      // Map the quranapi response to our Surah type
      return {
        number: surahNumber,
        name: data.surahName || `Surah ${surahNumber}`,
        englishName: data.surahNameEnglish || `Surah ${surahNumber}`,
        englishNameTranslation: data.surahNameEnglishTranslation || '',
        revelationType: data.revelationType || 'Meccan',
        numberOfAyahs: data.totalAyah || (data.arabic1 ? data.arabic1.length : 0),
      };
    } catch (err) {
      console.error('Error fetching surah info:', err);
      return null;
    }
  }, []);

  /**
   * Fetch just the Bismillah translation for a given edition.
   * Uses an in-memory cache to avoid re-fetching Surah 1 each time.
   */
  const fetchBismillahTranslation = useCallback(async (
    languageCode: string,
    edition?: FawazEdition
  ): Promise<string | null> => {
    const cacheKey = edition?.id || languageCode;
    if (bismillahCache.has(cacheKey)) return bismillahCache.get(cacheKey)!;

    // Try to get from translation cache first (if Surah 1 was already loaded)
    const translationCacheKey = edition ? `${languageCode}_${edition.id}` : languageCode;
    const cached = getCachedTranslation(1, translationCacheKey, false);
    if (cached && cached.translation.length > 0) {
      const ayah1 = cached.translation.find(a => a.numberInSurah === 1);
      if (ayah1) {
        bismillahCache.set(cacheKey, ayah1.text);
        return ayah1.text;
      }
    }

    // Fetch only the translation for Surah 1 from Fawaz API (lightweight)
    try {
      const editionToUse = edition?.id || fawazEditionsByLanguage[languageCode] || 'eng-mustafakhattaba';
      const data = await fetchFromFawaz(editionToUse, 1);
      if (data?.chapter && Array.isArray(data.chapter)) {
        const ayah1 = data.chapter.find((a: any) => {
          const v = typeof a.verse === 'string' ? parseInt(a.verse, 10) : a.verse;
          return v === 1;
        });
        if (ayah1) {
          bismillahCache.set(cacheKey, ayah1.text);
          return ayah1.text;
        }
      }
    } catch (err) {
      console.log('Bismillah translation fetch failed:', err);
    }
    return null;
  }, []);

  return {
    loading,
    error,
    isOffline,
    fetchSurah,
    fetchSurahInfo,
    fetchBismillahTranslation,
  };
};
