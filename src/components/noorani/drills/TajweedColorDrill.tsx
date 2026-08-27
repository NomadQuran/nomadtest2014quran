import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { tajweedRules } from "@/data/tajweedRules";
import { reportAnswer, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "tajweed-color" }>;

/**
 * Colour-coded rule identification: the highlighted phrase is shown in the
 * rule's own colour from the app's tajweed palette, and the learner names it.
 */
export function TajweedColorDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const item = drill.items[index];
  const rule = tajweedRules.find((r) => r.id === item?.ruleId);

  const pick = (option: string) => {
    if (picked || !item) return;
    const correct = option === item.ruleName;
    setPicked(option);
    if (correct) setScore((s) => s + 8);
    reportAnswer({
      kind: "rule",
      item: item.ruleId,
      label: item.ruleName,
      lessonId,
      correct,
    });
  };

  const next = () => {
    setPicked(null);
    if (index + 1 >= drill.items.length) onComplete?.(score);
    else setIndex((i) => i + 1);
  };

  if (!item) return null;

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Which tajweed rule applies here?</p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {index + 1} / {drill.items.length}
        </span>
      </div>

      <div className="text-center space-y-1">
        <p
          className="font-arabic text-4xl leading-loose"
          dir="rtl"
          style={{ color: picked ? rule?.color ?? "hsl(var(--primary))" : "hsl(var(--foreground))" }}
        >
          {item.arabic}
        </p>
        {item.reference && <p className="text-[10px] text-muted-foreground">{item.reference}</p>}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {item.options.map((option) => {
          const isPicked = picked === option;
          const showCorrect = picked !== null && option === item.ruleName;
          const showWrong = isPicked && option !== item.ruleName;
          return (
            <Button
              key={option}
              variant="outline"
              disabled={picked !== null}
              onClick={() => pick(option)}
              className={cn(
                "h-11 border-border/40 bg-background/30 text-xs",
                showCorrect && "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
                showWrong && "bg-red-500/15 border-red-500/40 text-red-400",
              )}
            >
              {showCorrect && <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
              {showWrong && <XCircle className="w-3.5 h-3.5 mr-1.5" />}
              {option}
            </Button>
          );
        })}
      </div>

      {picked && (
        <div className="space-y-2">
          {rule && (
            <div className="rounded-lg bg-muted/20 p-3 space-y-1">
              <p className="text-xs font-medium" style={{ color: rule.color ?? undefined }}>
                {rule.name} — <span className="font-arabic" dir="rtl">{rule.arabicName}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">{rule.definition}</p>
            </div>
          )}
          <Button size="sm" className="w-full h-10" onClick={next}>
            {index + 1 >= drill.items.length ? "Finish drill" : "Next"}
          </Button>
        </div>
      )}
    </Card>
  );
}
