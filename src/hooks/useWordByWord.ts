import { useState, useCallback } from 'react';
import { getWBWData } from '@/lib/wbwStorage';

export interface WordData {
  id: number;
  position: number;
  text: string; // Arabic text (using code_v2 for Uthmani script)
  translation: string;
  transliteration: string;
  audioUrl?: string;
  charType: 'word' | 'end' | 'pause';
}

export interface VerseWords {
  verseNumber: number;
  words: WordData[];
}

// Cache for word-by-word data
const wbwCache = new Map<string, VerseWords>();

const QURAN_COM_API = 'https://api.quran.com/api/v4';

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

    setLoading(true);
    setError(null);

    try {
      // Check IndexedDB offline cache first
      const offlineData = await getWBWData(surahNumber);
      if (offlineData) {
        const verse = offlineData.find((v: any) => Number(v.verseNumber) === verseNumber);
        if (verse && verse.words?.length) {
          const result: VerseWords = {
            verseNumber,
            words: verse.words.map((w: any) => ({
              id: w.id,
              position: w.position,
              text: w.text,
              translation: w.translation || '',
              transliteration: w.transliteration || '',
              charType: 'word' as const,
            })),
          };
          wbwCache.set(cacheKey, result);
          return result;
        }
      }
    } catch {}

    try {
      const verseKey = `${surahNumber}:${verseNumber}`;
      const response = await fetch(
        `${QURAN_COM_API}/verses/by_key/${verseKey}?language=en&words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch word data: ${response.status}`);
      }

      const data = await response.json();
      const verse = data.verse;

      if (!verse || !verse.words) {
        throw new Error('No word data found');
      }

      const words: WordData[] = verse.words
        .filter((w: any) => w.char_type_name === 'word') // Filter out end markers and pause marks for the main display
        .map((word: any) => ({
          id: word.id,
          position: word.position,
          text: word.text_uthmani || word.text_imlaei || word.text || '',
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

      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch word data';
      setError(message);
      console.error('Word-by-word fetch error:', err);
      return null;
    } finally {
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
