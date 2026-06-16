import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { fetchMushafPage, MushafPageData } from '@/lib/mushafPageData';
import { ensureMushafFont, mushafFontFamily } from '@/lib/mushafFont';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import MushafAyahSheet from './MushafAyahSheet';

interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
}

const TOTAL_PAGES = 604;

const MushafPageView: React.FC<MushafPageViewProps> = ({ initialPage, onExit }) => {
  const [page, setPage] = useState(initialPage);
  const [data, setData] = useState<MushafPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fontReady, setFontReady] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<string | null>(null);

  // Preload next/prev font + data in background
  useEffect(() => {
    if (page > 1) {
      fetchMushafPage(page - 1).catch(() => {});
      ensureMushafFont(page - 1).catch(() => {});
    }
    if (page < TOTAL_PAGES) {
      fetchMushafPage(page + 1).catch(() => {});
      ensureMushafFont(page + 1).catch(() => {});
    }
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFontReady(false);
    setData(null);

    Promise.all([fetchMushafPage(page), ensureMushafFont(page)])
      .then(([d]) => {
        if (cancelled) return;
        setData(d);
        setFontReady(true);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [page]);

  const goPrev = useCallback(() => {
    if (page <= 1) return;
    triggerHaptic('light');
    setPage((p) => Math.max(1, p - 1));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  const goNext = useCallback(() => {
    if (page >= TOTAL_PAGES) return;
    triggerHaptic('light');
    setPage((p) => Math.min(TOTAL_PAGES, p + 1));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  // Mushaf books read right-to-left → swipe-left advances, swipe-right goes back.
  const swipe = useSwipeGesture({
    onSwipeLeft: goNext,
    onSwipeRight: goPrev,
    threshold: 50,
  });

  const fontFamily = mushafFontFamily(page);
  const surahTitle = useMemo(() => {
    if (!data || !data.surahsOnPage.length) return '';
    return data.surahsOnPage
      .map((n) => surahMap.get(n)?.englishName ?? `Surah ${n}`)
      .join(' • ');
  }, [data]);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-app">
      {/* Top chrome */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <Button variant="ghost" size="icon" onClick={onExit} aria-label="Exit mushaf view">
          <X className="w-5 h-5" />
        </Button>
        <div className="flex flex-col items-center text-center">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Page {page} {data?.juz ? `· Juz ${data.juz}` : ''}
          </span>
          {surahTitle && (
            <span className="text-xs text-foreground/80 truncate max-w-[60vw]">{surahTitle}</span>
          )}
        </div>
        <div className="w-9" />
      </div>

      {/* Page body */}
      <div
        className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4"
        {...swipe}
      >
        <div
          dir="rtl"
          className={cn(
            "max-w-lg mx-auto rounded-2xl px-4 py-6 transition-opacity duration-150",
            fontReady ? "opacity-100" : "opacity-0"
          )}
          style={{
            backgroundColor: 'hsl(var(--card) / 0.55)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            minHeight: 'calc(100vh - 200px)',
          }}
        >
          {loading || !data ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {data.lines.map((line) => (
                <div
                  key={line.lineNumber}
                  className={cn(
                    "flex items-baseline w-full",
                    line.isCentered ? "justify-center gap-1" : "justify-between"
                  )}
                  style={{
                    fontFamily: `'${fontFamily}', serif`,
                    fontSize: 'clamp(1.4rem, 5vw, 1.9rem)',
                    lineHeight: 2.2,
                    color: 'hsl(var(--foreground))',
                    direction: 'rtl',
                  }}
                >
                  {line.words.map((w, i) => (
                    <span
                      key={`${w.verseKey}-${w.position}-${i}`}
                      data-verse-key={w.verseKey}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        setSelectedVerse(w.verseKey);
                      }}
                      className={cn(
                        "cursor-pointer transition-colors px-0.5 rounded",
                        selectedVerse === w.verseKey && "bg-primary/15"
                      )}
                    >
                      {w.code}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom nav */}
      <div className="flex items-center justify-between px-6 py-4 shrink-0 gap-3">
        <Button
          variant="secondary"
          size="icon"
          onClick={goNext}
          disabled={page >= TOTAL_PAGES}
          className="!opacity-100"
          aria-label="Next page"
        >
          <ChevronLeft className="w-5 h-5" />
        </Button>
        <div className="text-xs text-muted-foreground tabular-nums">
          {page} / {TOTAL_PAGES}
        </div>
        <Button
          variant="secondary"
          size="icon"
          onClick={goPrev}
          disabled={page <= 1}
          className="!opacity-100"
          aria-label="Previous page"
        >
          <ChevronRight className="w-5 h-5" />
        </Button>
      </div>

      <MushafAyahSheet
        verseKey={selectedVerse}
        onClose={() => setSelectedVerse(null)}
      />
    </div>
  );
};

export default MushafPageView;
