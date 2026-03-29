import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, BookOpen, History, Bookmark, ChevronRight, RefreshCw } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { surahList, surahMap } from '@/data/surahs';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { useQuran } from '@/context/QuranContext';
import { cn } from '@/lib/utils';

const HISTORY_KEY = 'surah-view-history';
const BOOKMARKS_KEY = 'surah-bookmarks';
const AYAH_BOOKMARKS_KEY = 'ayah-bookmarks';
const DAILY_AYAH_KEY = 'daily-ayah';

interface DailyAyahData {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  date: string;
}

interface AyahBookmark {
  surahNumber: number;
  ayahNumber: number;
  timestamp: number;
}

/** Save surah visit to history */
export function recordSurahVisit(surahNumber: number) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    let history: { surahNumber: number; timestamp: number }[] = raw ? JSON.parse(raw) : [];
    // Remove duplicate, add to front
    history = history.filter(h => h.surahNumber !== surahNumber);
    history.unshift({ surahNumber, timestamp: Date.now() });
    // Keep last 50
    if (history.length > 50) history = history.slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {}
}

/** Toggle ayah bookmark */
export function toggleAyahBookmark(surahNumber: number, ayahNumber: number): boolean {
  try {
    const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
    let bookmarks: AyahBookmark[] = raw ? JSON.parse(raw) : [];
    const idx = bookmarks.findIndex(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber);
    if (idx >= 0) {
      bookmarks.splice(idx, 1);
      localStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(bookmarks));
      return false;
    } else {
      bookmarks.unshift({ surahNumber, ayahNumber, timestamp: Date.now() });
      localStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(bookmarks));
      return true;
    }
  } catch {
    return false;
  }
}

export function isAyahBookmarked(surahNumber: number, ayahNumber: number): boolean {
  try {
    const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
    if (!raw) return false;
    const bookmarks: AyahBookmark[] = JSON.parse(raw);
    return bookmarks.some(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber);
  } catch {
    return false;
  }
}

interface NomadMenuProps {
  open: boolean;
  onClose: () => void;
}

