import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { fetchMushafPage, MushafPageData, MushafWord } from '@/lib/mushafPageData';
import { ensureMushafFont, mushafFontFamily } from '@/lib/mushafFont';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import MushafAyahSheet from './MushafAyahSheet';

interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
}

const TOTAL_PAGES = 604;

// Hizb fractions: each juz = 2 hizbs = 8 quarters.
function hizbLabel(quarterIndex: number): { hizb: number; fraction: string } {
  // quarterIndex is 1-based hizb quarter (1..240)
  const hizb = Math.ceil(quarterIndex / 4);
  const q = ((quarterIndex - 1) % 4) + 1;
  const frac = ['', '¼ ', '½ ', '¾ '][q - 1];
  return { hizb, fraction: frac };
}

interface RenderSlot {
  kind: 'words' | 'banner' | 'bismillah' | 'empty';
  lineNumber: number;
  words?: MushafWord[];
  surahNumber?: number;
}

const MushafPageView: React.FC<MushafPageViewProps> = ({ initialPage, onExit }) => {
  const [page, setPage] = useState(initialPage);
  const [data, setData] = useState<MushafPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fontReady, setFontReady] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<string | null>(null);
  const [showChrome, setShowChrome] = useState(true);

  useEffect(() => {
    if (page > 1) { fetchMushafPage(page - 1).catch(() => {}); ensureMushafFont(page - 1).catch(() => {}); }
    if (page < TOTAL_PAGES) { fetchMushafPage(page + 1).catch(() => {}); ensureMushafFont(page + 1).catch(() => {}); }
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setFontReady(false); setData(null);
    Promise.all([fetchMushafPage(page), ensureMushafFont(page)])
      .then(([d]) => { if (cancelled) return; setData(d); setFontReady(true); setLoading(false); })
      .catch(() => { if (cancelled) return; setLoading(false); });
    return () => { cancelled = true; };
  }, [page]);

  const goPrev = useCallback(() => {
    if (page <= 1) return;
    triggerHaptic('light');
    setPage((p) => Math.max(1, p - 1));
  }, [page]);

  const goNext = useCallback(() => {
    if (page >= TOTAL_PAGES) return;
    triggerHaptic('light');
    setPage((p) => Math.min(TOTAL_PAGES, p + 1));
  }, [page]);

  // Mushaf reads RTL → swipe-left advances, swipe-right goes back.
  const swipe = useSwipeGesture({ onSwipeLeft: goNext, onSwipeRight: goPrev, threshold: 50 });

  const fontFamily = mushafFontFamily(page);

  // Build 15 render slots, injecting surah banner + bismillah where new surahs begin.
  const slots = useMemo<RenderSlot[]>(() => {
    if (!data) return [];
    const byLine = new Map<number, MushafWord[]>();
    data.lines.forEach((l) => byLine.set(l.lineNumber, l.words));

    // Determine first line of each surah appearing on this page.
    const firstLineBySurah = new Map<number, number>();
    for (const line of data.lines) {
      for (const w of line.words) {
        const [s, a] = w.verseKey.split(':').map(Number);
        if (a === 1 && !firstLineBySurah.has(s)) {
          firstLineBySurah.set(s, line.lineNumber);
        }
      }
    }

    const bannerSlots = new Map<number, number>(); // lineNumber → surahNumber
    const bismillahSlots = new Set<number>();
    firstLineBySurah.forEach((firstLine, surah) => {
      // Surah 1 and 9 do not get a bismillah line; surah 1 also no separate banner needed mid-flow.
      if (surah === 1) return;
      const hasBismillah = surah !== 9;
      if (firstLine >= 3) {
        bannerSlots.set(firstLine - 2, surah);
        if (hasBismillah) bismillahSlots.add(firstLine - 1);
      } else if (firstLine === 2) {
        if (hasBismillah) bismillahSlots.add(1);
      } else if (firstLine === 1) {
        // No room; skip injection.
      }
    });

    const out: RenderSlot[] = [];
    for (let ln = 1; ln <= 15; ln++) {
      if (bannerSlots.has(ln)) {
        out.push({ kind: 'banner', lineNumber: ln, surahNumber: bannerSlots.get(ln)! });
      } else if (bismillahSlots.has(ln)) {
        out.push({ kind: 'bismillah', lineNumber: ln });
      } else if (byLine.has(ln)) {
        out.push({ kind: 'words', lineNumber: ln, words: byLine.get(ln)! });
      } else {
        out.push({ kind: 'empty', lineNumber: ln });
      }
    }
    return out;
  }, [data]);

  // Primary surah for header = first surah on page.
  const headerSurah = data?.surahsOnPage[0];
  const headerSurahName = headerSurah ? (surahMap.get(headerSurah)?.englishName ?? `Surah ${headerSurah}`) : '';
  const juz = data?.juz ?? 0;
  const hizbInfo = data?.hizb ? hizbLabel(data.hizb) : null;

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col"
      style={{ backgroundColor: 'hsl(var(--app-bg, var(--background)))' }}
      onClick={() => setShowChrome((v) => !v)}
    >
      {/* Top header */}
      <div
        className={cn(
          "flex items-center justify-between px-5 pt-3 pb-2 shrink-0 transition-opacity duration-200",
          showChrome ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
      >
        <button
          onClick={(e) => { e.stopPropagation(); onExit(); }}
          className="p-1 -ml-1 text-muted-foreground hover:text-foreground"
          aria-label="Exit mushaf view"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="text-[13px] font-medium text-muted-foreground tracking-wide">
          {headerSurah ? `Surah ${headerSurahName}` : ''}
        </div>
        <div className="text-[13px] font-medium text-muted-foreground tracking-wide tabular-nums">
          {juz ? `Juz ${juz}` : ''}{hizbInfo ? `, ${hizbInfo.fraction}Hizb ${hizbInfo.hizb}` : ''}
        </div>
      </div>

      {/* Page body */}
      <div className="flex-1 overflow-hidden px-5 py-2 relative" {...swipe}>
        {loading || !data ? (
          <div className="flex justify-center items-center h-full">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div
            dir="rtl"
            className={cn(
              "h-full w-full flex flex-col justify-between transition-opacity duration-150",
              fontReady ? "opacity-100" : "opacity-0"
            )}
            style={{
              fontFamily: `'${fontFamily}', serif`,
              color: 'hsl(var(--foreground))',
            }}
          >
            {slots.map((slot, idx) => (
              <MushafLineSlot
                key={idx}
                slot={slot}
                selectedVerse={selectedVerse}
                onSelect={(vk) => { triggerHaptic('light'); setSelectedVerse(vk); }}
              />
            ))}
          </div>
        )}

        {/* Invisible tap zones for navigation when chrome hidden */}
        <button
          aria-label="Next page"
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className="absolute left-0 top-0 bottom-0 w-12 opacity-0"
        />
        <button
          aria-label="Previous page"
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className="absolute right-0 top-0 bottom-0 w-12 opacity-0"
        />
      </div>

      {/* Bottom: page number */}
      <div
        className={cn(
          "px-5 pb-3 pt-1 shrink-0 text-[12px] text-muted-foreground tabular-nums transition-opacity duration-200",
          showChrome ? "opacity-100" : "opacity-0"
        )}
      >
        {page}
      </div>

      <MushafAyahSheet verseKey={selectedVerse} onClose={() => setSelectedVerse(null)} />
    </div>
  );
};

