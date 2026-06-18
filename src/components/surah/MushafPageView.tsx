import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { fetchMushafPage, MushafPageData, MushafWord } from '@/lib/mushafPageData';
import { ensureMushafFont, mushafFontFamily } from '@/lib/mushafFont';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import MushafAyahSheet from './MushafAyahSheet';
import surahBannerImg from '@/assets/mushaf-surah-banner.png';
import bismillahBannerImg from '@/assets/mushaf-bismillah-banner.png';
import pageFrameImg from '@/assets/mushaf-page-frame.png';

interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
}

const TOTAL_PAGES = 604;

function hizbLabel(quarterIndex: number): { hizb: number; fraction: string } {
  const hizb = Math.ceil(quarterIndex / 4);
  const q = ((quarterIndex - 1) % 4) + 1;
  const frac = ['', '¼ ', '½ ', '¾ '][q - 1];
  return { hizb, fraction: frac };
}

function toArabicIndic(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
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

  const swipe = useSwipeGesture({ onSwipeLeft: goNext, onSwipeRight: goPrev, threshold: 50 });

  const fontFamily = mushafFontFamily(page);

  const slots = useMemo<RenderSlot[]>(() => {
    if (!data) return [];
    const byLine = new Map<number, MushafWord[]>();
    data.lines.forEach((l) => byLine.set(l.lineNumber, l.words));

    const firstLineBySurah = new Map<number, number>();
    for (const line of data.lines) {
      for (const w of line.words) {
        const [s, a] = w.verseKey.split(':').map(Number);
        if (a === 1 && !firstLineBySurah.has(s)) firstLineBySurah.set(s, line.lineNumber);
      }
    }

    const bannerSlots = new Map<number, number>();
    const bismillahSlots = new Set<number>();
    firstLineBySurah.forEach((firstLine, surah) => {
      if (surah === 1) return;
      const hasBismillah = surah !== 9;
      if (firstLine >= 3) {
        bannerSlots.set(firstLine - 2, surah);
        if (hasBismillah) bismillahSlots.add(firstLine - 1);
      } else if (firstLine === 2) {
        if (hasBismillah) bismillahSlots.add(1);
      }
    });

    const out: RenderSlot[] = [];
    for (let ln = 1; ln <= 15; ln++) {
      if (bannerSlots.has(ln)) out.push({ kind: 'banner', lineNumber: ln, surahNumber: bannerSlots.get(ln)! });
      else if (bismillahSlots.has(ln)) out.push({ kind: 'bismillah', lineNumber: ln });
      else if (byLine.has(ln)) out.push({ kind: 'words', lineNumber: ln, words: byLine.get(ln)! });
      else out.push({ kind: 'empty', lineNumber: ln });
    }
    return out;
  }, [data]);

  const headerSurah = data?.surahsOnPage[0];
  const headerSurahName = headerSurah ? (surahMap.get(headerSurah)?.name ?? '') : '';
  const juz = data?.juz ?? 0;
  const hizbInfo = data?.hizb ? hizbLabel(data.hizb) : null;

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col"
      style={{ backgroundColor: 'hsl(var(--app-bg, var(--background)))' }}
      onClick={() => setShowChrome((v) => !v)}
    >
      {/* Top header — Arabic, juz right / surah left */}
      <div
        dir="rtl"
        className={cn(
          "flex items-center justify-between px-5 pt-3 pb-1 shrink-0 transition-opacity duration-200",
          showChrome ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
      >
        <div className="font-dua text-[14px] text-muted-foreground">
          {juz ? `الجزء ${toArabicIndic(juz)}` : ''}
          {hizbInfo ? ` · ${hizbInfo.fraction}الحزب ${toArabicIndic(hizbInfo.hizb)}` : ''}
        </div>
        <div className="font-dua text-[15px] text-foreground">
          {headerSurah ? `سُورَةُ ${headerSurahName}` : ''}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onExit(); }}
          className="p-1 text-muted-foreground hover:text-foreground"
          aria-label="Exit mushaf view"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Page body — bordered card with ornate frame */}
      <div className="flex-1 overflow-hidden px-2 py-2 relative flex items-center justify-center" {...swipe}>
        <div
          className="relative mx-auto"
          style={{
            width: '100%',
            maxWidth: 560,
            aspectRatio: '2 / 3',
            backgroundColor: '#f5ecd4',
            boxShadow: '0 10px 40px rgba(0,0,0,0.45)',
          }}
        >
          {/* Frame image overlay */}
          <img
            src={pageFrameImg}
            alt=""
            aria-hidden
            className="absolute inset-0 w-full h-full pointer-events-none select-none z-10"
            style={{ objectFit: 'fill' }}
            draggable={false}
          />
          {/* Inset content area sits within the frame's painted border */}
          <div
            className="absolute"
            style={{ top: '9%', bottom: '9%', left: '10%', right: '10%' }}
          >
            {loading || !data ? (
              <div className="flex justify-center items-center h-full">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div
                dir="rtl"
                className={cn(
                  "h-full w-full flex flex-col transition-opacity duration-150",
                  fontReady ? "opacity-100" : "opacity-0"
                )}
                style={{
                  fontFamily: `'${fontFamily}', serif`,
                  color: '#2a1a05',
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
          </div>
        </div>

        {/* Invisible tap zones for navigation */}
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

      {/* Bottom: Arabic-Indic page number centered */}
      <div
        className={cn(
          "px-5 pb-3 pt-1 shrink-0 text-center font-dua text-[14px] text-muted-foreground transition-opacity duration-200",
          showChrome ? "opacity-100" : "opacity-0"
        )}
      >
        {toArabicIndic(page)}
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
  if (slot.kind === 'empty') return <div style={{ flex: '1 1 0', minHeight: 0 }} />;

  if (slot.kind === 'banner') {
    const surah = surahMap.get(slot.surahNumber!);
    return (
      <div style={{ flex: '2 1 0', minHeight: 0 }} className="flex items-center justify-center my-0.5">
        <OrnateBanner
          img={surahBannerImg}
          text={`سُورَةُ ${surah?.name ?? ''}`}
          textColor="#5a3a10"
          textSize="clamp(0.9rem, 3.8vw, 1.25rem)"
          textClassName="font-dua font-semibold"
        />
      </div>
    );
  }

  if (slot.kind === 'bismillah') {
    return (
      <div style={{ flex: '1.4 1 0', minHeight: 0 }} className="flex items-center justify-center">
        <OrnateBanner
          img={bismillahBannerImg}
          text="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"
          textColor="#3a2608"
          textSize="clamp(0.75rem, 3.2vw, 1rem)"
          textClassName="font-dua"
        />
      </div>
    );
  }

  // Mushaf line — words spread edge-to-edge so the row spans the full line width.
  return (
    <div
      style={{ flex: '1 1 0', minHeight: 0 }}
      className="flex items-center w-full"
    >
      <div
        dir="rtl"
        className="w-full flex items-baseline"
        style={{
          justifyContent: 'space-between',
          fontSize: 'clamp(1rem, 4.2vw, 1.55rem)',
          lineHeight: 1,
          letterSpacing: 0,
        }}
      >
        {slot.words!.map((w, i) => (
          <span
            key={`${w.verseKey}-${w.position}-${i}`}
            onClick={(e) => { e.stopPropagation(); onSelect(w.verseKey); }}
            className={cn(
              "cursor-pointer transition-colors rounded",
              selectedVerse === w.verseKey && "bg-primary/15"
            )}
            style={{ whiteSpace: 'nowrap' }}
          >
            {w.code}
          </span>
        ))}
      </div>
    </div>
  );
};

interface OrnateBannerProps {
  img: string;
  text: string;
  textColor: string;
  textSize: string;
  textClassName?: string;
}

const OrnateBanner: React.FC<OrnateBannerProps> = ({ img, text, textColor, textSize, textClassName }) => (
  <div className="relative w-full max-w-[520px] mx-auto">
    <img
      src={img}
      alt=""
      loading="lazy"
      className="w-full h-auto block select-none pointer-events-none"
      draggable={false}
    />
    <div className="absolute inset-0 flex items-center justify-center px-[28%] text-center">
      <span
        className={cn("leading-none", textClassName)}
        style={{ color: textColor, fontSize: textSize, letterSpacing: '0.01em' }}
      >
        {text}
      </span>
    </div>
  </div>
);

export default MushafPageView;
