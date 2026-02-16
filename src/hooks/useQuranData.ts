import { useState, useCallback, useRef } from 'react';
import { Surah } from '@/types/quran';
import { FawazEdition } from '@/hooks/useEditions';
import { getCachedTranslation, setCachedTranslation, CachedSurahData } from '@/lib/translationCache';
import { parseTajweedToHtml } from '@/lib/tajweedParser';

/**
 * Strip problematic Arabic Unicode characters that iOS CoreText/WebKit
 * renders as extra unwanted marks. Preserves essential tashkeel (U+064B-U+0652)
 * but removes Quranic annotation marks that system fonts misrender.
 */
function sanitizeArabicForDisplay(text: string): string {
  // 1. Replace Alef Wasla (U+0671 ٱ) with regular Alef (U+0627 ا)
  //    iOS CoreText renders the wasla hamza mark visibly on top; Android ignores it.
  let result = text.replace(/\u0671/g, '\u0627');

  // 2. Remove tatweel / kashida (U+0640) used as a carrier for diacritics
  result = result.replace(/\u0640/g, '');

  // 3. Remove various Quranic annotation marks that iOS misrenders:
  //    U+0615-U+061A  Small high/low ligature marks
  //    U+06D6-U+06ED  Small Quranic annotation marks, end-of-ayah, rub el hizb, etc.
  //    U+0670         Superscript alef
  //    U+08D4-U+08E1  Extended Arabic marks
  //    U+08E3-U+08FF  More extended marks
  //    U+FBB2-U+FBC2  Arabic ornamental symbols
  result = result.replace(/[\u0615-\u061A\u06D6-\u06ED\u0670\u08D4-\u08E1\u08E3-\u08FF\uFBB2-\uFBC2]/g, '');

  return result;
}

const QURAN_API = 'https://quranapi.pages.dev/api';
const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';
const QURAN_COM_API = 'https://api.quran.com/api/v4';
// Use raw GitHub URL as primary (jsDelivr has 50MB package size limit issues)
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const FAWAZ_AHMED_API_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';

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

