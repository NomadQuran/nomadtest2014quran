import React from 'react';
import { cn } from '@/lib/utils';
import { TAJWEED_RULES, type PhonemizedAyah } from '@/lib/tajweed/phonemizer';
import type { WordReport } from '@/lib/tajweed/recitationScore';

interface ExpectedPronunciationProps {
  expected: PhonemizedAyah;
  /** When present, each word is marked with how the attempt went. */
  reports?: WordReport[] | undefined;
}

const verdictStyles = {
  correct: 'border-emerald-500/50 bg-emerald-500/10',
  unsure: 'border-amber-500/50 bg-amber-500/10',
  wrong: 'border-red-500/60 bg-red-500/10',
} as const;

/**
 * Word-by-word view of how the ayah should sound, with the Tajweed rules that
 * apply. Useful on its own as a learning aid, and doubles as the result view
 * after a recitation check.
 */
export const ExpectedPronunciation: React.FC<ExpectedPronunciationProps> = ({ expected, reports }) => {
  const reportFor = (index: number) => reports?.find((r) => r.index === index);

  return (
    <div className="space-y-2">
      {expected.words.map((word) => {
        const report = reportFor(word.index);
        return (
          <div
            key={word.index}
            className={cn(
              'rounded-xl border p-3 space-y-1.5',
              report ? verdictStyles[report.verdict] : 'border-border/50 bg-muted/20',
            )}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-arabic text-xl text-foreground" dir="rtl">
                {word.text}
              </span>
              <span className="text-[11px] font-mono text-muted-foreground tracking-tight">
                {word.phonemes.join(' ')}
              </span>
            </div>

            {word.rules.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {word.rules.map((rule) => (
                  <span
                    key={rule}
                    className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary"
                    title={TAJWEED_RULES[rule].hint}
                  >
                    {TAJWEED_RULES[rule].name}
                    {TAJWEED_RULES[rule].counts ? ` · ${TAJWEED_RULES[rule].counts} counts` : ''}
                  </span>
                ))}
              </div>
            ) : null}

            {report?.reasons.length ? (
              <ul className="space-y-0.5">
                {report.reasons.map((reason, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground">• {reason}</li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export default ExpectedPronunciation;
