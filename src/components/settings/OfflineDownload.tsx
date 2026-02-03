import React, { useState, useEffect, useCallback } from 'react';
import { Download, Wifi, WifiOff, Trash2, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useQuran } from '@/context/QuranContext';
import { getCacheStats, clearAllCache, setCachedTranslation, getCachedTranslation } from '@/lib/translationCache';
import { toast } from 'sonner';

const TOTAL_SURAHS = 114;
const QURAN_API = 'https://quranapi.pages.dev/api';
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const FAWAZ_AHMED_API_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';

const OfflineDownload: React.FC = () => {
  const { selectedEdition, useTajweed } = useQuran();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [currentSurah, setCurrentSurah] = useState(0);
  const [cacheStats, setCacheStats] = useState({ count: 0, languages: [] as string[] });
  const [cachedSurahCount, setCachedSurahCount] = useState(0);

  // Get cache key based on edition
  const getCacheKey = useCallback(() => {
    return selectedEdition ? `${selectedEdition.languageCode}_${selectedEdition.id}` : 'en_eng-mustafakhlat';
  }, [selectedEdition]);

  const updateCacheStats = useCallback(() => {
    const stats = getCacheStats();
    setCacheStats(stats);
    
    // Count cached surahs for current language/edition
    const cacheKey = getCacheKey();
    let count = 0;
    for (let i = 1; i <= TOTAL_SURAHS; i++) {
      if (getCachedTranslation(i, cacheKey, useTajweed)) {
        count++;
      }
    }
    setCachedSurahCount(count);
  }, [getCacheKey, useTajweed]);

  useEffect(() => {
    updateCacheStats();
  }, [updateCacheStats]);

  const downloadSurah = async (surahNumber: number): Promise<boolean> => {
    const cacheKey = getCacheKey();
    
    try {
      // Check if already cached
      if (getCachedTranslation(surahNumber, cacheKey, useTajweed)) {
        return true;
      }

      // Fetch Arabic from quranapi.pages.dev
      const quranApiRes = await fetch(`${QURAN_API}/${surahNumber}.json`);
      const quranApiData = await quranApiRes.json();

      const arabicAyahs = quranApiData.arabic1.map((text: string, idx: number) => ({
        number: idx + 1,
        text: text,
        numberInSurah: idx + 1,
      }));

      // Get translation from Fawaz Ahmed API
      let translationAyahs: { number: number; text: string; numberInSurah: number }[];
      
      const editionId = selectedEdition?.id || 'eng-mustafakhlat';
      
      // Try primary URL first, then fallback
      let fawazData = null;
      
      try {
        const fawazRes = await fetch(`${FAWAZ_AHMED_API}/editions/${editionId}/${surahNumber}.json`);
        if (fawazRes.ok) {
          fawazData = await fawazRes.json();
        }
      } catch (err) {
        console.log('Primary Fawaz API failed, trying fallback');
      }
      
      if (!fawazData) {
        try {
          const fallbackRes = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/${editionId}/${surahNumber}.json`);
          if (fallbackRes.ok) {
            fawazData = await fallbackRes.json();
          }
        } catch (err) {
          console.log('Fallback Fawaz API also failed');
        }
      }
      
      if (fawazData && fawazData.chapter && Array.isArray(fawazData.chapter)) {
        translationAyahs = fawazData.chapter.map((ayah: any) => {
          const verseNum = typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse;
          return {
            number: verseNum,
            text: ayah.text,
            numberInSurah: verseNum,
          };
        });
      } else {
        // Fallback to English from quranapi
        translationAyahs = quranApiData.english.map((text: string, idx: number) => ({
          number: idx + 1,
          text: text,
          numberInSurah: idx + 1,
        }));
      }

      // Get transliteration from Fawaz Ahmed API (ara-quran-la edition)
      let transliterationAyahs: { number: number; text: string; numberInSurah: number }[] = [];
      
      try {
        const translitRes = await fetch(`${FAWAZ_AHMED_API}/editions/ara-quran-la/${surahNumber}.json`);
        if (translitRes.ok) {
          const translitData = await translitRes.json();
          if (translitData && Array.isArray(translitData.chapter)) {
            transliterationAyahs = translitData.chapter.map((ayah: any) => ({
              number: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
              text: ayah.text,
              numberInSurah: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
            }));
          }
        }
      } catch (err) {
        console.log('Transliteration fetch failed, trying fallback');
        try {
          const fallbackRes = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/ara-quran-la/${surahNumber}.json`);
          if (fallbackRes.ok) {
            const translitData = await fallbackRes.json();
            if (translitData && Array.isArray(translitData.chapter)) {
              transliterationAyahs = translitData.chapter.map((ayah: any) => ({
                number: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
                text: ayah.text,
                numberInSurah: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
              }));
            }
          }
        } catch (fallbackErr) {
          console.log('Transliteration fallback also failed');
        }
      }
      
      // Ultimate fallback to quranapi if we still have no transliteration
      if (transliterationAyahs.length === 0 && quranApiData.englishTransliteration) {
        transliterationAyahs = quranApiData.englishTransliteration.map((text: string, idx: number) => ({
          number: idx + 1,
          text: text,
          numberInSurah: idx + 1,
        }));
      }

      // Cache the result
      setCachedTranslation(surahNumber, cacheKey, useTajweed, {
        arabic: arabicAyahs,
        translation: translationAyahs,
        transliteration: transliterationAyahs,
      });

      return true;
    } catch (error) {
      console.error(`Failed to download Surah ${surahNumber}:`, error);
      return false;
    }
  };

  const handleDownloadAll = async () => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download surahs');
      return;
    }

    setIsDownloading(true);
    setDownloadProgress(0);
    setCurrentSurah(1);

    let successCount = 0;
    let failCount = 0;

    for (let i = 1; i <= TOTAL_SURAHS; i++) {
      setCurrentSurah(i);
      const success = await downloadSurah(i);
      
      if (success) {
        successCount++;
      } else {
        failCount++;
      }
      
      setDownloadProgress(Math.round((i / TOTAL_SURAHS) * 100));
      
      // Small delay to prevent rate limiting
      if (i % 10 === 0) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    setIsDownloading(false);
    updateCacheStats();

    const editionName = selectedEdition?.language || 'English';
    if (failCount === 0) {
      toast.success(`All ${TOTAL_SURAHS} surahs downloaded for ${editionName}!`);
    } else {
      toast.warning(`Downloaded ${successCount} surahs. ${failCount} failed.`);
    }
  };

  const handleClearCache = () => {
    if (confirm('Are you sure you want to clear all cached translations?')) {
      clearAllCache();
      updateCacheStats();
      toast.success('Cache cleared successfully');
    }
  };

  const isComplete = cachedSurahCount === TOTAL_SURAHS;
  const languageName = selectedEdition?.language || 'English';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
          {navigator.onLine ? (
            <Wifi className="w-5 h-5 text-primary" />
          ) : (
            <WifiOff className="w-5 h-5 text-muted-foreground" />
          )}
        </div>
        <div>
          <p className="font-medium">Offline Access</p>
          <p className="text-sm text-muted-foreground">
            Download surahs for offline reading
          </p>
        </div>
      </div>

      {/* Current Language Status */}
      <div className="bg-muted/50 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">{languageName}</span>
          <span className="text-sm text-muted-foreground">
            {cachedSurahCount}/{TOTAL_SURAHS} surahs
          </span>
        </div>
        <Progress value={(cachedSurahCount / TOTAL_SURAHS) * 100} className="h-2" />
        {isComplete && (
          <div className="flex items-center gap-1 mt-2 text-xs text-primary">
            <CheckCircle2 className="w-3 h-3" />
            Complete - Available offline
          </div>
        )}
      </div>

      {/* Download Progress */}
      {isDownloading && (
        <div className="bg-primary/5 rounded-xl p-4 border border-primary/20">
          <div className="flex items-center gap-2 mb-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm font-medium">
              Downloading Surah {currentSurah} of {TOTAL_SURAHS}
            </span>
          </div>
          <Progress value={downloadProgress} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            Please keep this page open until download completes
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={handleDownloadAll}
          disabled={isDownloading || !navigator.onLine}
        >
          {isDownloading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Downloading...
            </>
          ) : isComplete ? (
            <>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Re-download All
            </>
          ) : (
            <>
              <Download className="w-4 h-4 mr-2" />
              Download All
            </>
          )}
        </Button>
        
        {cacheStats.count > 0 && (
          <Button
            variant="outline"
            size="icon"
            onClick={handleClearCache}
            disabled={isDownloading}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Cache Info */}
      {cacheStats.count > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          {cacheStats.count} surahs cached across {cacheStats.languages.length} language(s)
        </p>
      )}
    </div>
  );
};

export default OfflineDownload;
