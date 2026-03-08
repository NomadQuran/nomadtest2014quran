import { useState, useCallback, useRef } from 'react';
import { Surah } from '@/types/quran';
import { FawazEdition } from '@/hooks/useEditions';
import { getCachedTranslation, setCachedTranslation, CachedSurahData } from '@/lib/translationCache';
import { parseTajweedToHtml } from '@/lib/tajweedParser';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';

const QURAN_API = 'https://quranapi.pages.dev/api';
const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';
// Use raw GitHub URL as primary (jsDelivr has 50MB package size limit issues)
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const FAWAZ_AHMED_API_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';

// Strip Unicode characters that KFGQPC font can't render (end-of-ayah markers, ornate symbols)
function stripEndOfAyahMarkers(text: string): string {
  return text
    .replace(/<span\s+class=end>.*?<\/span>/gi, '')  // tajweed end markers
    .replace(/[\u06DD\u0600-\u0605\u08E2]/g, '')     // Unicode end-of-ayah / number signs
    .replace(/\s{2,}/g, ' ')                          // collapse double spaces
    .trim();
}

// NOTE: Some large editions (notably tajweed) are stored as per-surah files
// e.g. /editions/ara-qurantajwee/1.json instead of a single ara-qurantajwee.json.
async function fetchSurahFileFromFawazDir(edition: string, surahNumber: number): Promise<any> {
  const urls = [
    `${FAWAZ_AHMED_API}/editions/${edition}/${surahNumber}.json`,
    `${FAWAZ_AHMED_API_FALLBACK}/editions/${edition}/${surahNumber}.json`,
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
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
      // Try next URL
      console.log('Per-surah Fawaz fetch failed:', err);
    }
  }

  return null;
}

type TajweedSurahData = { chapter: { verse: number; text: string }[] };

/**
 * Convert <tajweed class=RULE>text</tajweed> custom elements to <span class="RULE">text</span>
 * Quran.com v4 API uses custom <tajweed> elements; we convert them to standard spans.
 */
function convertTajweedTagsToSpans(html: string): string {
  let result = html
    .replace(/<tajweed\s+class\s*=\s*"?([^"\s>]+)"?\s*>/gi, '<span class="$1">')
    .replace(/<\/tajweed>/gi, '</span>');
  // Add tafkhim (heavy/emphatic) spans for letters not already inside a tajweed span.
  // Always-tafkhim letters: ص ض ط ظ خ غ ق and ر (Ra, heavy in most Quranic contexts).
  // We wrap bare tafkhim letters (with their diacritics) that are NOT already inside a <span>.
  result = addTafkhimSpans(result);
  return result;
}

/**
 * Post-process tajweed HTML to wrap tafkhim (heavy) letters that aren't already
 * inside a tajweed span. Tafkhim letters: خ ص ض غ ط ق ظ ر
 * Each letter may be followed by diacritical marks (U+064B-U+065F, U+0670, U+06D6-U+06ED).
 */
function addTafkhimSpans(html: string): string {
  // Always-heavy letters (NOT including Ra which is context-dependent)
  const alwaysHeavyLetters = '\u062E\u0635\u0636\u063A\u0637\u0642\u0638'; // خصضغطق ظ
  // Diacritical marks that may follow a letter
  const diacritics = '\u064B-\u0655\u0670\u06D6-\u06ED\u0657-\u065F';
  
  // Split HTML into segments: spans (tagged) and plain text (untagged)
  const parts = html.split(/(<span[^>]*>.*?<\/span>)/g);
  
  // Always-heavy letters regex
  const alwaysHeavyRegex = new RegExp(`([${alwaysHeavyLetters}][${diacritics}]*)`, 'g');
  
  // Ra with context-dependent tafkhim:
  // Heavy when followed by fatha(َ U+064E), damma(ُ U+064F), fathatan(ً U+064B), dammatan(ٌ U+064C),
  // or shadda(ّ U+0651) + fatha/damma/fathatan/dammatan, or superscript alef (ٰ U+0670)
  // Light when followed by kasra(ِ U+0650), kasratan(ٍ U+064D), or shadda + kasra/kasratan
  // Ra + shadda then vowel: check the vowel after shadda
  const raHeavyRegex = new RegExp(
    `(\u0631` +                                   // Ra
    `(?:` +
      `\u0651[\u064E\u064F\u064B\u064C\u0670]` + // shadda + heavy vowel
      `|[\u064E\u064F\u064B\u064C\u0670]` +       // direct heavy vowel (fatha/damma/tanween)
    `)` +
    `[${diacritics}]*)`,                           // any trailing diacritics
    'g'
  );
  
  for (let i = 0; i < parts.length; i++) {
    // Skip parts that are already span elements
    if (parts[i].startsWith('<span')) continue;
    // First wrap always-heavy letters
    parts[i] = parts[i].replace(alwaysHeavyRegex, '<span class="tafkhim">$1</span>');
    // Then wrap heavy Ra (context-dependent)
    parts[i] = parts[i].replace(raHeavyRegex, '<span class="tafkhim">$1</span>');
  }
  
  return parts.join('');
}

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

