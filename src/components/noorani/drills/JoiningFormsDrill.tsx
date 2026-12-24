import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { reportAnswer, shuffle, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "joining-forms" }>;
type Position = "isolated" | "initial" | "medial" | "final";

const POSITIONS: Position[] = ["isolated", "initial", "medial", "final"];
const LABEL: Record<Position, string> = {
  isolated: "Isolated",
  initial: "Beginning",
  medial: "Middle",
  final: "End",
};

const ROUNDS = 5;

/** Show a positional shape, name the position — the joining-forms (murakkabat) drill. */
export function JoiningFormsDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const rounds = useMemo(
    () =>
      shuffle(drill.sets)
        .slice(0, ROUNDS)
        .map((set) => ({ set, position: POSITIONS[Math.floor(Math.random() * POSITIONS.length)] })),
    [drill.sets],
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Position | null>(null);
  const [score, setScore] = useState(0);

  const round = rounds[index];

  const pick = useCallback(
    (position: Position) => {
      if (picked || !round) return;
      const correct = position === round.position;
      setPicked(position);
      if (correct) setScore((s) => s + 5);
      reportAnswer({
        kind: "joining",
        item: `${round.set.letter}-${round.position}`,
        label: `${round.set.name} in ${LABEL[round.position!].toLowerCase()} position`,
        lessonId,
        correct,
      });
      setTimeout(() => {
        setPicked(null);
        if (index + 1 >= rounds.length) onComplete?.(score + (correct ? 5 : 0));
        else setIndex((i) => i + 1);
      }, 900);
    },
    [index, lessonId, onComplete, picked, round, rounds.length, score],
  );

  if (!round) return null;
  const shape = round.set[round.position!];

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Where in a word does this shape of <span className="text-foreground">{round.set.name}</span> appear?
        </p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {index + 1} / {rounds.length}
        </span>
      </div>

      <div className="flex flex-col items-center gap-1 py-2">
        <span className="font-arabic text-5xl leading-none text-foreground" dir="rtl">
          {shape}
        </span>
        <span className="font-arabic text-base text-muted-foreground/70 mt-2" dir="rtl">
          {round.set.word}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {POSITIONS.map((p) => {
          const isPicked = picked === p;
          const showCorrect = picked !== null && p === round.position;
          const showWrong = isPicked && p !== round.position;
          return (
            <Button
              key={p}
              variant="outline"
              disabled={picked !== null}
              onClick={() => pick(p)}
              className={cn(
                "h-11 border-border/40 bg-background/30 text-sm",
                showCorrect && "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
                showWrong && "bg-red-500/15 border-red-500/40 text-red-400",
              )}
            >
              {showCorrect && <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              {showWrong && <XCircle className="w-4 h-4 mr-1.5" />}
              {LABEL[p]}
            </Button>
          );
        })}
      </div>
    </Card>
  );
}
