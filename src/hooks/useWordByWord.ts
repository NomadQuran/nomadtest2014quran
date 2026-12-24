import { fetchWbwChapter } from '@/lib/quranDataHost';
import { useState, useCallback } from 'react';
import { getWBWData, setWBWData } from '@/lib/wbwStorage';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { surahMap } from '@/data/surahs';

export interface WordData {
  id: number;
  position: number;
  text: string; // Arabic text (using code_v2 for Uthmani script)
  translation: string;
  transliteration: string;
  audioUrl?: string | undefined;
  charType: 'word' | 'end' | 'pause';
}

export interface VerseWords {
  verseNumber: number;
  words: WordData[];
}

// Cache for word-by-word data
const wbwCache = new Map<string, VerseWords>();
// In-flight per-verse promises to dedup simultaneous fetches
const inflightVerseFetches = new Map<string, Promise<VerseWords | null>>();
// In-flight per-surah hydration promises (so multiple callers share one IDB read)
const inflightSurahHydrations = new Map<number, Promise<boolean>>();
// Cache for KFGQPC words per surah: surahNumber → Map<verseNumber, string[]>
const kfgqpcWordsCache = new Map<number, Map<number, string[]>>();
// Track surahs already fully persisted to IndexedDB this session
const persistedSurahs = new Set<number>();
// Debounce timers per surah for incremental persistence
const persistTimers = new Map<number, ReturnType<typeof setTimeout>>();

const QURAN_COM_API = 'https://api.quran.com/api/v4';

/**
 * Persist all in-memory verses for a surah to IndexedDB if (and only if)
 * every ayah of that surah has been fetched. Debounced per-surah so we
 * don't write on every single verse load.
 */
function schedulePersistSurah(surahNumber: number) {
  if (persistedSurahs.has(surahNumber)) return;
  const meta = surahMap.get(surahNumber);
  if (!meta) return;
  const total = meta.numberOfAyahs;

  const existing = persistTimers.get(surahNumber);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(async () => {
    persistTimers.delete(surahNumber);
    if (persistedSurahs.has(surahNumber)) return;

    // Collect all verses currently in memory for this surah
    const verses: { verseNumber: number; words: WordData[] }[] = [];
    for (let v = 1; v <= total; v++) {
      const entry = wbwCache.get(`${surahNumber}:${v}`);
      if (!entry) return; // Not complete yet — skip persistence
      verses.push({ verseNumber: v, words: entry.words });
    }

    try {
      // Already cached in IndexedDB? skip duplicate write
      const existing = await getWBWData(surahNumber);
      if (existing && existing.length >= total) {
        persistedSurahs.add(surahNumber);
        return;
      }
      await setWBWData(surahNumber, verses);
      persistedSurahs.add(surahNumber);
    } catch (err) {
      console.error('Failed to persist WBW data for surah', surahNumber, err);
    }
  }, 1500);

  persistTimers.set(surahNumber, timer);
}

/**
 * Get KFGQPC-encoded words for a specific verse.
 * Splits the KFGQPC ayah text by whitespace, stripping the trailing ayah number marker.
 */
async function getKfgqpcWords(surahNumber: number, verseNumber: number): Promise<string[] | null> {
  if (!kfgqpcWordsCache.has(surahNumber)) {
    const data = await getKfgqpcSurah(surahNumber);
    if (!data) return null;
    const map = new Map<number, string[]>();
    for (const entry of data.chapter) {
      const allTokens = entry.text.trim().split(/\s+/);
      // Last token is the ayah number marker (Arabic-Indic digits) — exclude it from words
      const markerRegex = /^[٠-٩]+$/;
      const words = markerRegex.test(allTokens[allTokens.length - 1]!)
        ? allTokens.slice(0, -1)
        : allTokens;
      map.set(entry.verse, words);
    }
    kfgqpcWordsCache.set(surahNumber, map);
  }
  return kfgqpcWordsCache.get(surahNumber)?.get(verseNumber) ?? null;
}

