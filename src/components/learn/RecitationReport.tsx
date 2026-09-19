import React from 'react';
import { Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PhonemizedAyah } from '@/lib/tajweed/phonemizer';
import type { RecitationReportData } from '@/lib/tajweed/recitationScore';
import ExpectedPronunciation from './ExpectedPronunciation';

interface RecitationReportProps {
  expected: PhonemizedAyah;
  report: RecitationReportData;
  onHearReciter?: () => void;
  onRetry: () => void;
}

const scoreTone = (value: number) =>
  value >= 85 ? 'text-emerald-400' : value >= 60 ? 'text-amber-400' : 'text-red-400';

/** Result of a recitation check: two scores, one line of advice, word details. */
export const RecitationReport: React.FC<RecitationReportProps> = ({
  expected,
  report,
  onHearReciter,
  onRetry,
}) => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-xl border border-border/50 bg-muted/20 p-3 text-center">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Letters</p>
        <p className={cn('text-2xl font-bold', scoreTone(report.letterScore))}>{report.letterScore}</p>
      </div>
      <div className="rounded-xl border border-border/50 bg-muted/20 p-3 text-center">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Tajweed</p>
        <p className={cn('text-2xl font-bold', scoreTone(report.ruleScore))}>{report.ruleScore}</p>
      </div>
    </div>

    <p className="text-xs text-foreground/90">{report.advice}</p>

    <ExpectedPronunciation expected={expected} reports={report.words} />

    <div className="flex flex-wrap gap-2">
      {onHearReciter ? (
        <Button size="sm" variant="outline" onClick={onHearReciter}>
          <Volume2 className="w-3.5 h-3.5 mr-1.5" /> Hear reciter
        </Button>
      ) : null}
      <Button size="sm" onClick={onRetry}>
        Record again
      </Button>
    </div>

    {report.transcript ? (
      <details className="rounded-xl bg-muted/20 p-3">
        <summary className="text-[11px] text-muted-foreground cursor-pointer">What we heard</summary>
        <p className="mt-2 font-arabic text-base text-foreground" dir="rtl">{report.transcript}</p>
      </details>
    ) : null}
  </div>
);

export default RecitationReport;
