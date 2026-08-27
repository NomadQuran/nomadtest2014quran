import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Volume2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DrillLetter, NooraniDrill } from "@/data/nooraniDrillTypes";
import { playNooraniAudio, resolveNooraniAudio } from "@/lib/nooraniAudio";
import { reportAnswer, shuffle, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "letter-recognition" }>;

const ROUNDS = 6;

/** Show a letter, pick its name — the classic Qa'idah recognition drill. */
export function LetterRecognitionDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const rounds = useMemo(() => shuffle(drill.letters).slice(0, ROUNDS), [drill.letters]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const current = rounds[index];
  const options = useMemo(() => {
    if (!current) return [] as DrillLetter[];
    const others = shuffle(drill.letters.filter((l) => l.letter !== current.letter)).slice(0, 3);
    return shuffle([current, ...others]);
  }, [current, drill.letters]);

  const pick = useCallback(
    (name: string) => {
      if (picked || !current) return;
      const correct = name === current.name;
      setPicked(name);
      if (correct) setScore((s) => s + 5);
      reportAnswer({
        kind: "letter",
        item: current.letter,
        label: `${current.letter} — ${current.name}`,
        lessonId,
        correct,
      });
      setTimeout(() => {
        setPicked(null);
        if (index + 1 >= rounds.length) onComplete?.(score + (correct ? 5 : 0));
        else setIndex((i) => i + 1);
      }, 850);
    },
    [current, index, lessonId, onComplete, picked, rounds.length, score],
  );

  if (!current) return null;
  const audio = resolveNooraniAudio(current.audioKey);

  return (
    <Card className="card-frosted border-border/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Which letter is this?</p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {index + 1} / {rounds.length}
        </span>
      </div>

      <div className="flex flex-col items-center gap-2 py-2">
        <span className="font-arabic text-6xl leading-none text-foreground" dir="rtl">
          {current.letter}
        </span>
        {audio && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 rounded-full text-[11px] text-muted-foreground"
            onClick={() => playNooraniAudio(audio)}
          >
            <Volume2 className="w-3 h-3 mr-1" />
            Hear it in {audio.reference}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {options.map((opt) => {
          const isPicked = picked === opt.name;
          const showCorrect = picked !== null && opt.name === current.name;
          const showWrong = isPicked && opt.name !== current.name;
          return (
            <Button
              key={opt.name}
              variant="outline"
              disabled={picked !== null}
              onClick={() => pick(opt.name)}
              className={cn(
                "h-11 justify-center border-border/40 bg-background/30 text-sm",
                showCorrect && "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
                showWrong && "bg-red-500/15 border-red-500/40 text-red-400",
              )}
            >
              {showCorrect && <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              {showWrong && <XCircle className="w-4 h-4 mr-1.5" />}
              {opt.name}
            </Button>
          );
        })}
      </div>
    </Card>
  );
}
