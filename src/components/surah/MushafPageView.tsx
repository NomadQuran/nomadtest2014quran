import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import MushafAyahSheet from './MushafAyahSheet';

interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
}

const TOTAL_PAGES = 604;

const pageUrl = (n: number) =>
  `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${String(n).padStart(3, '0')}.png`;

const layoutUrl = (n: number) =>
  `https://raw.githubusercontent.com/zonetecde/mushaf-layout/main/mushaf/page-${String(n).padStart(3, '0')}.json`;

interface LayoutWord { location: string; word: string }
interface LayoutLine {
  line: number;
  type: 'surah-header' | 'basmala' | 'text';
  text?: string;
  verseRange?: string;
  words?: LayoutWord[];
}
interface PageLayout { page: number; lines: LayoutLine[] }

const layoutCache = new Map<number, PageLayout>();
async function fetchLayout(page: number): Promise<PageLayout | null> {
  if (layoutCache.has(page)) return layoutCache.get(page)!;
  try {
    const r = await fetch(layoutUrl(page));
    if (!r.ok) return null;
    const j = (await r.json()) as PageLayout;
    layoutCache.set(page, j);
    return j;
  } catch {
    return null;
  }
}

function toArabicIndic(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

const SURAH_FIRST_PAGE: Record<number, number> = {
  1:1,2:2,3:50,4:77,5:106,6:128,7:151,8:177,9:187,10:208,11:221,12:235,13:249,14:255,15:262,
  16:267,17:282,18:293,19:305,20:312,21:322,22:332,23:342,24:350,25:359,26:367,27:377,28:385,
  29:396,30:404,31:411,32:415,33:418,34:428,35:434,36:440,37:446,38:453,39:458,40:467,41:477,
  42:483,43:489,44:496,45:499,46:502,47:507,48:511,49:515,50:518,51:520,52:523,53:526,54:528,
  55:531,56:534,57:537,58:542,59:545,60:549,61:551,62:553,63:554,64:556,65:558,66:560,67:562,
  68:564,69:566,70:568,71:570,72:572,73:574,74:575,75:577,76:578,77:580,78:582,79:583,80:585,
  81:586,82:587,83:587,84:589,85:590,86:591,87:591,88:592,89:593,90:594,91:595,92:595,93:596,
  94:596,95:597,96:597,97:598,98:598,99:599,100:599,101:600,102:600,103:601,104:601,105:601,
  106:602,107:602,108:602,109:603,110:603,111:603,112:604,113:604,114:604,
};

function surahForPage(page: number): number {
  let result = 1;
  for (let s = 1; s <= 114; s++) {
    if (SURAH_FIRST_PAGE[s] <= page) result = s;
    else break;
  }
  return result;
}

const MushafPageView: React.FC<MushafPageViewProps> = ({ initialPage, onExit }) => {
  const [page, setPage] = useState(initialPage);
  const [showChrome, setShowChrome] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [layout, setLayout] = useState<PageLayout | null>(null);
  const [selectedVerse, setSelectedVerse] = useState<string | null>(null);

  // Preload neighbor images + layouts
  useEffect(() => {
    [page - 1, page + 1].forEach((p) => {
      if (p >= 1 && p <= TOTAL_PAGES) {
        const img = new Image();
        img.src = pageUrl(p);
        fetchLayout(p);
      }
    });
  }, [page]);

  useEffect(() => { setLoaded(false); }, [page]);

  useEffect(() => {
    let cancelled = false;
    setLayout(null);
    fetchLayout(page).then((l) => { if (!cancelled) setLayout(l); });
    return () => { cancelled = true; };
  }, [page]);

  const goPrev = useCallback(() => {
    setPage((p) => (p <= 1 ? p : (triggerHaptic('light'), p - 1)));
  }, []);
  const goNext = useCallback(() => {
    setPage((p) => (p >= TOTAL_PAGES ? p : (triggerHaptic('light'), p + 1)));
  }, []);

  const swipe = useSwipeGesture({ onSwipeLeft: goNext, onSwipeRight: goPrev, threshold: 50 });

  const surahNum = useMemo(() => surahForPage(page), [page]);
  const surahName = surahMap.get(surahNum)?.name ?? '';

  // Build per-line tap bands. The mushaf page has 15 vertical slots; the
  // JSON's `line` field is 1..15 and maps directly to those slots.
  const lineBands = useMemo(() => {
    if (!layout) return [] as Array<{ top: number; height: number; verseKey: string | null }>;
    const TOP_PCT = 4.5;     // empty margin above first line
    const BOTTOM_PCT = 4.5;  // empty margin below last line (above page number)
    const usable = 100 - TOP_PCT - BOTTOM_PCT;
    const SLOTS = 15;
    const h = usable / SLOTS;
    return layout.lines
      .filter((l) => l.type === 'text' && l.words && l.words.length > 0)
      .map((l) => {
        const idx = Math.max(1, Math.min(SLOTS, l.line)) - 1;
        const firstLoc = l.words![0].location.split(':');
        const verseKey = `${firstLoc[0]}:${firstLoc[1]}`;
        return { top: TOP_PCT + idx * h, height: h, verseKey };
      });
  }, [layout]);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-black">
      {/* Top chrome */}
      <div
        dir="rtl"
        className={cn(
          'flex items-center justify-between px-5 pt-3 pb-2 shrink-0 transition-opacity duration-200',
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)' }}
      >
        <button
          onClick={onExit}
          className="p-1 text-white/80 hover:text-white"
          aria-label="Exit mushaf view"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="font-dua text-[15px] text-white">
          {surahName ? `سُورَةُ ${surahName}` : ''}
        </div>
        <div className="w-7" />
      </div>

      {/* Page area */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden" {...swipe}>
        {!loaded && <Loader2 className="w-7 h-7 animate-spin text-white/60 absolute z-10" />}

        {/* White "paper" card so the dark glyph PNG is readable */}
        <div className="relative h-full max-h-full flex items-center">
          <div
            className="relative bg-[#fbf5e6] shadow-2xl"
            style={{ aspectRatio: '1280 / 2071', height: '100%', maxHeight: '100%' }}
          >
            <img
              key={page}
              src={pageUrl(page)}
              alt={`Mushaf page ${page}`}
              onLoad={() => setLoaded(true)}
              className={cn(
                'absolute inset-0 w-full h-full object-contain select-none transition-opacity duration-200',
                loaded ? 'opacity-100' : 'opacity-0'
              )}
              draggable={false}
            />

            {/* Clickable line bands for ayah tap */}
            {loaded && lineBands.map((b, i) => (
              <button
                key={i}
                onClick={(e) => {
                  e.stopPropagation();
                  if (b.verseKey) setSelectedVerse(b.verseKey);
                }}
                aria-label={`Open ayah ${b.verseKey}`}
                className="absolute left-0 right-0 active:bg-amber-300/30 transition-colors"
                style={{ top: `${b.top}%`, height: `${b.height}%` }}
              />
            ))}

            {/* Center tap zone to toggle chrome (covers margins / between lines visually) */}
            <button
              onClick={() => setShowChrome((v) => !v)}
              className="absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[6%] opacity-0"
              aria-label="Toggle controls"
            />
          </div>
        </div>

        {/* Edge nav zones */}
        <button
          aria-label="Next page"
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className="absolute left-0 top-0 bottom-0 w-[12%] opacity-0"
        />
        <button
          aria-label="Previous page"
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className="absolute right-0 top-0 bottom-0 w-[12%] opacity-0"
        />

        {/* Chevrons */}
        <div
          className={cn(
            'absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-2 pointer-events-none transition-opacity duration-200',
            showChrome ? 'opacity-100' : 'opacity-0'
          )}
        >
          <button
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            disabled={page >= TOTAL_PAGES}
            className="pointer-events-auto p-2 rounded-full bg-black/40 text-white/80 disabled:opacity-30"
            aria-label="Next page"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            disabled={page <= 1}
            className="pointer-events-auto p-2 rounded-full bg-black/40 text-white/80 disabled:opacity-30"
            aria-label="Previous page"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom: page number */}
      <div
        className={cn(
          'px-5 pb-3 pt-2 shrink-0 text-center font-dua text-[14px] text-white/70 transition-opacity duration-200',
          showChrome ? 'opacity-100' : 'opacity-0'
        )}
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.6), transparent)' }}
      >
        {toArabicIndic(page)} · {page} / {TOTAL_PAGES}
      </div>

      <MushafAyahSheet verseKey={selectedVerse} onClose={() => setSelectedVerse(null)} />
    </div>
  );
};

export default MushafPageView;
