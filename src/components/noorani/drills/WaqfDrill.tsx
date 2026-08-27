import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { reportAnswer, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "waqf" }>;

/** Tap every place where stopping is allowed, then check the answer. */
export function WaqfDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState(false);

  const toggle = (idx: number) => {
    if (checked) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const check = () => {
    setChecked(true);
    const correct = drill.tokens.every((t, i) => t.stop === selected.has(i));
    reportAnswer({
      kind: "waqf",
      item: drill.reference ?? drill.tokens.map((t) => t.text).join(" "),
      label: `Waqf — ${drill.reference ?? "stopping points"}`,
      lessonId,
      correct,
    });
    setTimeout(() => onComplete?.(correct ? 15 : 5), 900);
  };

  const allCorrect = checked && drill.tokens.every((t, i) => t.stop === selected.has(i));

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Tap every word where you may stop.</p>
        {drill.reference && (
          <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
            {drill.reference}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2 justify-center" dir="rtl">
        {drill.tokens.map((token, idx) => {
          const picked = selected.has(idx);
          const good = checked && token.stop;
          const bad = checked && picked && !token.stop;
          const missed = checked && token.stop && !picked;
          return (
            <button
              key={idx}
              onClick={() => toggle(idx)}
              disabled={checked}
              className={cn(
                "relative font-arabic text-2xl leading-loose px-3 py-1.5 rounded-lg border transition-all active:scale-95",
                picked ? "border-primary/50 bg-primary/10 text-foreground" : "border-border/40 bg-background/30 text-foreground",
                good && "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
                bad && "border-red-500/50 bg-red-500/15 text-red-300",
                missed && "border-amber-500/50 bg-amber-500/10 text-amber-300",
              )}
            >
              {token.text}
              {checked && token.sign && (
                <span className="absolute -top-2 -left-1 text-[9px] text-muted-foreground">{token.sign}</span>
              )}
            </button>
          );
        })}
      </div>

      {!checked ? (
        <Button size="sm" className="w-full h-10" onClick={check} disabled={selected.size === 0}>
          Check stopping points
        </Button>
      ) : (
        <div
          className={cn(
            "text-xs rounded-lg p-2.5 text-center",
            allCorrect
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
              : "bg-amber-500/10 border border-amber-500/30 text-amber-300",
          )}
        >
          {allCorrect ? (
            <span className="flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Every waqf placed correctly
            </span>
          ) : (
            <>Green marks the valid stops — amber ones you missed, red ones are not stopping places.</>
          )}
        </div>
      )}
    </Card>
  );
}
