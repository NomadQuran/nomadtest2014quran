import React, { useState, useEffect, useCallback } from 'react';
import { Download, Wifi, WifiOff, Trash2, CheckCircle2, Loader2, BookOpen, Type, Palette, Globe, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useQuran } from '@/context/QuranContext';
import { getCacheStats, clearAllCache, setCachedTranslation, getCachedTranslation } from '@/lib/translationCache';
import { toast } from 'sonner';

const TOTAL_SURAHS = 114;
const QURAN_API = 'https://quranapi.pages.dev/api';
const FAWAZ_AHMED_API = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const FAWAZ_AHMED_API_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';
const TAJWEED_API = 'https://api.quran.com/api/v4';

type DownloadType = 'arabic' | 'tajweed' | 'wordByWord' | 'translation' | 'transliteration';

interface DownloadOption {
  id: DownloadType;
  label: string;
  description: string;
  icon: React.ReactNode;
  selected: boolean;
}

// Separate cache keys for each download type
const getTypeCacheKey = (type: DownloadType, editionId?: string) => {
  switch (type) {
    case 'arabic':
      return 'offline_arabic';
    case 'tajweed':
      return 'offline_tajweed';
    case 'wordByWord':
      return 'offline_wbw';
    case 'translation':
      return `offline_translation_${editionId || 'eng-mustafakhlat'}`;
    case 'transliteration':
      return 'offline_transliteration';
    default:
      return 'offline_unknown';
  }
};

const getCachedCount = (type: DownloadType, editionId?: string): number => {
  const cacheKey = getTypeCacheKey(type, editionId);
  let count = 0;
  for (let i = 1; i <= TOTAL_SURAHS; i++) {
    const cached = localStorage.getItem(`${cacheKey}_${i}`);
    if (cached) count++;
  }
  return count;
};

const setCachedData = (type: DownloadType, surahNumber: number, data: any, editionId?: string) => {
  const cacheKey = getTypeCacheKey(type, editionId);
  localStorage.setItem(`${cacheKey}_${surahNumber}`, JSON.stringify(data));
};

const getCachedData = (type: DownloadType, surahNumber: number, editionId?: string): any | null => {
  const cacheKey = getTypeCacheKey(type, editionId);
  const cached = localStorage.getItem(`${cacheKey}_${surahNumber}`);
  return cached ? JSON.parse(cached) : null;
};

const clearTypeCache = (type: DownloadType, editionId?: string) => {
  const cacheKey = getTypeCacheKey(type, editionId);
  for (let i = 1; i <= TOTAL_SURAHS; i++) {
    localStorage.removeItem(`${cacheKey}_${i}`);
  }
};

