import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, X, ChevronLeft, ChevronRight, Palette } from 'lucide-react';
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

type MushafVariant = 'classic' | 'madani' | 'tajweed';

const VARIANT_ORDER: MushafVariant[] = ['classic', 'madani', 'tajweed'];

const pageUrl = (n: number, variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed':
      return `https://cdn.jsdelivr.net/gh/Imomzoda8/tajweed-quran-images@main/page_${String(n).padStart(3, '0')}.jpg`;
    case 'madani':
      return `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/hafs-wasat/${n}.jpg`;
    case 'classic':
    default:
      return `https://cdn.jsdelivr.net/gh/Five-Prayers/quran-pages@main/quran_pages/${n}.png`;
  }
};

// Native pixel aspect ratios per source.
const aspectRatioFor = (variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed': return '861 / 1317';
    case 'madani': return '807 / 1205';
    case 'classic':
    default: return '1280 / 2071';
  }
};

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

  const [variant, setVariant] = useState<MushafVariant>(() => {
    const saved = localStorage.getItem('mushaf-variant');
    if (saved === 'classic' || saved === 'madani' || saved === 'tajweed') return saved;
    return 'classic';
  });

  useEffect(() => { localStorage.setItem('mushaf-variant', variant); }, [variant]);

  // Preload neighbor images + layouts
  useEffect(() => {
    [page - 1, page + 1].forEach((p) => {
      if (p >= 1 && p <= TOTAL_PAGES) {
        const img = new Image();
        img.src = pageUrl(p, variant);
        fetchLayout(p);
      }
    });
  }, [page, variant]);

  useEffect(() => { setLoaded(false); }, [page, variant]);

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
  // Calibrated against GovarJabbar PNGs (2600x4206): line centers run
  // ~3.9% to ~94.4%, slot height ~6.45%, top margin ~0.7%.
  const lineBands = useMemo(() => {
    if (!layout) return [] as Array<{ top: number; height: number; verseKey: string | null }>;
    const TOP_PCT = 0.7;
    const SLOT_H = 6.45;
    const SLOTS = 15;
    return layout.lines
      .filter((l) => l.type === 'text' && l.words && l.words.length > 0)
      .map((l) => {
        const idx = Math.max(1, Math.min(SLOTS, l.line)) - 1;
        const firstLoc = l.words![0].location.split(':');
        const verseKey = `${firstLoc[0]}:${firstLoc[1]}`;
        return { top: TOP_PCT + idx * SLOT_H, height: SLOT_H, verseKey };
      });
  }, [layout]);

  return (
    <div className="fixed inset-0 z-[200] bg-[#fbf5e6] overflow-hidden">
      {/* Page area — fills the entire viewport width */}
      <div className="absolute inset-0 flex items-center justify-center" {...swipe}>
        {!loaded && <Loader2 className="w-7 h-7 animate-spin text-foreground/50 absolute z-10" />}

        <div
          className="relative w-full bg-[#fbf5e6]"
          style={{ aspectRatio: aspectRatioFor(variant) }}
        >
          <img
            key={`${variant}-${page}`}
            src={pageUrl(page, variant)}
            alt={`Mushaf page ${page}`}
            onLoad={() => setLoaded(true)}
            className={cn(
              'absolute inset-0 w-full h-full object-fill select-none transition-opacity duration-200',
              loaded ? 'opacity-100' : 'opacity-0'
            )}
            draggable={false}
          />

          {/* Clickable line bands for ayah tap — classic B&W variant only */}
          {loaded && variant === 'classic' && lineBands.map((b, i) => (
            <button
              key={i}
              onClick={(e) => {
                e.stopPropagation();
                if (b.verseKey) setSelectedVerse(b.verseKey);
              }}
              aria-label={`Open ayah ${b.verseKey}`}
              className="absolute left-0 right-0 active:bg-amber-400/25 transition-colors"
              style={{ top: `${b.top}%`, height: `${b.height}%` }}
            />
          ))}

          {/* Center tap zone to toggle chrome */}
          <button
            onClick={() => setShowChrome((v) => !v)}
            className="absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[6%] opacity-0"
            aria-label="Toggle controls"
          />
        </div>

        {/* Edge nav zones */}
        <button
          aria-label="Next page"
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className="absolute left-0 top-0 bottom-0 w-[10%] opacity-0"
        />
        <button
          aria-label="Previous page"
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className="absolute right-0 top-0 bottom-0 w-[10%] opacity-0"
        />
      </div>

      {/* Top chrome overlay */}
      <div
        dir="rtl"
        className={cn(
          'absolute top-0 left-0 right-0 flex items-center justify-between px-5 pt-3 pb-4 transition-opacity duration-200 z-20',
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        style={{ background: 'linear-gradient(to bottom, rgba(245,236,212,0.95), rgba(245,236,212,0))' }}
      >
        <button
          onClick={onExit}
          className="p-1 text-foreground/80 hover:text-foreground"
          aria-label="Exit mushaf view"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="font-dua text-[15px] text-foreground">
          {surahName ? `سُورَةُ ${surahName}` : ''}
        </div>
        <button
          onClick={() => setVariant((v) => {
            const i = VARIANT_ORDER.indexOf(v);
            return VARIANT_ORDER[(i + 1) % VARIANT_ORDER.length];
          })}
          className={cn(
            'p-1 transition-colors',
            variant === 'tajweed' ? 'text-primary' : 'text-foreground/80 hover:text-foreground'
          )}
          aria-label={`Mushaf style: ${variant}. Tap to cycle.`}
        >
          <Palette className="w-5 h-5" />
        </button>
      </div>

      {/* Chevrons */}
      <div
        className={cn(
          'absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-2 pointer-events-none transition-opacity duration-200 z-20',
          showChrome ? 'opacity-100' : 'opacity-0'
        )}
      >
        <button
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          disabled={page >= TOTAL_PAGES}
          className="pointer-events-auto p-2 rounded-full bg-black/30 text-white/90 disabled:opacity-30"
          aria-label="Next page"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          disabled={page <= 1}
          className="pointer-events-auto p-2 rounded-full bg-black/30 text-white/90 disabled:opacity-30"
          aria-label="Previous page"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom: page number */}
      <div
        className={cn(
          'absolute bottom-0 left-0 right-0 px-5 pb-3 pt-6 text-center font-dua text-[14px] text-foreground/70 transition-opacity duration-200 z-20',
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        style={{ background: 'linear-gradient(to top, rgba(245,236,212,0.95), rgba(245,236,212,0))' }}
      >
        {toArabicIndic(page)} · {page} / {TOTAL_PAGES}
      </div>

      <MushafAyahSheet verseKey={selectedVerse} onClose={() => setSelectedVerse(null)} />
    </div>
  );
};

export default MushafPageView;
