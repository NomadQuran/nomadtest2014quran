/**
 * Dialog for an admin/leader to start a new Halaqa.
 * Two content modes:
 *   • Quran — pick a starting surah; leader controls audio per ayah.
 *   • Hisn al-Muslim — pick a chapter; leader steps through duas one by one.
 * Reciter defaults to the leader's current selection (only used for Quran).
 */
import React, { useState, useMemo, useEffect, useCallback } from 'react';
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
import { surahList } from '@/data/surahs';
import { hisnAlMuslim } from '@/data/hisnAlMuslim';
import { startHalaqa, type HalaqaContentType } from '@/hooks/useHalaqa';
import { useQuran } from '@/context/QuranContext';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface StartHalaqaDialogProps {
  leagueId: string;
  leaderId: string;
  buttonClassName?: string;
}

export const StartHalaqaDialog: React.FC<StartHalaqaDialogProps> = ({
  leagueId,
  leaderId,
  buttonClassName,
}) => {
  const { selectedReciter } = useQuran();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<HalaqaContentType>('quran');
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [hisnChapterId, setHisnChapterId] = useState<number>(1);
  const [filter, setFilter] = useState('');
  const [starting, setStarting] = useState(false);

  // ── Bookmarks (shared with home page for surah; separate key for hisn) ──
  const SURAH_BM_KEY = 'surah-bookmarks';
  const HISN_BM_KEY = 'hisn-bookmarks';
  const [surahBookmarks, setSurahBookmarks] = useState<Set<number>>(new Set());
  const [hisnBookmarks, setHisnBookmarks] = useState<Set<number>>(new Set());

  useEffect(() => {
    try {
      const s = localStorage.getItem(SURAH_BM_KEY);
      if (s) setSurahBookmarks(new Set(JSON.parse(s) as number[]));
      const h = localStorage.getItem(HISN_BM_KEY);
      if (h) setHisnBookmarks(new Set(JSON.parse(h) as number[]));
    } catch {/* ignore */}
  }, [open]);

  const toggleSurahBookmark = useCallback((n: number) => {
    setSurahBookmarks(prev => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n); else next.add(n);
      try { localStorage.setItem(SURAH_BM_KEY, JSON.stringify([...next])); } catch {/* ignore */}
      return next;
    });
  }, []);

  const toggleHisnBookmark = useCallback((n: number) => {
    setHisnBookmarks(prev => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n); else next.add(n);
      try { localStorage.setItem(HISN_BM_KEY, JSON.stringify([...next])); } catch {/* ignore */}
      return next;
    });
  }, []);

  // Hide global bottom nav while the full-screen dialog is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.dataset.hideBottomNav;
    document.body.dataset.hideBottomNav = '1';
    return () => {
      if (prev === undefined) delete document.body.dataset.hideBottomNav;
      else document.body.dataset.hideBottomNav = prev;
    };
  }, [open]);

  const filteredSurahs = surahList
    .filter((s) => {
      const q = filter.trim().toLowerCase();
      if (!q) return true;
      return (
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        String(s.number) === q
      );
    })
    .slice()
    .sort((a, b) => {
      const aB = surahBookmarks.has(a.number) ? 0 : 1;
      const bB = surahBookmarks.has(b.number) ? 0 : 1;
      if (aB !== bB) return aB - bB;
      return a.number - b.number;
    });

  const filteredHisn = hisnAlMuslim
    .filter((c) => {
      const q = filter.trim().toLowerCase();
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.arabicName.includes(filter.trim()) ||
        String(c.id) === q
      );
    })
    .slice()
    .sort((a, b) => {
      const aB = hisnBookmarks.has(a.id) ? 0 : 1;
      const bB = hisnBookmarks.has(b.id) ? 0 : 1;
      if (aB !== bB) return aB - bB;
      return a.id - b.id;
    });

  const handleStart = async () => {
    setStarting(true);
    const isHisn = tab === 'hisn';
    const { sessionId, error } = await startHalaqa({
      leagueId,
      leaderId,
      surahNumber: isHisn ? hisnChapterId : surahNumber,
      reciterId: selectedReciter.id,
      contentType: tab,
    });
    setStarting(false);
    if (error || !sessionId) {
      toast.error('Could not start Halaqa');
      return;
    }
    setOpen(false);
    toast.success('Halaqa started — members can join now');
    navigate(`/halaqa/${sessionId}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className={cn('h-7 gap-1 text-xs', buttonClassName)}>
          <Radio className="w-3 h-3" />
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
          onValueChange={(v) => { setTab(v as HalaqaContentType); setFilter(''); }}
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="flex-shrink-0 px-4 pt-3 space-y-3">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="quran" className="gap-1 text-xs px-1 min-w-0">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Quran</span>
              </TabsTrigger>
              <TabsTrigger value="hisn" className="gap-1 text-xs px-1 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Hisn al-Muslim</span>
              </TabsTrigger>
            </TabsList>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder={tab === 'quran' ? 'Search surah…' : 'Search duas, chapters, or translations…'}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="pl-10 rounded-full"
              />
            </div>
          </div>

          <TabsContent value="quran" className="flex-1 min-h-0 mt-3 px-4 pb-2 data-[state=inactive]:hidden" forceMount>
            <ScrollArea className="h-full border border-border rounded-lg">
              <div className="space-y-1 p-2 min-w-0">
                {filteredSurahs.map((s) => {
                  const bm = surahBookmarks.has(s.number);
                  return (
                    <div
                      key={s.number}
                      className={cn(
                        'w-full flex items-center gap-2 p-2 rounded-md hover:bg-accent transition-colors min-w-0',
                        s.number === surahNumber && 'bg-primary/10 ring-1 ring-primary/40'
                      )}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleSurahBookmark(s.number); }}
                        className="shrink-0 p-1 rounded hover:bg-background/50"
                        aria-label={bm ? 'Remove bookmark' : 'Add bookmark'}
                      >
                        <Bookmark className={cn('w-4 h-4', bm ? 'fill-primary text-primary' : 'text-muted-foreground')} />
                      </button>
                      <button
                        onClick={() => setSurahNumber(s.number)}
                        className="flex-1 flex items-center gap-3 min-w-0 text-left"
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
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="hisn" className="flex-1 min-h-0 mt-3 px-4 pb-2 flex flex-col data-[state=inactive]:hidden" forceMount>
            {/* Header strip mirroring the Hisn al-Muslim course view */}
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
                  const bm = hisnBookmarks.has(c.id);
                  return (
                    <div
                      key={c.id}
                      className={cn(
                        'w-full bg-card rounded-xl border transition-all overflow-hidden flex items-stretch',
                        selected ? 'border-primary' : 'border-border hover:border-primary/50'
                      )}
                    >
                      <button
                        onClick={() => setHisnChapterId(c.id)}
                        className="flex-1 min-w-0 text-left p-4"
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
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleHisnBookmark(c.id); }}
                        className="shrink-0 px-3 flex items-center justify-center hover:bg-accent/40"
                        aria-label={bm ? 'Remove bookmark' : 'Add bookmark'}
                      >
                        <Bookmark className={cn('w-5 h-5', bm ? 'fill-primary text-primary' : 'text-muted-foreground')} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex-shrink-0 flex-row justify-end gap-2 px-4 py-3 border-t border-border bg-background">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={handleStart} disabled={starting}>
            {starting ? 'Starting…' : 'Start Halaqa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