export const useWordByWord = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchVerseWords = useCallback(async (
    surahNumber: number,
    verseNumber: number
  ): Promise<VerseWords | null> => {
    const cacheKey = `${surahNumber}:${verseNumber}`;
    
    // Check cache first
    if (wbwCache.has(cacheKey)) {
      return wbwCache.get(cacheKey)!;
    }

    // In-flight dedup: if the same verse is already being fetched, share that promise.
    const inflight = inflightVerseFetches.get(cacheKey);
    if (inflight) return inflight;

    setLoading(true);
    setError(null);

    const work = (async (): Promise<VerseWords | null> => {
      try {
        // Check IndexedDB offline cache first
        const offlineData = await getWBWData(surahNumber);
        if (offlineData) {
          const verse = offlineData.find((v: any) => Number(v.verseNumber) === verseNumber);
          if (verse && verse.words?.length) {
            // Always overlay KFGQPC-encoded Arabic text — older cached entries
            // may have been persisted with quran.com `text_uthmani` (which uses
            // characters like U+06DF that the KFGQPC font doesn't render and
            // shows as a dotted-circle placeholder). The overlay keeps cached
            // translations & audio metadata intact.
            const kfgqpcWords = await getKfgqpcWords(surahNumber, verseNumber);
            const result: VerseWords = {
              verseNumber,
              words: verse.words.map((w: any, idx: number) => ({
                id: w.id,
                position: w.position,
                text: (kfgqpcWords && idx < kfgqpcWords.length)
                  ? kfgqpcWords[idx]
                  : w.text,
                translation: w.translation || '',
                transliteration: w.transliteration || '',
                charType: 'word' as const,
              })),
            };
            wbwCache.set(cacheKey, result);
            // Offline data already exists for this surah — mark as persisted
            persistedSurahs.add(surahNumber);
            return result;
          }
        }
      } catch {}

      try {
        const verseKey = `${surahNumber}:${verseNumber}`;
        let verse: any = null;
        try {
          const chapter = await fetchWbwChapter(surahNumber);
          verse = chapter.find((v: any) => v.verse_key === verseKey) || null;
        } catch {}
        if (!verse) {
          const response = await fetch(
            `${QURAN_COM_API}/verses/by_key/${verseKey}?language=en&words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text`
          );
          if (!response.ok) {
            throw new Error(`Failed to fetch word data: ${response.status}`);
          }
          verse = (await response.json()).verse;
        }


        if (!verse || !verse.words) {
          throw new Error('No word data found');
        }

        // Get KFGQPC words to overlay onto the API data
        const kfgqpcWords = await getKfgqpcWords(surahNumber, verseNumber);

        const filteredWords = verse.words
          .filter((w: any) => w.char_type_name === 'word');

        const words: WordData[] = filteredWords
          .map((word: any, idx: number) => ({
            id: word.id,
            position: word.position,
            // Use KFGQPC-encoded text if available for font compatibility
            text: (kfgqpcWords && idx < kfgqpcWords.length)
              ? kfgqpcWords[idx]
              : (word.text_uthmani || word.text_imlaei || word.text || ''),
            translation: word.translation?.text || '',
            transliteration: word.transliteration?.text || '',
            audioUrl: word.audio_url ? `https://audio.qurancdn.com/${word.audio_url}` : undefined,
            charType: word.char_type_name as 'word' | 'end' | 'pause',
          }));

        const result: VerseWords = {
          verseNumber,
          words,
        };

        // Cache the result
        wbwCache.set(cacheKey, result);
        // Schedule persistence to IndexedDB once all verses for this surah are loaded
        schedulePersistSurah(surahNumber);

        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch word data';
        setError(message);
        console.error('Word-by-word fetch error:', err);
        return null;
      }
    })();

    inflightVerseFetches.set(cacheKey, work);
    try {
      return await work;
    } finally {
      inflightVerseFetches.delete(cacheKey);
      setLoading(false);
    }
  }, []);

  const fetchSurahWords = useCallback(async (
    surahNumber: number,
    totalVerses: number
  ): Promise<Map<number, VerseWords>> => {
    setLoading(true);
    setError(null);

    const results = new Map<number, VerseWords>();

    // Short-circuit: if the surah is already fully cached in IDB, hydrate
    // the in-memory cache from a single IDB read instead of running 114
    // individual `fetchVerseWords` calls (each of which would re-open IDB).
    try {
      let hydration = inflightSurahHydrations.get(surahNumber);
      if (!hydration) {
        hydration = (async () => {
          const offlineData = await getWBWData(surahNumber);
          if (!offlineData || offlineData.length < totalVerses) return false;
          // Hydrate in-memory cache for every verse using KFGQPC overlay.
          for (const v of offlineData) {
            const verseNum = Number(v.verseNumber);
            if (!Number.isFinite(verseNum) || !v.words?.length) continue;
            const cacheKey = `${surahNumber}:${verseNum}`;
            if (wbwCache.has(cacheKey)) continue;
            const kfgqpcWords = await getKfgqpcWords(surahNumber, verseNum);
            wbwCache.set(cacheKey, {
              verseNumber: verseNum,
              words: v.words.map((w: any, idx: number) => ({
                id: w.id,
                position: w.position,
                text: (kfgqpcWords && idx < kfgqpcWords.length) ? kfgqpcWords[idx] : w.text,
                translation: w.translation || '',
                transliteration: w.transliteration || '',
                charType: 'word' as const,
              })),
            });
          }
          persistedSurahs.add(surahNumber);
          return true;
        })();
        inflightSurahHydrations.set(surahNumber, hydration);
      }
      const hydrated = await hydration;
      inflightSurahHydrations.delete(surahNumber);
      if (hydrated) {
        for (let v = 1; v <= totalVerses; v++) {
          const entry = wbwCache.get(`${surahNumber}:${v}`);
          if (entry) results.set(v, entry);
        }
        setLoading(false);
        return results;
      }
    } catch {
      inflightSurahHydrations.delete(surahNumber);
    }

    try {
      // Fetch in batches to avoid rate limiting
      const batchSize = 10;
      for (let i = 1; i <= totalVerses; i += batchSize) {
        const batch = [];
        for (let j = i; j < Math.min(i + batchSize, totalVerses + 1); j++) {
          batch.push(fetchVerseWords(surahNumber, j));
        }
        
        const batchResults = await Promise.all(batch);
        batchResults.forEach((result, index) => {
          if (result) {
            results.set(i + index, result);
          }
        });

        // Small delay between batches to be nice to the API
        if (i + batchSize <= totalVerses) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch surah words';
      setError(message);
      console.error('Surah word-by-word fetch error:', err);
    } finally {
      setLoading(false);
    }

    return results;
  }, [fetchVerseWords]);

  const clearCache = useCallback(() => {
    wbwCache.clear();
  }, []);

  return {
    loading,
    error,
    fetchVerseWords,
    fetchSurahWords,
    clearCache,
  };
};
