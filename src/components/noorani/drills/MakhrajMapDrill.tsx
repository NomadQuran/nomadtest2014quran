import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Volume2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NooraniDrill } from "@/data/nooraniDrillTypes";
import { ARABIC_LETTERS } from "@/data/nooraniDrills";
import { playNooraniAudio, resolveNooraniAudio } from "@/lib/nooraniAudio";
import { ReciteMic } from "../ReciteMic";
import { reportAnswer, shuffle, type DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "makhraj-map" }>;

const ROUNDS = 5;

/**
 * Makhraj practice: explore the articulation points on a mouth-and-throat
 * diagram, then place letters on the right point and record yourself.
 */
export function MakhrajMapDrill({ drill, lessonId, onComplete }: DrillProps<Drill>) {
  const [mode, setMode] = useState<"explore" | "quiz">("explore");
  const [selected, setSelected] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const questions = useMemo(() => {
    const pool = drill.points.flatMap((p) => p.letters.map((l) => ({ letter: l, point: p })));
    return shuffle(pool).slice(0, ROUNDS);
  }, [drill.points]);

  const activePoint = drill.points.find((p) => p.id === selected) ?? null;
  const question = questions[index];

  const pick = (pointId: string) => {
    if (picked || !question) return;
    const correct = pointId === question.point.id;
    setPicked(pointId);
    if (correct) setScore((s) => s + 6);
    reportAnswer({
      kind: "makhraj",
      item: question.letter,
      label: `${question.letter} — ${question.point.label}`,
      lessonId,
      correct,
    });
    setTimeout(() => {
      setPicked(null);
      if (index + 1 >= questions.length) onComplete?.(score + (correct ? 6 : 0));
      else setIndex((i) => i + 1);
    }, 1100);
  };

  const letterAudioKey = (letter: string) =>
    ARABIC_LETTERS.find((l) => l.letter === letter)?.audioKey;

  return (
    <Card className="card-frosted border-border/40 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Makhraj — articulation points</p>
        <div className="flex rounded-full bg-muted/20 p-0.5">
          {(["explore", "quiz"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "px-3 py-1 rounded-full text-[10px] capitalize transition-colors",
                mode === m ? "bg-card/80 text-foreground" : "text-muted-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Side profile of the mouth and throat, with the articulation points. */}
      <div className="relative w-full aspect-[4/3] rounded-xl bg-background/30 border border-border/30 overflow-hidden">
        <svg viewBox="0 0 100 75" className="absolute inset-0 w-full h-full">
          <path
            d="M14 62 C10 46 16 30 30 22 C42 15 60 12 76 16 C88 19 94 26 94 34 C94 42 88 48 80 50 C70 53 60 56 54 62 C48 68 30 70 14 62 Z"
            fill="hsl(var(--muted) / 0.25)"
            stroke="hsl(var(--border))"
            strokeWidth="0.6"
          />
          <path d="M30 40 C46 36 64 36 82 40" fill="none" stroke="hsl(var(--border))" strokeWidth="0.5" strokeDasharray="2 2" />
          <path d="M18 55 C24 48 30 44 38 42" fill="none" stroke="hsl(var(--border))" strokeWidth="0.5" strokeDasharray="2 2" />
        </svg>

        {drill.points.map((p) => {
          const isSelected = selected === p.id;
          const isTarget = mode === "quiz" && picked !== null && question?.point.id === p.id;
          const isWrong = mode === "quiz" && picked === p.id && question?.point.id !== p.id;
          return (
            <button
              key={p.id}
              onClick={() => (mode === "quiz" ? pick(p.id) : setSelected(p.id))}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border transition-all",
                "h-7 min-w-7 px-1 flex items-center justify-center text-[10px] font-arabic",
                "bg-card/70 border-border/50 text-foreground/80 active:scale-95",
                isSelected && "ring-2 ring-primary/60 text-primary",
                isTarget && "bg-emerald-500/25 border-emerald-500/50 text-emerald-300",
                isWrong && "bg-red-500/25 border-red-500/50 text-red-300",
              )}
            >
              {isTarget && <CheckCircle2 className="w-3 h-3" />}
              {isWrong && <XCircle className="w-3 h-3" />}
              {!isTarget && !isWrong && <span dir="rtl">{p.letters.join("")}</span>}
            </button>
          );
        })}
      </div>

      {mode === "explore" && (
        <div className="space-y-3">
          {activePoint ? (
            <>
              <div className="rounded-lg bg-muted/20 p-3 space-y-1">
                <p className="text-xs font-medium text-foreground">{activePoint.label}</p>
                <p className="font-arabic text-2xl text-primary" dir="rtl">{activePoint.letters.join(" ")}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activePoint.letters.map((l) => {
                  const audio = resolveNooraniAudio(letterAudioKey(l));
                  if (!audio) return null;
                  return (
                    <Button
                      key={l}
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-full border-border/40 bg-background/30 text-xs"
                      onClick={() => playNooraniAudio(audio)}
                    >
                      <Volume2 className="w-3 h-3 mr-1" />
                      <span className="font-arabic" dir="rtl">{l}</span>
                    </Button>
                  );
                })}
              </div>
              <ReciteMic
                targetWord={activePoint.letters.join(" ")}
                transliteration={activePoint.label}
                onComplete={() => onComplete?.(10)}
              />
            </>
          ) : (
            <p className="text-xs text-muted-foreground text-center">
              Tap a point on the diagram to hear its letters in the Qur&apos;an.
            </p>
          )}
        </div>
      )}

      {mode === "quiz" && question && (
        <div className="text-center space-y-1">
          <p className="text-xs text-muted-foreground">
            Where is <span className="font-arabic text-xl text-foreground" dir="rtl">{question.letter}</span> articulated?
          </p>
          <span className="text-[10px] text-muted-foreground">
            {index + 1} / {questions.length}
          </span>
          {picked !== null && (
            <p className="text-[11px] text-primary/80 pt-1">{question.point.label}</p>
          )}
        </div>
      )}
    </Card>
  );
}
