import { fetchTranslation, fetchWbwChapter } from '@/lib/quranDataHost';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Download, Wifi, WifiOff, Trash2, CheckCircle2, Loader2, BookOpen, Type, Palette, Globe, ChevronDown, ChevronUp, ArrowDownToLine, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useQuran } from '@/context/QuranContext';
import { getCacheStats, clearAllCache, setCachedTranslation, getCachedTranslation, getCachedSurahNumbers, CachedSurahData } from '@/lib/translationCache';
import { getWBWData, setWBWData, clearAllWBWData, getWBWCachedCount } from '@/lib/wbwStorage';
import { downloadAllTajweedData, getTajweedCachedCount, isTajweedCached, clearAllTajweedData } from '@/lib/tajweedOverlay';
import { getKfgqpcSurah, preloadKfgqpcData } from '@/lib/kfgqpcData';
import OfflineAudioSection from './OfflineAudioSection';
import { toast } from 'sonner';

const TOTAL_SURAHS = 114;
const QURAN_API = 'https://quranapi.pages.dev/api';
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const FAWAZ_AHMED_API_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';


// Track which surahs have been downloaded for offline use
const OFFLINE_MANIFEST_KEY = 'offline_download_manifest';

interface OfflineManifest {
  arabic: number[];
  tajweed: number[];
  translation: Record<string, number[]>; // keyed by edition id
  transliteration: number[];
  wordByWord: number[];
}