async function fetchTajweedFromQuranCom(surahNumber: number): Promise<TajweedSurahData | null> {
  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${surahNumber}`
    );
    if (!res.ok) return null;

    const data = await res.json();
    const verses = data?.verses;
    if (!Array.isArray(verses)) return null;

    const chapter = verses
      .map((v: any) => {
        const verseKey = typeof v.verse_key === 'string' ? v.verse_key : '';
        const verseNum = parseInt(verseKey.split(':')[1], 10);
        const rawText = stripEndOfAyahMarkers(typeof v.text_uthmani_tajweed === 'string' ? v.text_uthmani_tajweed : '');
        // Convert <tajweed> custom elements to <span> for browser rendering
        const htmlText = convertTajweedTagsToSpans(rawText);
        return { verse: verseNum, text: htmlText };
      })
      .filter((a: any) => Number.isFinite(a.verse) && a.verse > 0 && a.text.length > 0);

    if (chapter.length === 0) return null;
    return { chapter };
  } catch (err) {
    console.log('Quran.com tajweed fetch failed:', err);
    return null;
  }
}



// Map language codes to Fawaz Ahmed API edition codes
const fawazEditionsByLanguage: Record<string, string> = {
  en: 'eng-mustafakhlat', // The Clear Quran
  so: 'som-abduh',
  ur: 'urd-jalandhr',
  tr: 'tur-diyanetva',
  id: 'ind-indonesian',
  fr: 'fra-hamidulla',
};

// Cache for full edition data (to avoid re-fetching) — capped at 5 entries via LRU
const editionCache = new Map<string, { quran: any[]; timestamp: number }>();
const EDITION_CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const MAX_EDITION_CACHE = 5;

// Helper function to fetch full edition and extract surah
async function fetchFromFawaz(edition: string, surahNumber: number): Promise<any> {
  // Special-case: tajweed edition is too large as a single file and must be fetched per-surah
  if (edition === 'ara-qurantajwee') {
    return fetchSurahFileFromFawazDir(edition, surahNumber);
  }

  // Check in-memory cache first
  const cached = editionCache.get(edition);
  if (cached && Date.now() - cached.timestamp < EDITION_CACHE_TTL) {
    return extractSurahFromEdition(cached.quran, surahNumber, edition);
  }

  let fullEditionData = null;
  
  // Try primary URL (raw GitHub) - fetch full edition
  try {
    const res = await fetch(`${FAWAZ_AHMED_API}/editions/${edition}.json`);
    if (res.ok) {
      fullEditionData = await res.json();
    }
  } catch (err) {
    console.log('Primary Fawaz API failed, trying fallback:', err);
  }
  
  // Try fallback URL (jsDelivr) if primary failed
  if (!fullEditionData) {
    try {
      const res = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/${edition}.json`);
      if (res.ok) {
        fullEditionData = await res.json();
      }
    } catch (err) {
      console.log('Fallback Fawaz API also failed:', err);
    }
  }
  
  if (!fullEditionData || !fullEditionData.quran) {
    return null;
  }
  
  // LRU eviction: remove oldest if at capacity
  if (editionCache.size >= MAX_EDITION_CACHE) {
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, v] of editionCache) {
      if (v.timestamp < oldestTs) { oldestTs = v.timestamp; oldestKey = k; }
    }
    if (oldestKey) editionCache.delete(oldestKey);
  }
  // Cache the full edition data
  editionCache.set(edition, { quran: fullEditionData.quran, timestamp: Date.now() });
  
  return extractSurahFromEdition(fullEditionData.quran, surahNumber, edition);
}

