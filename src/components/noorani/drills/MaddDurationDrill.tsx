import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { playNooraniAudio, resolveNooraniAudio } from "@/lib/nooraniAudio";
import { reportAnswer, type DrillProps } from "./drillShared";
import { TajweedText } from "../TajweedText";

type Drill = Extract<NooraniDrill, { kind: "madd-duration" }>;

/** One harakah beat, in ms — a comfortable tarteel pace. */
const BEAT_MS = 420;
const TOLERANCE = 0.75;

/**
 * Madd timing: hold the button for the full elongation while the beat meter
 * counts, so the learner physically internalises 2 / 4 / 6 counts.
 */
export function MaddDurationDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [index, setIndex] = useState(0);
  const [holding, setHolding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<null | { counts: number; correct: boolean }>(null);
  const [score, setScore] = useState(0);
  const startRef = useRef(0);
  const rafRef = useRef<number | undefined>(undefined);

  const item = drill.items[index];

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  const tick = useCallback(() => {
    setElapsed(performance.now() - startRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const start = () => {
    if (!item) return;
    setResult(null);
    setHolding(true);
    startRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
  };

  const end = () => {
    if (!holding || !item) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setHolding(false);
    const held = performance.now() - startRef.current;
    const counts = held / BEAT_MS;
    const correct = Math.abs(counts - item.counts) <= TOLERANCE;
    setResult({ counts, correct });
    if (correct) setScore((s) => s + 10);
    reportAnswer({
      kind: "madd",
      item: item.arabic,
      label: `${item.arabic} — ${item.counts} counts`,
      lessonId,
      correct,
    });
  };

  const next = () => {
    setResult(null);
    setElapsed(0);
    if (index + 1 >= drill.items.length) onComplete?.(score);
    else setIndex((i) => i + 1);
  };

  if (!item) return null;
  const audio = resolveNooraniAudio(item.audioKey);
  const target = item.counts * BEAT_MS;
  const pct = Math.min((elapsed / target) * 100, 140);

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Hold for the full elongation</p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {index + 1} / {drill.items.length}
        </span>
      </div>

      <div className="text-center space-y-1">
        <p className="text-4xl leading-loose">
          <TajweedText audioKey={item.audioKey} fallback={item.arabic} />
        </p>
        <p className="text-[11px] text-primary/80">{item.label}</p>
        {audio && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 rounded-full text-[11px] text-muted-foreground"
            onClick={() => playNooraniAudio(audio)}
          >
            <Volume2 className="w-3 h-3 mr-1" /> Listen first
          </Button>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="relative h-3 rounded-full bg-muted/30 overflow-hidden">
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full transition-none",
              holding ? "bg-primary/70" : result?.correct ? "bg-emerald-500/70" : "bg-amber-500/60",
            )}
            style={{ width: `${pct}%` }}
          />
          <div className="absolute inset-y-0 w-px bg-foreground/50" style={{ left: "71.4%" }} />
          <div className="absolute inset-y-0 w-px bg-foreground/50" style={{ left: "100%" }} />
        </div>
        <div className="flex justify-between text-[9px] text-muted-foreground">
          <span>0</span>
          <span>{item.counts} counts</span>
        </div>
      </div>

      <Button
        className={cn("w-full h-14 text-sm font-semibold select-none", holding && "bg-primary/80")}
        onPointerDown={start}
        onPointerUp={end}
        onPointerLeave={end}
        onPointerCancel={end}
      >
        {holding ? "Holding…" : "Hold & recite"}
      </Button>

      {result && (
        <div className="space-y-2">
          <div
            className={cn(
              "text-xs rounded-lg p-2.5 text-center",
              result.correct
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-amber-500/10 border border-amber-500/30 text-amber-300",
            )}
          >
            {result.correct ? (
              <span className="flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> {result.counts.toFixed(1)} counts — well timed
              </span>
            ) : (
              <>You held {result.counts.toFixed(1)} counts — aim for {item.counts}</>
            )}
          </div>
          <Button size="sm" variant="outline" className="w-full h-10" onClick={next}>
            {index + 1 >= drill.items.length ? "Finish drill" : "Next"}
          </Button>
        </div>
      )}
    </Card>
  );
}