const loadManifest = (): OfflineManifest => {
  try {
    const saved = localStorage.getItem(OFFLINE_MANIFEST_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return { arabic: [], tajweed: [], translation: {}, transliteration: [], wordByWord: [] };
};

const saveManifest = (manifest: OfflineManifest) => {
  localStorage.setItem(OFFLINE_MANIFEST_KEY, JSON.stringify(manifest));
};

type DownloadType = 'arabic' | 'tajweed' | 'wordByWord' | 'translation' | 'transliteration';

interface DownloadOption {
  id: DownloadType;
  label: string;
  description: string;
  icon: React.ReactNode;
  selected: boolean;
}

const OfflineDownload: React.FC = () => {
  const { selectedEdition, useTajweed } = useQuran();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [currentSurah, setCurrentSurah] = useState(0);
  const [currentType, setCurrentType] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{ used: number; quota: number; persisted: boolean } | null>(null);

  const refreshStorage = useCallback(async () => {
    try {
      if (!navigator.storage?.estimate) return;
      const est = await navigator.storage.estimate();
      const persisted = (await navigator.storage.persisted?.()) ?? false;
      setStorageInfo({ used: est.usage ?? 0, quota: est.quota ?? 0, persisted });
    } catch {}
  }, []);

  useEffect(() => { refreshStorage(); }, [refreshStorage, isDownloading]);

  const requestPersist = useCallback(async () => {
    try { await navigator.storage?.persist?.(); } catch {}
    refreshStorage();
  }, [refreshStorage]);
  const [manifest, setManifest] = useState<OfflineManifest>(loadManifest);
  const [tajweedCount, setTajweedCount] = useState(0);
  const [wbwCount, setWbwCount] = useState(0);
  // Live counts derived from the actual caches (not just the manifest).
  // This makes auto-cached surahs (from browsing) show up in the per-type counts.
  const [liveCounts, setLiveCounts] = useState<{ arabic: number; translation: number; transliteration: number; autoTotal: number }>({
    arabic: 0,
    translation: 0,
    transliteration: 0,
    autoTotal: 0,
  });

  const refreshAllCounts = useCallback(async () => {
    const [tCount, wCount] = await Promise.all([
      getTajweedCachedCount(),
      getWBWCachedCount(),
    ]);
    setTajweedCount(tCount);
    setWbwCount(wCount);

    const editionId = selectedEdition?.id;
    const langCode = selectedEdition?.languageCode || 'en';
    // Translation cache key format used by useQuranData / OfflineDownload: `${langCode}_${editionId}`
    const transKey = editionId ? `${langCode}_${editionId}` : langCode;

    const arabicSet = getCachedSurahNumbers('arabic');
    const translationSet = getCachedSurahNumbers('translation', transKey);
    const transliterationSet = getCachedSurahNumbers('transliteration');

    // "Auto-cached" total = unique surahs that have ANY cached content (arabic/translation/transliteration/tajweed/wbw)
    const allSurahs = new Set<number>([...arabicSet, ...translationSet, ...transliterationSet]);
    setLiveCounts({
      arabic: arabicSet.size,
      translation: translationSet.size,
      transliteration: transliterationSet.size,
      autoTotal: allSurahs.size,
    });
  }, [selectedEdition?.id, selectedEdition?.languageCode]);

  useEffect(() => {
    refreshAllCounts();
    // Refresh when the page regains focus (user returns from reading a surah)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshAllCounts();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refreshAllCounts);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refreshAllCounts);
    };
  }, [refreshAllCounts]);

  const getCachedCount = useCallback((type: DownloadType): number => {
    switch (type) {
      case 'arabic':
        return liveCounts.arabic;
      case 'tajweed':
        return tajweedCount;
      case 'translation':
        return liveCounts.translation;
      case 'transliteration':
        return liveCounts.transliteration;
      case 'wordByWord':
        return wbwCount;
      default:
        return 0;
    }
  }, [liveCounts, tajweedCount, wbwCount]);

  const [downloadOptions, setDownloadOptions] = useState<DownloadOption[]>([
    { id: 'arabic', label: 'Quran (Arabic)', description: 'Plain Arabic text', icon: <BookOpen className="w-4 h-4" />, selected: true },
    { id: 'tajweed', label: 'Tajweed Script', description: 'Color-coded Arabic', icon: <BookOpen className="w-4 h-4" />, selected: false },
    { id: 'wordByWord', label: 'Word by Word', description: 'Individual word data', icon: <Type className="w-4 h-4" />, selected: false },
    { id: 'translation', label: 'Translation', description: selectedEdition?.language || 'English', icon: <Globe className="w-4 h-4" />, selected: true },
    { id: 'transliteration', label: 'Roman Script', description: 'Transliteration', icon: <Type className="w-4 h-4" />, selected: false },
  ]);

  useEffect(() => {
    setDownloadOptions(prev => prev.map(opt => 
      opt.id === 'translation' 
        ? { ...opt, description: selectedEdition?.language || 'English' }
        : opt
    ));
  }, [selectedEdition?.language]);

  const toggleOption = (id: DownloadType) => {
    setDownloadOptions(prev => prev.map(opt => 
      opt.id === id ? { ...opt, selected: !opt.selected } : opt
    ));
  };

  // Helper to build the cache key that translationCache uses
  const buildCacheKey = (isTajweed: boolean): string => {
    const langCode = selectedEdition?.languageCode || 'en';
    return selectedEdition ? `${langCode}_${selectedEdition.id}` : langCode;
  };

  // Download a full surah and store it in the translation cache format
  const downloadSurahToCache = async (
    surahNumber: number,
    types: DownloadType[]
  ): Promise<boolean> => {
    const editionId = selectedEdition?.id || 'eng-mustafakhattaba';
    const cacheKey = buildCacheKey(false);
    const tajweedCacheKey = buildCacheKey(true);

    const needsArabic = types.includes('arabic');
    const needsTajweed = types.includes('tajweed');
    const needsTranslation = types.includes('translation');
    const needsTransliteration = types.includes('transliteration');

    try {
      // --- Arabic (plain) — use KFGQPC v18 to match what the reader uses online ---
      let arabicAyahs: CachedSurahData['arabic'] = [];
      if (needsArabic || needsTranslation || needsTransliteration) {
        // Check if already in translationCache
        const existingPlain = getCachedTranslation(surahNumber, cacheKey, false);
        if (existingPlain?.arabic?.length) {
          arabicAyahs = existingPlain.arabic;
        } else {
          const kfgqpc = await getKfgqpcSurah(surahNumber);
          if (kfgqpc?.chapter?.length) {
            arabicAyahs = kfgqpc.chapter.map((a) => ({
              number: a.verse,
              text: a.text,
              numberInSurah: a.verse,
            }));
          } else {
            // Fallback: quranapi.pages.dev
            const res = await fetch(`${QURAN_API}/${surahNumber}.json`);
            const data = await res.json();
            arabicAyahs = (data.arabic1 || []).map((text: string, idx: number) => ({
              number: idx + 1,
              text,
              numberInSurah: idx + 1,
            }));
          }
        }
      }

      // Tajweed is handled separately via QCF V4 downloadAllTajweedData, not here

      // --- Translation ---
      let translationAyahs: CachedSurahData['translation'] = [];
      if (needsTranslation) {
        const existing = getCachedTranslation(surahNumber, cacheKey, false);
        if (existing?.translation?.length) {
          translationAyahs = existing.translation;
        } else {
          let data = null;
          try {
            const res = await fetchTranslation(editionId, surahNumber).catch(() => new Response(null, { status: 404 }));
            if (res.ok) data = await res.json();
          } catch {
            try {
              const res = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/${editionId}/${surahNumber}.json`);
              if (res.ok) data = await res.json();
            } catch {}
          }
          if (data?.chapter) {
            translationAyahs = data.chapter.map((a: any) => ({
              number: typeof a.verse === 'string' ? parseInt(a.verse, 10) : a.verse,
              text: a.text,
              numberInSurah: typeof a.verse === 'string' ? parseInt(a.verse, 10) : a.verse,
            }));
          }
        }
      }

      // --- Transliteration ---
      let transliterationAyahs: CachedSurahData['transliteration'] = [];
      if (needsTransliteration) {
        const existing = getCachedTranslation(surahNumber, cacheKey, false);
        if (existing?.transliteration?.length) {
          transliterationAyahs = existing.transliteration;
        } else {
          try {
            const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/en.transliteration`);
            if (res.ok) {
              const data = await res.json();
              const ayahs = data?.data?.ayahs;
              if (Array.isArray(ayahs)) {
                transliterationAyahs = ayahs.map((a: any) => ({
                  number: a.numberInSurah,
                  text: a.text,
                  numberInSurah: a.numberInSurah,
                }));
              }
            }
          } catch {}
        }
      }

      // Store in the translation cache so useQuranData picks it up automatically
      if (needsArabic || needsTranslation || needsTransliteration) {
        // Merge with any existing data
        const existingPlain = getCachedTranslation(surahNumber, cacheKey, false);
        const mergedPlain: CachedSurahData = {
          arabic: arabicAyahs.length ? arabicAyahs : (existingPlain?.arabic || []),
          translation: translationAyahs.length ? translationAyahs : (existingPlain?.translation || []),
          transliteration: transliterationAyahs.length ? transliterationAyahs : (existingPlain?.transliteration || []),
        };
        if (mergedPlain.arabic.length || mergedPlain.translation.length) {
          setCachedTranslation(surahNumber, cacheKey, false, mergedPlain);
        }
      }


      // Update manifest
      const m = loadManifest();
      if (needsArabic && !m.arabic.includes(surahNumber)) m.arabic.push(surahNumber);
      if (needsTranslation && translationAyahs.length) {
        if (!m.translation[editionId]) m.translation[editionId] = [];
        if (!m.translation[editionId].includes(surahNumber)) m.translation[editionId].push(surahNumber);
      }
      if (needsTransliteration && transliterationAyahs.length && !m.transliteration.includes(surahNumber)) m.transliteration.push(surahNumber);
      saveManifest(m);

      return true;
    } catch (err) {
      console.error(`Failed to download surah ${surahNumber}:`, err);
      return false;
    }
  };

  // Word-by-word now uses IndexedDB via wbwStorage.ts
  
  const fetchWithRetry = async (url: string, retries = 3, backoff = 2000): Promise<Response> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const res = await fetch(url);
      if (res.ok) return res;
      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          const delay = backoff * Math.pow(2, attempt);
          console.warn(`Rate limited on ${url}, retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
      }
      throw new Error(`API returned ${res.status}`);
    }
    throw new Error('Max retries exceeded');
  };

  const downloadWordByWord = async (surahNumber: number): Promise<boolean> => {
    const existing = await getWBWData(surahNumber);
    if (existing && existing.length > 0) return true;
    
    try {
      const WBW_API = 'https://api.quran.com/api/v4';
      const allVerses: any[] = [];
      let page = 1;
      let totalPages = 1;

      while (page <= totalPages) {
        const res = await fetchWithRetry(
          `${WBW_API}/verses/by_chapter/${surahNumber}?language=en&words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text&per_page=50&page=${page}`
        );
        const data = await res.json();
        
        if (data.verses) {
          allVerses.push(...data.verses);
        }
        
        if (data.pagination) {
          totalPages = data.pagination.total_pages || 1;
        }
        page++;
        
        // Longer delay between pages to avoid rate limiting
        if (page <= totalPages) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      if (allVerses.length > 0) {
        const versesWithWords = allVerses.map((verse: any) => ({
          verseNumber: verse.verse_key.split(':')[1],
          words: verse.words
            .filter((w: any) => w.char_type_name === 'word')
            .map((word: any) => ({
              id: word.id,
              position: word.position,
              text: word.text_uthmani || word.text_imlaei || word.text || '',
              translation: word.translation?.text || '',
              transliteration: word.transliteration?.text || '',
            })),
        }));
        await setWBWData(surahNumber, versesWithWords);
        
        const m = loadManifest();
        if (!m.wordByWord.includes(surahNumber)) {
          m.wordByWord.push(surahNumber);
          saveManifest(m);
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Failed to download Word-by-Word for Surah ${surahNumber}:`, err);
      return false;
    }
  };

  const handleDownload = async () => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download');
      return;
    }

    const selectedTypes = downloadOptions.filter(opt => opt.selected).map(opt => opt.id);
    if (selectedTypes.length === 0) {
      toast.error('Please select at least one download option');
      return;
    }

    setIsDownloading(true);
    setDownloadProgress(0);

    // Pre-warm KFGQPC dataset → persists to IndexedDB so Arabic loads offline
    try { await getKfgqpcSurah(1); } catch {}

    const nonWbwNonTajweedTypes = selectedTypes.filter(t => t !== 'wordByWord' && t !== 'tajweed');
    const hasWbw = selectedTypes.includes('wordByWord');
    const hasTajweed = selectedTypes.includes('tajweed');
    
    const phases = (nonWbwNonTajweedTypes.length > 0 ? 1 : 0) + (hasTajweed ? 1 : 0) + (hasWbw ? 1 : 0);
    const totalOperations = TOTAL_SURAHS * phases;
    let completedOperations = 0;
    let failCount = 0;

    // Download arabic/translation/transliteration together per surah
    if (nonWbwNonTajweedTypes.length > 0) {
      setCurrentType(nonWbwNonTajweedTypes.map(t => downloadOptions.find(o => o.id === t)?.label).join(', '));
      for (let i = 1; i <= TOTAL_SURAHS; i++) {
        setCurrentSurah(i);
        const success = await downloadSurahToCache(i, nonWbwNonTajweedTypes);
        if (!success) failCount++;
        completedOperations++;
        setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
        if (i % 10 === 0) await new Promise(resolve => setTimeout(resolve, 300));
      }
    }

    // Download tajweed QCF V4 data (per-page color fonts)
    if (hasTajweed) {
      setCurrentType('Tajweed (QCF V4)');
      await downloadAllTajweedData((surah) => {
        setCurrentSurah(surah);
        completedOperations++;
        setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
      });
    }

    // Download word-by-word separately
    if (hasWbw) {
      setCurrentType('Word by Word');
      for (let i = 1; i <= TOTAL_SURAHS; i++) {
        setCurrentSurah(i);
        const success = await downloadWordByWord(i);
        if (!success) failCount++;
        completedOperations++;
        setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }

    setIsDownloading(false);
    setManifest(loadManifest());
    refreshAllCounts();

    if (failCount === 0) {
      toast.success('Download complete! Content available offline.');
    } else {
      toast.warning(`Download complete with ${failCount} failures.`);
    }
  };

  const handleDownloadAll = async () => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download');
      return;
    }

    // Select all options
    setDownloadOptions(prev => prev.map(opt => ({ ...opt, selected: true })));
    
    setIsDownloading(true);
    setDownloadProgress(0);

    // Pre-warm KFGQPC dataset → persists to IndexedDB so Arabic loads offline
    try { await getKfgqpcSurah(1); } catch {}

    const totalOperations = TOTAL_SURAHS * 4; // arabic+translation+transliteration, tajweed, wbw = 4 phases but some combined
    let completedOperations = 0;
    let failCount = 0;

    // Phase 1: Arabic + Translation + Transliteration
    setCurrentType('Arabic, Translation & Transliteration');
    for (let i = 1; i <= TOTAL_SURAHS; i++) {
      setCurrentSurah(i);
      const success = await downloadSurahToCache(i, ['arabic', 'translation', 'transliteration']);
      if (!success) failCount++;
      completedOperations++;
      setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
      if (i % 10 === 0) await new Promise(resolve => setTimeout(resolve, 300));
    }

    // Phase 2: Tajweed QCF V4
    setCurrentType('Tajweed (QCF V4)');
    await downloadAllTajweedData((surah) => {
      setCurrentSurah(surah);
      completedOperations++;
      setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
    });

    // Phase 3: Word by Word
    setCurrentType('Word by Word');
    for (let i = 1; i <= TOTAL_SURAHS; i++) {
      setCurrentSurah(i);
      const success = await downloadWordByWord(i);
      if (!success) failCount++;
      completedOperations++;
      setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
      await new Promise(resolve => setTimeout(resolve, 800));
    }

    setIsDownloading(false);
    setManifest(loadManifest());
    refreshAllCounts();

    if (failCount === 0) {
      toast.success('Everything downloaded! Full offline access ready.');
    } else {
      toast.warning(`Download complete with ${failCount} failures.`);
    }
  };

  const handleClearAll = async () => {
    if (confirm('Clear all offline downloads? This cannot be undone.')) {
      // Clear WBW from IndexedDB
      await clearAllWBWData();
      // Clear the translation cache
      clearAllCache();
      // Clear tajweed data from IndexedDB + localStorage
      await clearAllTajweedData();
      // Clear manifest
      localStorage.removeItem(OFFLINE_MANIFEST_KEY);
      setManifest({ arabic: [], tajweed: [], translation: {}, transliteration: [], wordByWord: [] });
      refreshAllCounts();
      toast.success('Offline data cleared');
    }
  };

  const cachedCounts: Record<DownloadType, number> = {
    arabic: getCachedCount('arabic'),
    tajweed: getCachedCount('tajweed'),
    wordByWord: getCachedCount('wordByWord'),
    translation: getCachedCount('translation'),
    transliteration: getCachedCount('transliteration'),
  };

  const totalCached = Object.values(cachedCounts).reduce((a, b) => a + b, 0);
  const selectedCount = downloadOptions.filter(opt => opt.selected).length;

  // Auto-cached surahs (from both manual downloads AND browsing) — derived from live cache scan.
  const autoCachedCount = liveCounts.autoTotal;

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
        <div className="flex-1">
          <p className="font-medium">Offline Access</p>
          <p className="text-sm text-muted-foreground">
            Download content for offline reading
          </p>
        </div>
      </div>

      {storageInfo && (
        <div className="p-3 bg-muted/50 rounded-xl space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Storage used</span>
            <span className="text-muted-foreground">
              {(storageInfo.used / 1048576).toFixed(1)} MB
              {storageInfo.quota > 0 && ` of ${(storageInfo.quota / 1073741824).toFixed(1)} GB`}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Full Quran text, Tajweed and word-by-word together need about 40 MB.
          </p>
          {storageInfo.persisted ? (
            <p className="text-xs text-primary">Offline data is protected from automatic clearing.</p>
          ) : (
            <Button size="sm" variant="outline" className="w-full" onClick={requestPersist}>
              Keep offline data permanently
            </Button>
          )}
        </div>
      )}

      {/* Expandable Download Options */}
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center justify-between p-3 bg-muted/50 rounded-xl hover:bg-muted/70 transition-colors">
            <span className="text-sm font-medium">
              {selectedCount} of {downloadOptions.length} selected
            </span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
        </CollapsibleTrigger>
        
        <CollapsibleContent className="mt-2 space-y-2">
          {downloadOptions.map((option) => {
            const cached = cachedCounts[option.id];
            const isComplete = cached === TOTAL_SURAHS;
            
            return (
              <div
                key={option.id}
                className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl"
              >
                <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
                  {option.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{option.label}</p>
                    {isComplete && (
                      <CheckCircle2 className="w-3 h-3 text-primary flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {option.description} • {cached}/{TOTAL_SURAHS}
                  </p>
                </div>
                <Switch
                  checked={option.selected}
                  onCheckedChange={() => toggleOption(option.id)}
                  disabled={isDownloading}
                />
              </div>
            );
          })}
        </CollapsibleContent>
      </Collapsible>

      {/* Download Progress */}
      {isDownloading && (
        <div className="bg-primary/5 rounded-xl p-4 border border-primary/20">
          <div className="flex items-center gap-2 mb-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm font-medium">
              {currentType}: Surah {currentSurah}/{TOTAL_SURAHS}
            </span>
          </div>
          <Progress value={downloadProgress} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            Keep this page open until complete
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2">
        <Button
          className="w-full"
          onClick={handleDownloadAll}
          disabled={isDownloading || !navigator.onLine}
          variant="default"
        >
          {isDownloading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Downloading...
            </>
          ) : (
            <>
              <PackageCheck className="w-4 h-4 mr-2" />
              Download Everything
            </>
          )}
        </Button>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            variant="outline"
            onClick={handleDownload}
            disabled={isDownloading || !navigator.onLine || selectedCount === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Download Selected
          </Button>
          
          {totalCached > 0 && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleClearAll}
              disabled={isDownloading}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Auto-cached info */}
      {autoCachedCount > 0 && (
        <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-xl">
          <ArrowDownToLine className="w-4 h-4 text-primary shrink-0" />
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{autoCachedCount}</span> of {TOTAL_SURAHS} surahs auto-cached from browsing
          </p>
        </div>
      )}

      {/* Storage Info */}
      {totalCached > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          {totalCached} items cached for offline use
        </p>
      )}

      {/* Offline Audio (Mishary) */}
      <OfflineAudioSection />
    </div>
  );
};

export default OfflineDownload;
