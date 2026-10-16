import React, { useEffect, useState } from 'react';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';

interface Props {
  surah: number;
  ayah: number;
  phase: 'listening' | 'turn' | 'idle';
  secondsLeft: number;
  hidden: boolean;
  onToggleHidden: () => void;
}

const textCache = new Map<number, Map<number, string>>();

/** Flashcard-style ayah card for recite-along. Flips to hide the text. */
const ReciteAlongCard: React.FC<Props> = ({ surah, ayah, phase, secondsLeft, hidden, onToggleHidden }) => {
  const [text, setText] = useState<string>('');
  useEffect(() => {
    let alive = true;
    const cached = textCache.get(surah);
    if (cached) { setText(cached.get(ayah) ?? ''); return; }
    getKfgqpcSurah(surah).then(d => {
      if (!d) return;
      const m = new Map(d.chapter.map(v => [v.verse, v.text.replace(/[\s\u0660-\u0669\u06F0-\u06F9]+$/u, '')]));
      textCache.set(surah, m);
      if (alive) setText(m.get(ayah) ?? '');
    });
    return () => { alive = false; };
  }, [surah, ayah]);

  const name = surahMap.get(surah)?.englishName ?? '';
  const status = phase === 'turn'
    ? <span className="rounded-full bg-primary/20 text-primary px-3 py-1 text-xs font-semibold animate-pulse">Your turn · {Math.max(0, Math.ceil(secondsLeft))}s</span>
    : phase === 'listening'
      ? <span className="rounded-full bg-muted/40 text-muted-foreground px-3 py-1 text-xs">Listening…</span>
      : <span className="rounded-full bg-muted/40 text-muted-foreground px-3 py-1 text-xs">Paused</span>;

  const pill = (
    <button
      onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
      className="rounded-full border border-border/50 bg-background/40 backdrop-blur-md px-3 py-1 text-xs font-semibold"
    >
      {hidden ? 'Show' : 'Hide'}
    </button>
  );
  const header = (
    <div className="flex items-center justify-between mb-3">
      <span className="text-sm text-muted-foreground">{name} : {ayah}</span>
      {pill}
    </div>
  );

  return (
    <div className="w-full mb-4" style={{ perspective: '1000px' }}>
      <div
        className="relative w-full transition-transform duration-500 cursor-pointer"
        onClick={onToggleHidden}
        style={{ transformStyle: 'preserve-3d', transform: hidden ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
      >
        <div className="card-frosted rounded-3xl border border-border/40 p-5 min-h-[300px] flex flex-col" style={{ backfaceVisibility: 'hidden' }}>
          {header}
          <div className="flex-1 flex items-center justify-center">
            <p dir="rtl" className="arabic-text text-center leading-[2.4]" style={{ fontSize: 'clamp(1.5rem, 6vw, 2rem)' }}>{text}</p>
          </div>
          <div className="flex justify-center mt-3">{status}</div>
        </div>
        <div
          className={cn('absolute inset-0 card-frosted rounded-3xl border border-border/40 p-5 flex flex-col')}
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          {header}
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm text-muted-foreground">Recite from memory</p>
          </div>
          <div className="flex justify-center mt-3">{status}</div>
        </div>
      </div>
    </div>
  );
};

export default ReciteAlongCard;
