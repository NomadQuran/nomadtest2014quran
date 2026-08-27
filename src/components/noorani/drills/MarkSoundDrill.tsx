import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { reportAnswer, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "mark-sound" }>;

/** Sukoon / shaddah / tanween: choose how the marked letter is actually read. */
export function MarkSoundDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const item = drill.items[index];

  const pick = useCallback(
    (option: string) => {
      if (picked || !item) return;
      const correct = option === item.answer;
      setPicked(option);
      if (correct) setScore((s) => s + 5);
      reportAnswer({
        kind: "mark",
        item: item.arabic,
        label: `${item.arabic} → ${item.answer}`,
        lessonId,
        correct,
      });
    },
    [item, lessonId, picked],
  );

  const next = () => {
    setPicked(null);
    if (index + 1 >= drill.items.length) onComplete?.(score);
    else setIndex((i) => i + 1);
  };

  if (!item) return null;

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">How is this read?</p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {index + 1} / {drill.items.length}
        </span>
      </div>

      <p className="font-arabic text-5xl text-center text-foreground leading-loose" dir="rtl">
        {item.arabic}
      </p>

      <div className="grid grid-cols-2 gap-2">
        {item.options.map((option) => {
          const isPicked = picked === option;
          const showCorrect = picked !== null && option === item.answer;
          const showWrong = isPicked && option !== item.answer;
          return (
            <Button
              key={option}
              variant="outline"
              disabled={picked !== null}
              onClick={() => pick(option)}
              className={cn(
                "h-11 border-border/40 bg-background/30 text-sm",
                showCorrect && "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
                showWrong && "bg-red-500/15 border-red-500/40 text-red-400",
              )}
            >
              {showCorrect && <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              {showWrong && <XCircle className="w-4 h-4 mr-1.5" />}
              {option}
            </Button>
          );
        })}
      </div>

      {picked && (
        <div className="space-y-2">
          {item.note && (
            <p className="text-xs text-muted-foreground bg-muted/20 rounded-lg p-2.5">{item.note}</p>
          )}
          <Button size="sm" className="w-full h-10" onClick={next}>
            {index + 1 >= drill.items.length ? "Finish drill" : "Next"}
          </Button>
        </div>
      )}
    </Card>
  );
}
