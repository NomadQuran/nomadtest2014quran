/**
 * Dialog for an admin/leader to start a new Halaqa.
 *
 * Three tabs:
 *   • Quran        — pick a starting surah; leader controls audio per ayah.
 *   • Hisn al-Muslim — pick a chapter; leader steps through duas one by one.
 *   • Bookmarks    — read-only view of the user's existing bookmarks from
 *                    elsewhere in the app (surah list, ayahs in surah view,
 *                    and duas in the Hisn al-Muslim course). Tapping any
 *                    saved item starts the matching Halaqa immediately.
 *
 * Bookmark sources (read only — never written by this component):
 *   - localStorage 'surah-bookmarks'   → number[]   (surah numbers)
 *   - localStorage 'ayah-bookmarks'    → AyahBookmark[] (surah+ayah)
 *   - localStorage 'hisn-bookmarks'    → string[]   (dua IDs as strings)
 *
 * Reciter defaults to the leader's current selection (only used for Quran).
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Radio, BookOpen, Sparkles, Book, Search, ChevronDown, Bookmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { surahList, surahMap } from '@/data/surahs';
import { hisnAlMuslim } from '@/data/hisnAlMuslim';
import { startHalaqa, type HalaqaContentType } from '@/hooks/useHalaqa';
import { useQuran } from '@/context/QuranContext';
import { toast } from 'sonner';
import { useNavigate } from '@/lib/router-compat';
import { cn } from '@/lib/utils';

interface StartHalaqaDialogProps {
  leagueId: string;
  leaderId: string;
  buttonClassName?: string | undefined;
}

// Storage keys (must match other components — read only here)
const SURAH_BM_KEY = 'surah-bookmarks';
const AYAH_BM_KEY = 'ayah-bookmarks';
const HISN_BM_KEY = 'hisn-bookmarks';

interface AyahBookmark { surahNumber: number; ayahNumber: number; timestamp: number }

type DialogTab = HalaqaContentType | 'bookmarks';

export const StartHalaqaDialog: React.FC<StartHalaqaDialogProps> = ({
  leagueId,
  leaderId,
  buttonClassName,
}) => {
  const { selectedReciter } = useQuran();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DialogTab>('quran');
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [hisnChapterId, setHisnChapterId] = useState<number>(1);
  /**
   * Starting position within the selected Hisn chapter (1-based dua index).
   * Set when a Hisn *dua* bookmark is picked so the halaqa opens directly
   * on that dua. Resets to 1 whenever the chapter changes via any other path.
   */
  const [hisnStartDuaPos, setHisnStartDuaPos] = useState<number>(1);
  const [filter, setFilter] = useState('');
  const [starting, setStarting] = useState(false);

  // ── Bookmark snapshots, refreshed each open ────────────────────────
  const [surahBookmarks, setSurahBookmarks] = useState<number[]>([]);
  const [ayahBookmarks, setAyahBookmarks] = useState<AyahBookmark[]>([]);
  const [hisnDuaBookmarks, setHisnDuaBookmarks] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    try {
      const s = localStorage.getItem(SURAH_BM_KEY);
      setSurahBookmarks(s ? (JSON.parse(s) as number[]) : []);
    } catch { setSurahBookmarks([]); }
    try {
      const a = localStorage.getItem(AYAH_BM_KEY);
      setAyahBookmarks(a ? (JSON.parse(a) as AyahBookmark[]) : []);
    } catch { setAyahBookmarks([]); }
    try {
      const h = localStorage.getItem(HISN_BM_KEY);
      setHisnDuaBookmarks(h ? (JSON.parse(h) as string[]) : []);
    } catch { setHisnDuaBookmarks([]); }
  }, [open]);

  // Map bookmarked dua IDs → chapter + dua position. One entry per
  // bookmarked dua so the user can pick the exact dua to start on.
  const bookmarkedHisnEntries = useMemo(() => {
    const out: { chapter: typeof hisnAlMuslim[number]; duaId: number; duaPosition: number }[] = [];
    for (const idStr of hisnDuaBookmarks) {
      const duaId = Number(idStr);
      if (!Number.isFinite(duaId)) continue;
      for (const chapter of hisnAlMuslim) {
        const pos = chapter.duas.findIndex(d => d.id === duaId);
        if (pos >= 0) {
          out.push({ chapter, duaId, duaPosition: pos + 1 });
          break;
        }
      }
    }
    return out;
  }, [hisnDuaBookmarks]);

  // Hide global bottom nav while the full-screen dialog is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.dataset["hideBottomNav"];
    document.body.dataset["hideBottomNav"] = '1';
    return () => {
      if (prev === undefined) delete document.body.dataset["hideBottomNav"];
      else document.body.dataset["hideBottomNav"] = prev;
    };
  }, [open]);

  const filteredSurahs = useMemo(() => surahList.filter((s) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      s.englishName.toLowerCase().includes(q) ||
      s.englishNameTranslation.toLowerCase().includes(q) ||
      String(s.number) === q
    );
  }), [filter]);

  const filteredHisn = useMemo(() => hisnAlMuslim.filter((c) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.arabicName.includes(filter.trim()) ||
      String(c.id) === q
    );
  }), [filter]);

  const launchHalaqa = useCallback(async (
    contentType: HalaqaContentType,
    contentId: number,
    startAyah: number = 1,
  ) => {
    if (starting) return;

    setStarting(true);
    try {
      const { sessionId, error } = await startHalaqa({
        leagueId,
        leaderId,
        surahNumber: contentId,
        reciterId: selectedReciter.id,
        contentType,
        startAyah,
      });

      if (error || !sessionId) {
        toast.error('Could not start Halaqa');
        return;
      }

      setOpen(false);
      toast.success('Halaqa started — members can join now');
      navigate(`/halaqa/${sessionId}`);
    } finally {
      setStarting(false);
    }
  }, [leagueId, leaderId, navigate, selectedReciter.id, starting]);

  const pickBookmarkedSurah = useCallback((n: number) => {
    setSurahNumber(n);
    setTab('quran');
    void launchHalaqa('quran', n, 1);
  }, [launchHalaqa]);
  const pickBookmarkedAyah = useCallback((surah: number, ayah: number) => {
    setSurahNumber(surah);
    setTab('quran');
    void launchHalaqa('quran', surah, ayah);
  }, [launchHalaqa]);
  const pickBookmarkedHisnChapter = useCallback((id: number, duaPosition: number = 1) => {
    setHisnChapterId(id);
    setHisnStartDuaPos(Math.max(1, duaPosition));
    setTab('hisn');
    void launchHalaqa('hisn', id, Math.max(1, duaPosition));
  }, [launchHalaqa]);

  const handleStart = async () => {
    const isHisn = tab === 'hisn';
    await launchHalaqa(
      isHisn ? 'hisn' : 'quran',
      isHisn ? hisnChapterId : surahNumber,
      isHisn ? hisnStartDuaPos : 1,
    );
  };

  const totalBookmarks =
    surahBookmarks.length + ayahBookmarks.length + bookmarkedHisnEntries.length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className={cn('h-8 gap-2 text-xs', buttonClassName)}>
          <Radio className="w-4 h-4" />
          Start Halaqa
        </Button>
      </DialogTrigger>
      <DialogContent
        className="!fixed !inset-0 !left-0 !top-0 !translate-x-0 !translate-y-0 !w-screen !h-[100lvh] !max-w-none !rounded-none !border-0 p-0 gap-0 flex flex-col bg-background overflow-hidden"
      >
        <div className="flex-shrink-0 px-4 pt-4 pb-3 border-b border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Radio className="w-4 h-4 text-destructive" />
              Start a Halaqa
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground mt-2">
            Members of this league will be notified and can join. You'll control the content
            and audio for everyone.
          </p>
        </div>

        <Tabs
          value={tab}
          onValueChange={(v) => { setTab(v as DialogTab); setFilter(''); }}
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="flex-shrink-0 px-4 pt-3 space-y-3">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="quran" className="gap-1 text-xs px-1 min-w-0">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Quran</span>
              </TabsTrigger>
              <TabsTrigger value="hisn" className="gap-1 text-xs px-1 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Hisn</span>
              </TabsTrigger>
              <TabsTrigger value="bookmarks" className="gap-1 text-xs px-1 min-w-0">
                <Bookmark className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Saved{totalBookmarks > 0 ? ` (${totalBookmarks})` : ''}</span>
              </TabsTrigger>
            </TabsList>

            {tab !== 'bookmarks' && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder={tab === 'quran' ? 'Search surah…' : 'Search duas, chapters, or translations…'}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="pl-10 rounded-full"
                />
              </div>
            )}
          </div>

          {/* ── Quran tab ───────────────────────────────────────────── */}
          <TabsContent value="quran" className="flex-1 min-h-0 mt-3 px-4 pb-2 data-[state=inactive]:hidden" forceMount>
            <ScrollArea className="h-full border border-border rounded-lg">
              <div className="space-y-1 p-2 min-w-0">
                {filteredSurahs.map((s) => (
                  <button
                    key={s.number}
                    onClick={() => {
                      setSurahNumber(s.number);
                      void launchHalaqa('quran', s.number, 1);
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 p-2 rounded-md text-left hover:bg-accent transition-colors min-w-0',
                      s.number === surahNumber && 'bg-primary/10 ring-1 ring-primary/40'
                    )}
                  >
                    <span className="w-7 text-center text-xs font-bold text-muted-foreground shrink-0">
                      {s.number}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.englishName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {s.englishNameTranslation}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground shrink-0">{s.numberOfAyahs} ayahs</span>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* ── Hisn tab ────────────────────────────────────────────── */}
          <TabsContent value="hisn" className="flex-1 min-h-0 mt-3 px-4 pb-2 flex flex-col data-[state=inactive]:hidden" forceMount>
            <div className="flex items-center gap-3 mb-3 flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
                <Book className="w-5 h-5 text-amber-500" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-tight">Hisn al-Muslim</h3>
                <p className="text-xs text-muted-foreground truncate">
                  Fortress of the Muslim • {hisnAlMuslim.reduce((n, c) => n + c.duas.length, 0)} Duas
                </p>
              </div>
            </div>

            <ScrollArea className="flex-1 min-h-0 -mx-4 border-t border-border">
              <div className="p-4 pb-8 space-y-3 min-w-0">
                {filteredHisn.map((c) => {
                  const selected = c.id === hisnChapterId;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setHisnChapterId(c.id);
                        setHisnStartDuaPos(1);
                        void launchHalaqa('hisn', c.id, 1);
                      }}
                      className={cn(
                        'w-full bg-card rounded-xl p-4 border transition-all text-left overflow-hidden',
                        selected ? 'border-primary' : 'border-border hover:border-primary/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0 pr-2">
                          <p className="font-dua text-lg text-primary mb-1 leading-relaxed" dir="rtl">
                            {c.arabicName}
                          </p>
                          <p className="font-medium text-foreground text-sm capitalize leading-snug">
                            {c.name}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1 leading-tight">
                            {c.duas.length} dua{c.duas.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">
                            #{c.id}
                          </span>
                          <ChevronDown className="w-5 h-5 text-muted-foreground" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* ── Bookmarks tab (read-only view of saved items) ──────── */}
          <TabsContent value="bookmarks" className="flex-1 min-h-0 mt-3 px-4 pb-2 data-[state=inactive]:hidden" forceMount>
            <ScrollArea className="h-full -mx-4 border-t border-border">
              <div className="p-4 pb-8 space-y-6 min-w-0">

                {totalBookmarks === 0 && (
                  <div className="text-center py-12 text-sm text-muted-foreground">
                    <Bookmark className="w-8 h-8 mx-auto mb-3 opacity-40" />
                    <p>No bookmarks yet.</p>
                    <p className="mt-1 text-xs">
                      Bookmark surahs from the Quran tab, ayahs from a surah, or duas inside the
                      Hisn al-Muslim course — they'll show up here.
                    </p>
                  </div>
                )}

                {/* Surahs */}
                {surahBookmarks.length > 0 && (
                  <section className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Surahs · {surahBookmarks.length}
                    </h4>
                    <div className="space-y-1">
                      {surahBookmarks.map((n) => {
                        const s = surahMap.get(n);
                        if (!s) return null;
                        const isSel = tab === 'quran' && surahNumber === n;
                        return (
                          <button
                            key={`s-${n}`}
                            onClick={() => pickBookmarkedSurah(n)}
                            className={cn(
                              'w-full flex items-center gap-3 p-2 rounded-md text-left hover:bg-accent transition-colors min-w-0 border',
                              isSel ? 'border-primary bg-primary/10' : 'border-border'
                            )}
                          >
                            <Bookmark className="w-4 h-4 fill-primary text-primary shrink-0" />
                            <span className="w-7 text-center text-xs font-bold text-muted-foreground shrink-0">
                              {s.number}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{s.englishName}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {s.englishNameTranslation}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Ayahs */}
                {ayahBookmarks.length > 0 && (
                  <section className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Ayahs · {ayahBookmarks.length}
                    </h4>
                    <div className="space-y-1">
                      {ayahBookmarks.map((b) => {
                        const s = surahMap.get(b.surahNumber);
                        if (!s) return null;
                        const isSel = tab === 'quran' && surahNumber === b.surahNumber;
                        return (
                          <button
                            key={`a-${b.surahNumber}-${b.ayahNumber}`}
                            onClick={() => pickBookmarkedAyah(b.surahNumber, b.ayahNumber)}
                            className={cn(
                              'w-full flex items-center gap-3 p-2 rounded-md text-left hover:bg-accent transition-colors min-w-0 border',
                              isSel ? 'border-primary bg-primary/10' : 'border-border'
                            )}
                          >
                            <Bookmark className="w-4 h-4 fill-primary text-primary shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {s.englishName}
                                <span className="text-muted-foreground font-normal"> · ayah {b.ayahNumber}</span>
                              </p>
                              <p className="text-[10px] text-muted-foreground truncate">
                                Surah {s.number} starts the halaqa; step to ayah {b.ayahNumber} once live
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Hisn duas → grouped by chapter */}
                {bookmarkedHisnEntries.length > 0 && (
                  <section className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Hisn al-Muslim · {bookmarkedHisnEntries.length}
                    </h4>
                    <div className="space-y-2">
                      {bookmarkedHisnEntries.map(({ chapter, duaPosition }) => {
                        const isSel = tab === 'hisn'
                          && hisnChapterId === chapter.id
                          && hisnStartDuaPos === duaPosition;
                        return (
                          <button
                            key={`h-${chapter.id}-${duaPosition}`}
                            onClick={() => pickBookmarkedHisnChapter(chapter.id, duaPosition)}
                            className={cn(
                              'w-full bg-card rounded-xl p-3 border transition-all text-left overflow-hidden',
                              isSel ? 'border-primary' : 'border-border hover:border-primary/50'
                            )}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <Bookmark className="w-4 h-4 fill-primary text-primary shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-dua text-base text-primary leading-relaxed truncate" dir="rtl">
                                    {chapter.arabicName}
                                  </p>
                                  <p className="font-medium text-foreground text-sm capitalize leading-snug truncate">
                                    {chapter.name}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground mt-0.5">
                                    Starts at dua {duaPosition} of {chapter.duas.length}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground shrink-0">
                                #{chapter.id}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex-shrink-0 flex-row items-center justify-between gap-2 px-4 py-3 border-t border-border bg-background">
          <p className="text-[11px] text-muted-foreground truncate">
            {tab === 'hisn'
              ? `Hisn · ${hisnAlMuslim.find(c => c.id === hisnChapterId)?.name ?? `Chapter ${hisnChapterId}`}`
              : `Quran · ${surahMap.get(surahNumber)?.englishName ?? `Surah ${surahNumber}`}`}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleStart} disabled={starting}>
              {starting ? 'Starting…' : 'Start Halaqa'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
