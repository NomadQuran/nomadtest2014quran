import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { reportAnswer, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "mistake-spotting" }>;

/** Tap the segment that is read incorrectly. */
export function MistakeSpottingDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [picked, setPicked] = useState<number | null>(null);

  const pick = (idx: number) => {
    if (picked !== null) return;
    const segment = drill.segments[idx];
    const correct = segment!.wrong;
    setPicked(idx);
    reportAnswer({
      kind: "mistake",
      item: drill.segments.find((s) => s.wrong)?.text ?? drill.prompt,
      label: drill.prompt,
      lessonId,
      correct,
    });
    setTimeout(() => onComplete?.(correct ? 15 : 0), 1200);
  };

  const wrongIndex = drill.segments.findIndex((s) => s.wrong);
  const revealed = picked !== null;

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <p className="text-xs text-muted-foreground">{drill.prompt}</p>

      <div className="flex flex-wrap gap-2 justify-center" dir="rtl">
        {drill.segments.map((segment, idx) => {
          const isWrongOne = revealed && idx === wrongIndex;
          const isBadPick = revealed && picked === idx && !segment.wrong;
          return (
            <button
              key={idx}
              disabled={revealed}
              onClick={() => pick(idx)}
              className={cn(
                "font-arabic text-2xl leading-loose px-3 py-1.5 rounded-lg border transition-all active:scale-95",
                "border-border/40 bg-background/30 text-foreground",
                isWrongOne && "bg-red-500/15 border-red-500/40 text-red-300",
                isBadPick && "opacity-50",
              )}
            >
              {segment.text}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div
          className={cn(
            "text-xs rounded-lg p-2.5",
            drill.segments[picked!]?.wrong
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
              : "bg-amber-500/10 border border-amber-500/30 text-amber-300",
          )}
        >
          <span className="flex items-center gap-1.5 font-medium">
            {drill.segments[picked!]?.wrong ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            {drill.segments[picked!]?.wrong ? "Spotted it" : "Not that one"}
          </span>
          {drill.segments[wrongIndex]?.note && (
            <p className="mt-1 text-muted-foreground">{drill.segments[wrongIndex].note}</p>
          )}
        </div>
      )}
    </Card>
  );
}