const NomadMenu: React.FC<NomadMenuProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { selectedEdition } = useQuran();
  const [dailyAyah, setDailyAyah] = useState<DailyAyahData | null>(null);
  const [loadingAyah, setLoadingAyah] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  // Load daily ayah
  const loadDailyAyah = useCallback(async (forceNew = false) => {
    // Check cache
    if (!forceNew) {
      try {
        const cached = localStorage.getItem(DAILY_AYAH_KEY);
        if (cached) {
          const parsed: DailyAyahData = JSON.parse(cached);
          if (parsed.date === today && parsed.arabicText) {
            setDailyAyah(parsed);
            return;
          }
        }
      } catch {}
    }

    setLoadingAyah(true);
    try {
      // Pick a random surah and ayah using date as seed
      const seed = forceNew
        ? Date.now()
        : today.split('-').reduce((a, b) => a + parseInt(b), 0);
      const surahIdx = seed % surahList.length;
      const surah = surahList[surahIdx];
      const ayahNum = (seed % surah.numberOfAyahs) + 1;

      // Fetch Arabic text
      const kfgqpc = await getKfgqpcSurah(surah.number);
      const arabicText = kfgqpc?.chapter?.find(a => a.verse === ayahNum)?.text || '';

      // Fetch translation using full edition file (same pattern as useQuranData)
      let translation = '';
      const editionId = selectedEdition?.id || 'eng-mustafakhlat';
      const translationUrls = [
        `https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/${editionId}.json`,
        `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${editionId}.json`,
      ];
      for (const url of translationUrls) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const data = await res.json();
          if (data?.quran && Array.isArray(data.quran)) {
            const found = data.quran.find((v: any) => Number(v.chapter) === surah.number && Number(v.verse) === ayahNum);
            if (found) translation = found.text;
          }
          break;
        } catch {}
      }

      const ayahData: DailyAyahData = {
        surahNumber: surah.number,
        ayahNumber: ayahNum,
        arabicText,
        translation,
        date: today,
      };
      setDailyAyah(ayahData);
      localStorage.setItem(DAILY_AYAH_KEY, JSON.stringify(ayahData));
    } catch (err) {
      console.error('Failed to load daily ayah:', err);
    } finally {
      setLoadingAyah(false);
    }
  }, [today, selectedEdition]);

  useEffect(() => {
    if (open) loadDailyAyah();
  }, [open, loadDailyAyah]);

  // History
  const history = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed: { surahNumber: number; timestamp: number }[] = JSON.parse(raw);
      return parsed.map(h => ({
        ...h,
        surah: surahMap.get(h.surahNumber),
      })).filter(h => h.surah);
    } catch {
      return [];
    }
  }, [open]);

  // Bookmarked surahs
  const bookmarkedSurahs = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (!raw) return [];
      const nums: number[] = JSON.parse(raw);
      return nums.map(n => surahMap.get(n)).filter(Boolean);
    } catch {
      return [];
    }
  }, [open]);

  // Bookmarked ayahs
  const bookmarkedAyahs = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
      if (!raw) return [];
      return (JSON.parse(raw) as AyahBookmark[]).map(b => ({
        ...b,
        surah: surahMap.get(b.surahNumber),
      })).filter(b => b.surah);
    } catch {
      return [];
    }
  }, [open]);

  const navigateToSurah = (surahNumber: number, ayahNumber?: number) => {
    onClose();
    const path = ayahNumber
      ? `/surah/${surahNumber}?ayah=${ayahNumber}`
      : `/surah/${surahNumber}`;
    navigate(path);
  };

  const formatTime = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col animate-in fade-in duration-200">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-background/95 backdrop-blur-xl" onClick={onClose} />

      {/* Content */}
      <div className="relative flex flex-col h-full max-w-lg mx-auto w-full">
        {/* Close button */}
        <div className="flex justify-end p-4">
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-card/80 border border-border/50 text-foreground hover:bg-card transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="daily" className="flex-1 flex flex-col px-4 overflow-hidden">
          <TabsList className="w-full bg-card/80 border border-border/50 h-12 p-1 rounded-xl mb-4">
            <TabsTrigger value="daily" className="flex-1 gap-1.5 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <BookOpen className="w-3.5 h-3.5" />
              Daily Ayah
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1 gap-1.5 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <History className="w-3.5 h-3.5" />
              History
            </TabsTrigger>
            <TabsTrigger value="bookmarks" className="flex-1 gap-1.5 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <Bookmark className="w-3.5 h-3.5" />
              Bookmarks
            </TabsTrigger>
          </TabsList>

          {/* Daily Ayah */}
          <TabsContent value="daily" className="flex-1 overflow-y-auto pb-8">
            {loadingAyah ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : dailyAyah ? (
              <div
                className="rounded-2xl border border-border/50 p-6 cursor-pointer hover:border-primary/30 transition-colors"
                style={{ backgroundColor: 'hsl(var(--card) / 0.8)' }}
                onClick={() => navigateToSurah(dailyAyah.surahNumber, dailyAyah.ayahNumber)}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Daily Ayah</p>
                    <p className="text-sm font-medium text-foreground mt-0.5">
                      {surahMap.get(dailyAyah.surahNumber)?.englishName} • Ayah {dailyAyah.ayahNumber}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); loadDailyAyah(true); }}
                    className="p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-muted-foreground"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {dailyAyah.arabicText && (
                  <p className="font-arabic text-2xl leading-[2.2] text-right text-foreground mb-5" dir="rtl">
                    {dailyAyah.arabicText}
                  </p>
                )}

                {dailyAyah.translation && (
                  <p className="text-sm leading-relaxed text-muted-foreground italic">
                    "{dailyAyah.translation}"
                  </p>
                )}

                <div className="flex items-center gap-1.5 mt-4 text-primary text-xs font-medium">
                  <span>Open in Surah</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-20">Could not load daily ayah</p>
            )}
          </TabsContent>

          {/* History */}
          <TabsContent value="history" className="flex-1 overflow-y-auto pb-8">
            {history.length === 0 ? (
              <p className="text-center text-muted-foreground py-20 text-sm">No history yet</p>
            ) : (
              <div className="space-y-2">
                {history.map((h, i) => (
                  <button
                    key={`${h.surahNumber}-${i}`}
                    onClick={() => navigateToSurah(h.surahNumber)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-border/50 hover:border-primary/30 transition-colors text-left"
                    style={{ backgroundColor: 'hsl(var(--card) / 0.7)' }}
                  >
                    <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
                      <div className="absolute inset-0 rounded-lg rotate-45 bg-islamic" />
                      <span className="relative text-primary-foreground font-semibold text-xs">{h.surahNumber}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{h.surah!.englishName}</p>
                      <p className="text-xs text-muted-foreground">{h.surah!.englishNameTranslation}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-arabic text-sm text-primary">{h.surah!.name}</p>
                      <p className="text-[10px] text-muted-foreground">{formatTime(h.timestamp)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Bookmarks */}
          <TabsContent value="bookmarks" className="flex-1 overflow-y-auto pb-8">
            {bookmarkedSurahs.length === 0 && bookmarkedAyahs.length === 0 ? (
              <p className="text-center text-muted-foreground py-20 text-sm">No bookmarks yet</p>
            ) : (
              <div className="space-y-4">
                {bookmarkedSurahs.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-1">Surahs</p>
                    <div className="space-y-2">
                      {bookmarkedSurahs.map(surah => (
                        <button
                          key={surah!.number}
                          onClick={() => navigateToSurah(surah!.number)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border border-gold/30 hover:border-gold/50 transition-colors text-left"
                          style={{ backgroundColor: 'hsl(var(--gold) / 0.1)' }}
                        >
                          <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
                            <div className="absolute inset-0 rounded-lg rotate-45 bg-gold-gradient" />
                            <span className="relative text-primary-foreground font-semibold text-xs">{surah!.number}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">{surah!.englishName}</p>
                            <p className="text-xs text-muted-foreground">{surah!.englishNameTranslation}</p>
                          </div>
                          <div className="shrink-0">
                            <Bookmark className="w-4 h-4 fill-gold text-gold" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {bookmarkedAyahs.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-1">Ayahs</p>
                    <div className="space-y-2">
                      {bookmarkedAyahs.map((b, i) => (
                        <button
                          key={`${b.surahNumber}-${b.ayahNumber}-${i}`}
                          onClick={() => navigateToSurah(b.surahNumber, b.ayahNumber)}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border border-gold/30 hover:border-gold/50 transition-colors text-left"
                          style={{ backgroundColor: 'hsl(var(--gold) / 0.1)' }}
                        >
                          <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
                            <div className="absolute inset-0 rounded-lg rotate-45 bg-gold-gradient" />
                            <span className="relative text-primary-foreground font-semibold text-xs">{b.surahNumber}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">
                              {b.surah!.englishName} <span className="text-muted-foreground">:{b.ayahNumber}</span>
                            </p>
                            <p className="text-xs text-muted-foreground">{b.surah!.englishNameTranslation}</p>
                          </div>
                          <div className="shrink-0">
                            <Bookmark className="w-4 h-4 fill-gold text-gold" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default NomadMenu;
