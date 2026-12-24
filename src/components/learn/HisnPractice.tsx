import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, Check, X } from 'lucide-react';
import { HisnDua } from '@/data/hisnAlMuslim';
import VoiceRecall, { VoiceResultPanel, type VoiceResult } from './VoiceRecall';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

/** Translation recall drill: see the Arabic dua, say its English meaning. */
const HisnPractice: React.FC<{ duas: HisnDua[]; title: string; onExit: () => void }> = ({ duas, title, onExit }) => {
  const deck = useMemo(() => shuffle(duas).slice(0, 20), [duas]);
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [correct, setCorrect] = useState(0);
  const done = i >= deck.length;
  const dua = deck[i];

  const next = (ok: boolean) => {
    if (ok) setCorrect(c => c + 1);
    triggerHaptic(ok ? 'success' : 'light');
    setResult(null); setRevealed(false); setI(n => n + 1);
  };

  return (
    <div className="space-y-4">
      <button onClick={onExit} className="flex items-center gap-1.5 text-sm text-muted-foreground"><ArrowLeft className="w-4 h-4" /> Back to duas</button>
      <div className="flex justify-between text-xs text-muted-foreground px-1">
        <span className="truncate">{title}</span><span className="tabular-nums">{Math.min(i + 1, deck.length)} / {deck.length}</span>
      </div>
      {done ? (
        <div className="card-frosted rounded-2xl border border-border/40 p-6 text-center space-y-3">
          <p className="text-lg font-semibold text-foreground">{correct} / {deck.length} correct</p>
          <button onClick={onExit} className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-medium">Done</button>
        </div>
      ) : (
        <div className="card-frosted rounded-2xl border border-border/40 p-5 space-y-4 min-h-[380px] flex flex-col">
          <p className="text-2xl leading-[2.1] text-center text-foreground flex-1 break-words" style={{ fontFamily: "'KFGQPC Hafs Letters', 'KFGQPC Uthman Taha Naskh', serif" }} dir="rtl" lang="ar">{dua!.arabic}</p>
          {!revealed && !result && (
            <div className="flex flex-col items-center gap-3">
              <VoiceRecall references={[dua!.translation]} onResult={r => { setResult(r); setRevealed(true); }} />
              <button onClick={() => setRevealed(true)} className="flex items-center gap-1.5 text-xs text-muted-foreground"><Eye className="w-3.5 h-3.5" /> Reveal meaning</button>
            </div>
          )}
          {revealed && (
            <>
              <p className="text-sm leading-relaxed text-center text-foreground/85">{dua!.translation}</p>
              {result && <VoiceResultPanel result={result} onAccept={() => next(true)} />}
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => next(false)} className="h-10 rounded-xl border border-border/40 bg-background/30 text-sm flex items-center justify-center gap-1.5 text-foreground"><X className="w-4 h-4" /> Again</button>
                <button onClick={() => next(true)} className="h-10 rounded-xl bg-primary text-primary-foreground text-sm flex items-center justify-center gap-1.5"><Check className="w-4 h-4" /> Got it</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default HisnPractice;