// Pre-built surah index: edition key → Map<surahNumber, verses[]>
const surahIndexCache = new Map<string, Map<number, { verse: number; text: string }[]>>();

// Build an O(1) lookup index from a full edition's verse array
function buildSurahIndex(editionKey: string, quran: any[]): Map<number, { verse: number; text: string }[]> {
  const existing = surahIndexCache.get(editionKey);
  if (existing) return existing;

  const index = new Map<number, { verse: number; text: string }[]>();
  for (const verse of quran) {
    if (typeof verse !== 'object' || verse === null) continue;
    const ch = Number(verse.chapter);
    if (!Number.isFinite(ch)) continue;
    let arr = index.get(ch);
    if (!arr) { arr = []; index.set(ch, arr); }
    arr.push({ verse: verse.verse, text: verse.text });
  }

  // Cap index cache at 5 editions
  if (surahIndexCache.size >= 5) {
    const firstKey = surahIndexCache.keys().next().value;
    if (firstKey !== undefined) surahIndexCache.delete(firstKey);
  }
  surahIndexCache.set(editionKey, index);
  return index;
}

// Extract a specific surah from the full edition data using indexed lookup
function extractSurahFromEdition(quran: any[], surahNumber: number, editionKey?: string): any {
  if (editionKey) {
    const index = buildSurahIndex(editionKey, quran);
    const verses = index.get(surahNumber);
    if (verses && verses.length > 0) return { chapter: verses };
    return null;
  }

  // Fallback: linear scan (shouldn't happen with proper calls)
  const surahVerses = quran.filter((verse: any) =>
    typeof verse === 'object' && verse !== null && Number(verse.chapter) === surahNumber
  );
  if (surahVerses.length > 0) {
    return { chapter: surahVerses.map((v: any) => ({ verse: v.verse, text: v.text })) };
  }
  return null;
}

// Bismillah translation cache: editionKey → translation text
const bismillahCache = new Map<string, string>();