async function fetchTajweedSurahFromAlquranCloud(surahNumber: number): Promise<TajweedSurahData | null> {
  try {
    // This API returns per-surah tajweed markup and avoids downloading massive full-edition files.
    const res = await fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/quran-tajweed`);
    if (!res.ok) return null;

    const data = await res.json();
    const ayahs = data?.data?.ayahs;
    if (!Array.isArray(ayahs)) return null;

    const chapter = ayahs
      .map((a: any) => {
        const verse = Number(a?.numberInSurah ?? a?.number);
        const text = typeof a?.text === 'string' ? a.text : '';
        return { verse, text };
      })
      .filter((a: any) => Number.isFinite(a.verse) && a.verse > 0 && typeof a.text === 'string' && a.text.length > 0);

    if (chapter.length === 0) return null;
    return { chapter };
  } catch (err) {
    console.log('alquran.cloud tajweed fetch failed:', err);
    return null;
  }
}

/**
 * Fetch Arabic text from Quran.com API v4 using IndoPak script.
 * IndoPak script writes الله without the shadda+fathah combo that triggers
 * iOS CoreText's decorative Allah ligature. It uses a slightly different
 * diacritical style (e.g. ۡ for sukun) but is a fully valid Quran script.
 */
async function fetchArabicFromQuranCom(surahNumber: number): Promise<{ number: number; text: string; numberInSurah: number }[] | null> {
  try {
    const res = await fetch(`${QURAN_COM_API}/quran/verses/indopak?chapter_number=${surahNumber}`);
    if (!res.ok) return null;
    const data = await res.json();
    const verses = data?.verses;
    if (!Array.isArray(verses)) return null;
    return verses.map((v: any, idx: number) => ({
      number: idx + 1,
      text: v.text_indopak,
      numberInSurah: idx + 1,
    }));
  } catch (err) {
    console.log('Quran.com API Arabic fetch failed:', err);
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

// Cache for full edition data (to avoid re-fetching)
const editionCache = new Map<string, { quran: any[]; timestamp: number }>();
const EDITION_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

// Helper function to fetch full edition and extract surah
async function fetchFromFawaz(edition: string, surahNumber: number): Promise<any> {
  // Special-case: tajweed edition is too large as a single file and must be fetched per-surah
  if (edition === 'ara-qurantajwee') {
    return fetchSurahFileFromFawazDir(edition, surahNumber);
  }

  // Check in-memory cache first
  const cached = editionCache.get(edition);
  if (cached && Date.now() - cached.timestamp < EDITION_CACHE_TTL) {
    return extractSurahFromEdition(cached.quran, surahNumber);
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
  
  // Cache the full edition data
  editionCache.set(edition, { quran: fullEditionData.quran, timestamp: Date.now() });
  
  return extractSurahFromEdition(fullEditionData.quran, surahNumber);
}

// Extract a specific surah from the full edition data
function extractSurahFromEdition(quran: any[], surahNumber: number): any {
  // The quran array contains all verses with chapter/verse info
  const surahVerses = quran.filter((verse: any) => {
    // Verse key format could be "chapter:verse" or the verse has chapter property
    if (typeof verse === 'object' && verse !== null) {
      // Use loose equality (==) to handle both string and number chapter values
      return Number(verse.chapter) === surahNumber;
    }
    return false;
  });
  
  if (surahVerses.length > 0) {
    return {
      chapter: surahVerses.map((v: any) => ({
        verse: v.verse,
        text: v.text,
      })),
    };
  }
  
  // Alternative format: indexed array where index 0 = verse 1
  // Try to determine surah boundaries
  return null;
}

export const useQuranData = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const fetchSurah = useCallback(async (
    surahNumber: number, 
    useTajweed: boolean = false,
    languageCode: string = 'en',
    edition?: FawazEdition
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

      // Fetch Arabic text - use tajweed markup if needed
      let arabicAyahs: { number: number; text: string; numberInSurah: number }[];
      if (useTajweed) {
        // Fetch tajweed text from alquran.cloud (per-surah) to avoid huge edition downloads.
        const tajweedData = await fetchTajweedSurahFromAlquranCloud(surahNumber);
        
        if (tajweedData && tajweedData.chapter && Array.isArray(tajweedData.chapter)) {
          arabicAyahs = tajweedData.chapter.map((ayah: any) => {
            const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
            const rawText = typeof ayah.text === 'string' ? ayah.text : '';
            // Some sources provide bracket-notation, others already provide <span> markup.
            const htmlText = rawText.includes('[') ? parseTajweedToHtml(rawText) : rawText;
            return {
              number: verseNum,
              text: htmlText,
              numberInSurah: verseNum,
            };
          });
        } else {
          // Fallback to plain Arabic from quranapi (sanitized for iOS)
          console.log('Tajweed not available, using plain Arabic');
          arabicAyahs = quranApiData.arabic1.map((text: string, idx: number) => ({
            number: idx + 1,
            text: sanitizeArabicForDisplay(text),
            numberInSurah: idx + 1,
          }));
        }
      } else {
        // Primary: Use Imlaei script from Quran.com (modern Arabic, renders consistently on iOS)
        const quranComArabic = await fetchArabicFromQuranCom(surahNumber);
        if (quranComArabic && quranComArabic.length > 0) {
          console.log('[QuranData] Using Quran.com Imlaei text for surah', surahNumber);
          arabicAyahs = quranComArabic.map(a => ({
            ...a,
            text: sanitizeArabicForDisplay(a.text),
          }));
        } else {
          // Fallback: sanitized Uthmani from quranapi
          console.log('[QuranData] Fallback to sanitized arabic1 for surah', surahNumber);
          arabicAyahs = quranApiData.arabic1.map((text: string, idx: number) => ({
            number: idx + 1,
            text: sanitizeArabicForDisplay(text),
            numberInSurah: idx + 1,
          }));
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

      // Get transliteration from alquran.cloud (en.transliteration edition)
      // This edition handles tajweed rules properly (silent letters, assimilation, etc.)
      let transliterationAyahs: { number: number; text: string; numberInSurah: number }[] = [];
      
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
      if (useTajweed && quranApiData?.arabic1) {
        const plainArabic = quranApiData.arabic1.map((text: string, idx: number) => ({
          number: idx + 1,
          text,
          numberInSurah: idx + 1,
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

  return {
    loading,
    error,
    isOffline,
    fetchSurah,
    fetchSurahInfo,
  };
};