interface SlotProps {
  slot: RenderSlot;
  selectedVerse: string | null;
  onSelect: (vk: string) => void;
}

const MushafLineSlot: React.FC<SlotProps> = ({ slot, selectedVerse, onSelect }) => {
  if (slot.kind === 'empty') {
    return <div className="flex-1" />;
  }
  if (slot.kind === 'banner') {
    const surah = surahMap.get(slot.surahNumber!);
    return (
      <div className="flex-1 flex items-center justify-center my-1">
        <SurahBanner name={surah?.name ?? ''} />
      </div>
    );
  }
  if (slot.kind === 'bismillah') {
    return (
      <div
        className="flex-1 flex items-center justify-center text-center"
        style={{ fontSize: 'clamp(1.3rem, 4.8vw, 1.8rem)' }}
      >
        <span className="font-dua">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
      </div>
    );
  }
  // words line
  return (
    <div
      className="flex-1 flex items-center w-full justify-between"
      style={{
        fontSize: 'clamp(1.4rem, 5.2vw, 1.9rem)',
        lineHeight: 1.1,
      }}
    >
      {slot.words!.map((w, i) => (
        <span
          key={`${w.verseKey}-${w.position}-${i}`}
          onClick={(e) => { e.stopPropagation(); onSelect(w.verseKey); }}
          className={cn(
            "cursor-pointer transition-colors px-0.5 rounded",
            selectedVerse === w.verseKey && "bg-primary/15"
          )}
        >
          {w.code}
        </span>
      ))}
    </div>
  );
};

const SurahBanner: React.FC<{ name: string }> = ({ name }) => {
  const color = 'hsl(var(--primary))';
  return (
    <div
      className="w-full flex items-center gap-2 px-1 py-2 rounded-md"
      style={{
        border: `1.5px solid ${color}`,
        boxShadow: `inset 0 0 0 3px hsl(var(--background)), inset 0 0 0 4px ${color}`,
      }}
    >
      <Ornament color={color} />
      <div
        className="flex-1 text-center font-dua font-semibold"
        style={{ color, fontSize: 'clamp(1rem, 4vw, 1.3rem)', letterSpacing: '0.02em' }}
      >
        سُورَةُ {name}
      </div>
      <Ornament color={color} flip />
    </div>
  );
};

const Ornament: React.FC<{ color: string; flip?: boolean }> = ({ color, flip }) => (
  <svg
    width="48"
    height="20"
    viewBox="0 0 48 20"
    fill="none"
    style={{ transform: flip ? 'scaleX(-1)' : undefined, flexShrink: 0 }}
    aria-hidden
  >
    <path
      d="M2 10 Q 8 2 14 10 T 26 10 T 38 10 T 46 10"
      stroke={color}
      strokeWidth="1.2"
      fill="none"
    />
    <circle cx="8" cy="10" r="2" fill={color} opacity="0.6" />
    <circle cx="20" cy="10" r="1.5" fill={color} opacity="0.5" />
    <circle cx="32" cy="10" r="1.5" fill={color} opacity="0.5" />
    <circle cx="44" cy="10" r="2" fill={color} opacity="0.6" />
  </svg>
);

export default MushafPageView;