const OfflineDownload: React.FC = () => {
  const { selectedEdition } = useQuran();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [currentSurah, setCurrentSurah] = useState(0);
  const [currentType, setCurrentType] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState(false);
  
  const [downloadOptions, setDownloadOptions] = useState<DownloadOption[]>([
    { id: 'arabic', label: 'Quran (Arabic)', description: 'Plain Arabic text', icon: <BookOpen className="w-4 h-4" />, selected: true },
    { id: 'tajweed', label: 'Tajweed Script', description: 'Color-coded Arabic', icon: <Palette className="w-4 h-4" />, selected: false },
    { id: 'wordByWord', label: 'Word by Word', description: 'Individual word data', icon: <Type className="w-4 h-4" />, selected: false },
    { id: 'translation', label: 'Translation', description: selectedEdition?.language || 'English', icon: <Globe className="w-4 h-4" />, selected: true },
    { id: 'transliteration', label: 'Roman Script', description: 'Transliteration', icon: <Type className="w-4 h-4" />, selected: false },
  ]);

  const [cachedCounts, setCachedCounts] = useState<Record<DownloadType, number>>({
    arabic: 0,
    tajweed: 0,
    wordByWord: 0,
    translation: 0,
    transliteration: 0,
  });

  const updateCachedCounts = useCallback(() => {
    setCachedCounts({
      arabic: getCachedCount('arabic'),
      tajweed: getCachedCount('tajweed'),
      wordByWord: getCachedCount('wordByWord'),
      translation: getCachedCount('translation', selectedEdition?.id),
      transliteration: getCachedCount('transliteration'),
    });
  }, [selectedEdition?.id]);

  useEffect(() => {
    updateCachedCounts();
  }, [updateCachedCounts]);

  useEffect(() => {
    // Update translation description when edition changes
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

  const downloadArabic = async (surahNumber: number): Promise<boolean> => {
    if (getCachedData('arabic', surahNumber)) return true;
    
    try {
      const res = await fetch(`${QURAN_API}/${surahNumber}.json`);
      const data = await res.json();
      
      const ayahs = data.arabic1.map((text: string, idx: number) => ({
        number: idx + 1,
        text: text,
      }));
      
      setCachedData('arabic', surahNumber, ayahs);
      return true;
    } catch (err) {
      console.error(`Failed to download Arabic for Surah ${surahNumber}:`, err);
      return false;
    }
  };

  const downloadTajweed = async (surahNumber: number): Promise<boolean> => {
    if (getCachedData('tajweed', surahNumber)) return true;
    
    try {
      // Fetch from Quran.com API which has tajweed text
      const res = await fetch(`${TAJWEED_API}/quran/verses/uthmani_tajweed?chapter_number=${surahNumber}`);
      const data = await res.json();
      
      if (data.verses) {
        const ayahs = data.verses.map((verse: any) => ({
          number: verse.verse_key.split(':')[1],
          text: verse.text_uthmani_tajweed,
        }));
        setCachedData('tajweed', surahNumber, ayahs);
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Failed to download Tajweed for Surah ${surahNumber}:`, err);
      return false;
    }
  };

  const downloadWordByWord = async (surahNumber: number): Promise<boolean> => {
    if (getCachedData('wordByWord', surahNumber)) return true;
    
    try {
      // Fetch all verses of the surah with word-by-word data
      const res = await fetch(`${TAJWEED_API}/verses/by_chapter/${surahNumber}?words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text&per_page=300`);
      const data = await res.json();
      
      if (data.verses) {
        const versesWithWords = data.verses.map((verse: any) => ({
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
        setCachedData('wordByWord', surahNumber, versesWithWords);
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Failed to download Word-by-Word for Surah ${surahNumber}:`, err);
      return false;
    }
  };

  const downloadTranslation = async (surahNumber: number): Promise<boolean> => {
    const editionId = selectedEdition?.id || 'eng-mustafakhlat';
    if (getCachedData('translation', surahNumber, editionId)) return true;
    
    try {
      let data = null;
      
      try {
        const res = await fetch(`${FAWAZ_AHMED_API}/editions/${editionId}/${surahNumber}.json`);
        if (res.ok) data = await res.json();
      } catch {
        const fallbackRes = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/${editionId}/${surahNumber}.json`);
        if (fallbackRes.ok) data = await fallbackRes.json();
      }
      
      if (data?.chapter) {
        const ayahs = data.chapter.map((ayah: any) => ({
          number: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
          text: ayah.text,
        }));
        setCachedData('translation', surahNumber, ayahs, editionId);
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Failed to download Translation for Surah ${surahNumber}:`, err);
      return false;
    }
  };

  const downloadTransliteration = async (surahNumber: number): Promise<boolean> => {
    if (getCachedData('transliteration', surahNumber)) return true;
    
    try {
      let data = null;
      
      try {
        const res = await fetch(`${FAWAZ_AHMED_API}/editions/ara-quran-la/${surahNumber}.json`);
        if (res.ok) data = await res.json();
      } catch {
        const fallbackRes = await fetch(`${FAWAZ_AHMED_API_FALLBACK}/editions/ara-quran-la/${surahNumber}.json`);
        if (fallbackRes.ok) data = await fallbackRes.json();
      }
      
      if (data?.chapter) {
        const ayahs = data.chapter.map((ayah: any) => ({
          number: typeof ayah.verse === 'string' ? parseInt(ayah.verse, 10) : ayah.verse,
          text: ayah.text,
        }));
        setCachedData('transliteration', surahNumber, ayahs);
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Failed to download Transliteration for Surah ${surahNumber}:`, err);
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

    const totalOperations = selectedTypes.length * TOTAL_SURAHS;
    let completedOperations = 0;
    let failCount = 0;

    const downloadFunctions: Record<DownloadType, (surahNumber: number) => Promise<boolean>> = {
      arabic: downloadArabic,
      tajweed: downloadTajweed,
      wordByWord: downloadWordByWord,
      translation: downloadTranslation,
      transliteration: downloadTransliteration,
    };

    for (const type of selectedTypes) {
      const option = downloadOptions.find(opt => opt.id === type);
      setCurrentType(option?.label || type);
      
      for (let i = 1; i <= TOTAL_SURAHS; i++) {
        setCurrentSurah(i);
        const success = await downloadFunctions[type](i);
        if (!success) failCount++;
        
        completedOperations++;
        setDownloadProgress(Math.round((completedOperations / totalOperations) * 100));
        
        // Small delay to prevent rate limiting
        if (i % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
    }

    setIsDownloading(false);
    updateCachedCounts();

    if (failCount === 0) {
      toast.success('Download complete! Content available offline.');
    } else {
      toast.warning(`Download complete with ${failCount} failures.`);
    }
  };

  const handleClearAll = () => {
    if (confirm('Clear all offline downloads? This cannot be undone.')) {
      downloadOptions.forEach(opt => clearTypeCache(opt.id, selectedEdition?.id));
      clearAllCache();
      updateCachedCounts();
      toast.success('Offline data cleared');
    }
  };

  const totalCached = Object.values(cachedCounts).reduce((a, b) => a + b, 0);
  const selectedCount = downloadOptions.filter(opt => opt.selected).length;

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
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={handleDownload}
          disabled={isDownloading || !navigator.onLine || selectedCount === 0}
        >
          {isDownloading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Downloading...
            </>
          ) : (
            <>
              <Download className="w-4 h-4 mr-2" />
              Download Selected
            </>
          )}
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

      {/* Storage Info */}
      {totalCached > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          {totalCached} items cached for offline use
        </p>
      )}
    </div>
  );
};

export default OfflineDownload;
