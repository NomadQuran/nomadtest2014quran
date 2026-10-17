import React, { useEffect, useState } from 'react';
import AyahCard from '@/components/surah/AyahCard';
import { Button } from '@/components/ui/button';
import { surahMap } from '@/data/surahs';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { buildTajweedForSurah, ensureColrv2TajweedForSurah } from '@/lib/tajweedOverlay';

interface Props {
  surah: number;
  ayah: number;
  phase: 'listening' | 'turn' | 'idle';
  secondsLeft: number;
  hidden: boolean;
  onToggleHidden: () => void;
}

interface Row { plain: string; tajweed?: string; translation: string; transliteration: string }

/** Flashcard-style recite-along card that reuses the app's AyahCard. */
const ReciteAlongCard: React.FC<Props> = ({ surah, ayah, phase, secondsLeft, hidden, onToggleHidden }) => {
  const { selectedEdition, useTajweed, showTranslation, showTransliteration, arabicFontSize, tajweedFontSize, tajweedColorMode, updateProgress } = useQuran();
  const { fetchSurah } = useQuranData();
  const [rows, setRows] = useState<Map<number, Row>>(new Map());

  useEffect(() => {
    let alive = true;
    setRows(new Map());
    const lang = selectedEdition?.languageCode || 'en';
    fetchSurah(surah, false, lang, selectedEdition, { skipTransliteration: false }).then(async (data) => {
      if (!alive || !data) return;
      const tr = new Map(data.translation.map(a => [a.numberInSurah, a.text] as const));
      const tl = new Map(data.transliteration.map(a => [a.numberInSurah, a.text] as const));
      const m = new Map<number, Row>(data.arabic.map(a => [a.numberInSurah, { plain: a.text, translation: tr.get(a.numberInSurah) || '', transliteration: tl.get(a.numberInSurah) || '' }]));
      setRows(m);
      if (useTajweed) {
        const dark = tajweedColorMode === 'dark';
        const tj = await buildTajweedForSurah(surah, data.arabic.map(a => ({ verse: a.numberInSurah, text: a.text })), { loadFonts: dark ? 'none' : 'await' });
        if (dark) await ensureColrv2TajweedForSurah(surah, { loadFonts: 'await' });
        if (!alive || tj.size === 0) return;
        setRows(prev => { const n = new Map(prev); tj.forEach((html, k) => { const r = n.get(k); if (r) n.set(k, { ...r, tajweed: html }); }); return n; });
      }
    });
    return () => { alive = false; };
  }, [surah, selectedEdition, fetchSurah, useTajweed, tajweedColorMode]);

  const row = rows.get(ayah);
  const isTajweed = !!(useTajweed && row?.tajweed);
  const name = surahMap.get(surah)?.englishName ?? '';
  const status = phase === 'turn'
    ? <span className="rounded-full bg-primary/20 text-primary px-3 py-1 text-xs font-semibold animate-pulse">Your turn · {Math.max(0, Math.ceil(secondsLeft))}s</span>
    : phase === 'listening'
      ? <span className="rounded-full bg-muted/40 text-muted-foreground px-3 py-1 text-xs">Listening…</span>
      : <span className="rounded-full bg-muted/40 text-muted-foreground px-3 py-1 text-xs">Paused</span>;

  const header = (
    <div className="flex items-center justify-between mb-2 px-1">
      <span className="text-sm text-muted-foreground">{name} : {ayah}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-pressed={hidden}
        onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
        className="rounded-full border border-border/50 bg-background/40 backdrop-blur-md px-3 text-xs font-semibold"
      >
        {hidden ? 'Show' : 'Hide'}
      </Button>
    </div>
  );

  return (
    <div className="w-full mb-4">
      {header}
      <div style={{ perspective: '1000px' }}>
        <div
          className="relative w-full transition-transform duration-500 motion-reduce:transition-none cursor-pointer"
          onClick={onToggleHidden}
          style={{ transformStyle: 'preserve-3d', transform: hidden ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          <div aria-hidden={hidden} className="min-h-[280px]" style={{ backfaceVisibility: 'hidden' }}>
            {row ? (
              <AyahCard
                key={`${surah}-${ayah}`}
                surahNumber={surah}
                ayahNumber={ayah}
                arabicText={isTajweed ? (row.tajweed ?? row.plain) : row.plain}
                translation={row.translation}
                transliteration={row.transliteration}
                isTajweed={isTajweed}
                index={0}
                skipAnimation
                showTransliteration={showTransliteration}
                showTranslation={showTranslation}
                useTajweed={useTajweed}
                tajweedColorMode={tajweedColorMode}
                arabicFontSize={arabicFontSize}
                tajweedFontSize={tajweedFontSize}
                onUpdateProgress={updateProgress}
                isThisPlaying={false}
                isThisLoading={false}
                isCurrentAyah={false}
                onPlayAyah={async () => {}}
                onStopAudio={() => {}}
                hideActions
              />
            ) : (
              <div className="card-frosted rounded-2xl min-h-[220px] flex items-center justify-center">
                <span className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
          <div
            aria-hidden={!hidden}
            className="absolute inset-0 card-frosted rounded-2xl border border-border/40 flex items-center justify-center"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <p className="text-sm text-muted-foreground">Recite from memory</p>
          </div>
        </div>
      </div>
      <div className="flex justify-center mt-3">{status}</div>
    </div>
  );
};

export default ReciteAlongCard;
