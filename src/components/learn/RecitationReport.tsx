import { AlertCircle, CheckCircle2, Info, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PhonemizedAyah } from "@/lib/tajweed/phonemizer";
import type { CalibratedReportData } from "@/lib/tajweed/quranlabClient";
import type { RecitationReportData } from "@/lib/tajweed/recitationScore";
import ExpectedPronunciation from "./ExpectedPronunciation";

type ReportInput = CalibratedReportData | RecitationReportData;

function isCalibratedReport(
  report: ReportInput,
): report is CalibratedReportData {
  return "kind" in report && report.kind === "quranlab";
}

const scoreTone = (value: number) =>
  value >= 85
    ? "text-emerald-400"
    : value >= 60
      ? "text-amber-400"
      : "text-red-400";

/**
 * Result of a recitation check.
 * - For TajweedFormer V4 calibrated reports: displays what was heard vs. the ayah at
 *   the strict setting with no synthetic scores, plus the gentle feedback disclaimer.
 * - Keeps backward compatibility for legacy RecitationReportData callers.
 */
export default function RecitationReport({
  expected,
  report,
  onHearReciter,
  onRetry,
}: {
  expected: PhonemizedAyah;
  report: ReportInput;
  onHearReciter?: (() => void) | undefined;
  onRetry: () => void;
}) {
  if (isCalibratedReport(report)) {
    return (
      <section aria-label="Recitation results" className="space-y-3">
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3",
            report.calibrationMissing
              ? "border-border/50 bg-muted/20"
              : report.flaggedCount === 0
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-amber-500/40 bg-amber-500/10",
          )}
        >
          {report.calibrationMissing ? (
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" />
          ) : report.flaggedCount === 0 ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
          )}
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-foreground">
              {report.summary}
            </p>
            <p className="text-[11px] text-muted-foreground">{report.notice}</p>
          </div>
        </div>

        <div className="space-y-2">
          {report.words.map((word) => {
            const isFlagged = word.status === "flagged";
            const isUnchecked = word.status === "unchecked";
            return (
              <div
                key={word.index}
                className={cn(
                  "rounded-xl border p-3 space-y-1.5",
                  isFlagged
                    ? "border-amber-500/50 bg-amber-500/10"
                    : isUnchecked
                      ? "border-border/50 bg-muted/20"
                      : "border-emerald-500/30 bg-emerald-500/5",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="font-arabic text-xl text-foreground"
                    dir="rtl"
                  >
                    {word.text}
                  </span>
                  {isFlagged ? (
                    <span className="text-[10px] font-medium text-amber-400 uppercase tracking-wide">
                      Listen again
                    </span>
                  ) : isUnchecked ? null : (
                    <span className="text-[10px] text-emerald-400/90 uppercase tracking-wide">
                      Clear
                    </span>
                  )}
                </div>

                {word.flags.length > 0 ? (
                  <ul className="space-y-1">
                    {word.flags.map((flag) => (
                      <li
                        key={flag.id}
                        className="text-[11px] text-foreground/90"
                      >
                        <span className="font-medium">{flag.label}:</span>{" "}
                        <span className="text-muted-foreground">
                          {flag.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>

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

        {report.heardText ? (
          <details className="rounded-xl bg-muted/20 p-3">
            <summary className="text-[11px] text-muted-foreground cursor-pointer">
              What was heard
            </summary>
            <p
              className="mt-2 font-mono text-xs text-foreground break-words"
              dir="auto"
            >
              {report.heardText}
            </p>
          </details>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label="Recitation results" className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border/50 bg-muted/20 p-3 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Letters
          </p>
          <p
            className={cn("text-2xl font-bold", scoreTone(report.letterScore))}
          >
            {report.letterScore}
          </p>
        </div>
        <div className="rounded-xl border border-border/50 bg-muted/20 p-3 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Tajweed
          </p>
          <p className={cn("text-2xl font-bold", scoreTone(report.ruleScore))}>
            {report.ruleScore}
          </p>
        </div>
      </div>
      <p className="text-xs text-foreground/90">{report.advice}</p>
      <ExpectedPronunciation expected={expected} reports={report.words} />
      <div className="flex flex-wrap gap-2">
        {onHearReciter && (
          <Button size="sm" variant="outline" onClick={onHearReciter}>
            <Volume2 className="w-3.5 h-3.5 mr-1.5" /> Hear reciter
          </Button>
        )}
        <Button size="sm" onClick={onRetry}>
          Record again
        </Button>
      </div>
      {report.transcript ? (
        <details className="rounded-xl bg-muted/20 p-3">
          <summary className="text-[11px] text-muted-foreground cursor-pointer">
            What we heard
          </summary>
          <p className="mt-2 font-arabic text-base text-foreground" dir="rtl">
            {report.transcript}
          </p>
        </details>
      ) : null}
    </section>
  );
}