export const useQuranData = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const fetchSurah = useCallback(async (
    surahNumber: number, 
    useTajweed: boolean = false,
    languageCode: string = 'en',
    edition?: FawazEdition,
    options?: { skipTransliteration?: boolean }
  ): Promise<CachedSurahData | null> => {
    setLoading(true);
    setError(null);
    setIsOffline(false);
    
    // Use edition id for caching if available, otherwise use language code
    const cacheKey = edition ? `${languageCode}_${edition.id}` : languageCode;
    
    // Check cache first
    const cached = getCachedTranslation(surahNumber, cacheKey, useTajweed);
    if (cached) {
      console.log(`Using cached translation for Surah ${surahNumber} in ${cacheKey}`);
      setLoading(false);
      return cached;
    }
    
    try {
      // Fetch from quranapi.pages.dev (has Arabic text and transliteration)
      const quranApiRes = await fetch(`${QURAN_API}/${surahNumber}.json`);
      const quranApiData = await quranApiRes.json();

      // Fetch Arabic text — KFGQPC v18 dataset for plain, Quran.com for tajweed
      let arabicAyahs: { number: number; text: string; numberInSurah: number }[];
      if (useTajweed) {
        const tajweedData = await fetchTajweedFromQuranCom(surahNumber);
        if (!tajweedData || !tajweedData.chapter || !Array.isArray(tajweedData.chapter)) {
          throw new Error('Failed to fetch tajweed text from Quran.com');
        }
        arabicAyahs = tajweedData.chapter.map((ayah: any) => {
          const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
          const rawText = typeof ayah.text === 'string' ? ayah.text : '';
          const htmlText = rawText.includes('[') ? parseTajweedToHtml(rawText) : rawText;
          return { number: verseNum, text: htmlText, numberInSurah: verseNum };
        });
      } else {
        // Use KFGQPC v18 dataset — Unicode specifically designed for KFGQPC font
        const kfgqpcData = await getKfgqpcSurah(surahNumber);
        if (kfgqpcData && kfgqpcData.chapter && Array.isArray(kfgqpcData.chapter)) {
          arabicAyahs = kfgqpcData.chapter.map((ayah: any) => {
            const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
            return { number: verseNum, text: ayah.text, numberInSurah: verseNum };
          });
        } else {
          // Fallback to Quran.com plain Uthmani if KFGQPC fails
          const plainData = await fetchPlainUthmaniFromQuranCom(surahNumber);
          if (!plainData || !plainData.chapter || !Array.isArray(plainData.chapter)) {
            throw new Error('Failed to fetch plain Arabic text');
          }
          arabicAyahs = plainData.chapter.map((ayah: any) => {
            const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
            return { number: verseNum, text: ayah.text, numberInSurah: verseNum };
          });
        }
      }

      // Get translation from Fawaz Ahmed API
      let translationAyahs: { number: number; text: string; numberInSurah: number }[];
      
      // Determine which edition to use
      const editionToUse = edition?.id || fawazEditionsByLanguage[languageCode] || 'eng-mustafakhlat';
      
      const translationData = await fetchFromFawaz(editionToUse, surahNumber);
      
      if (translationData && translationData.chapter && Array.isArray(translationData.chapter)) {
        translationAyahs = translationData.chapter.map((ayah: any) => {
          const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : Number(ayah.verse);
          return {
            number: verseNum,
            text: ayah.text,
            numberInSurah: verseNum,
          };
        });
      } else {
        console.error('Fawaz Ahmed API failed, using quranapi.pages.dev English fallback');
        // Fallback to English from quranapi.pages.dev
        translationAyahs = quranApiData.english.map((text: string, idx: number) => ({
          number: idx + 1,
          text: text,
          numberInSurah: idx + 1,
        }));
      }

      // Get transliteration — skip if caller says so (e.g. transliteration toggle is off)
      let transliterationAyahs: { number: number; text: string; numberInSurah: number }[] = [];
      
      if (!options?.skipTransliteration) {
        try {
          const translitRes = await fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/en.transliteration`);
          if (translitRes.ok) {
            const translitJson = await translitRes.json();
            const ayahs = translitJson?.data?.ayahs;
            if (Array.isArray(ayahs)) {
              transliterationAyahs = ayahs.map((a: any) => ({
                number: a.numberInSurah,
                text: a.text,
                numberInSurah: a.numberInSurah,
              }));
            }
          }
        } catch (err) {
          console.log('alquran.cloud transliteration fetch failed:', err);
        }

        // Fallback chain: Fawaz ara-quran-la → quranapi.pages.dev
        if (transliterationAyahs.length === 0) {
          const translitData = await fetchFromFawaz('ara-quran-la', surahNumber);
          if (translitData && translitData.chapter && Array.isArray(translitData.chapter)) {
            transliterationAyahs = translitData.chapter.map((ayah: any) => {
              const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : Number(ayah.verse);
              return {
                number: verseNum,
                text: ayah.text,
                numberInSurah: verseNum,
              };
            });
          } else if (quranApiData.englishTransliteration) {
            transliterationAyahs = quranApiData.englishTransliteration.map((text: string, idx: number) => ({
              number: idx + 1,
              text: text,
              numberInSurah: idx + 1,
            }));
          }
        }
      }

      const result: CachedSurahData = {
        arabic: arabicAyahs,
        translation: translationAyahs,
        transliteration: transliterationAyahs,
      };

      // Cache the result for offline access
      setCachedTranslation(surahNumber, cacheKey, useTajweed, result);
      
      // Also cache under the base language key so offline lookups always find it
      if (cacheKey !== languageCode) {
        setCachedTranslation(surahNumber, languageCode, useTajweed, result);
      }
      
      // Cache the plain (non-tajweed) variant too when viewing with tajweed,
      // so toggling tajweed off still loads instantly from cache.
      if (useTajweed) {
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
          setLoading(false);
          return offlineCached;
        }
        setError('You are offline and this surah is not cached. Please connect to the internet.');
      } else {
        setError(err instanceof Error ? err.message : 'An error occurred');
      }
      return null;
    } finally {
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
      const editionToUse = edition?.id || fawazEditionsByLanguage[languageCode] || 'eng-mustafakhlat';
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
