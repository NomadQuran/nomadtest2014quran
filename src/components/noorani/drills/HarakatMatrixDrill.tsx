import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HarakahName, NooraniDrill } from "@/data/nooraniDrillTypes";
import { playNooraniAudio, resolveNooraniAudio } from "@/lib/nooraniAudio";
import { ReciteMic } from "../ReciteMic";
import type { DrillProps } from "./drillShared";

type Drill = Extract<NooraniDrill, { kind: "harakat-matrix" }>;

const MARK: Record<HarakahName, string> = { fatha: "\u064E", kasra: "\u0650", damma: "\u064F" };
const VOWEL: Record<HarakahName, string> = { fatha: "a", kasra: "i", damma: "u" };
const TINT: Record<HarakahName, string> = {
  fatha: "border-amber-500/40 bg-amber-500/5",
  kasra: "border-emerald-500/40 bg-emerald-500/5",
  damma: "border-sky-500/40 bg-sky-500/5",
};

/**
 * The harakat matrix: one row per letter, one column per short vowel. Tap a
 * cell to hear the sound in a Qur'anic word, then repeat it into the mic.
 */
export function HarakatMatrixDrill({ drill, onComplete }: DrillProps<Drill>) {
  const [active, setActive] = useState<{ text: string; translit: string } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const play = async (cellId: string, audioKey?: string) => {
    const resolved = resolveNooraniAudio(audioKey);
    if (!resolved) return;
    setPlaying(cellId);
    await playNooraniAudio(resolved);
    setPlaying((p) => (p === cellId ? null : p));
  };

  return (
    <Card className="card-frosted border-border/40 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Read across each row: {drill.harakat.map((h) => VOWEL[h]).join(" · ")}
        </p>
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {drill.letters.length} letters
        </span>
      </div>

      <div className="space-y-1.5">
        {drill.letters.map((l) => (
          <div key={l.letter} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${drill.harakat.length}, minmax(0,1fr))` }}>
            {drill.harakat.map((h) => {
              const text = l.letter + MARK[h];
              const translit = `${l.name.split(" ")[0]!.replace(/aa?$/, "")}${VOWEL[h]}`;
              const cellId = `${l.letter}-${h}`;
              const audioKey = l.audioKey;
              const hasAudio = !!resolveNooraniAudio(audioKey);
              return (
                <button
                  key={h}
                  onClick={() => {
                    setActive({ text, translit });
                    void play(cellId, audioKey);
                  }}
                  className={cn(
                    "relative h-14 rounded-lg border flex flex-col items-center justify-center transition-all active:scale-95",
                    TINT[h],
                    playing === cellId && "ring-2 ring-primary/50",
                    active?.text === text && "border-primary/50",
                  )}
                >
                  <span className="font-arabic text-2xl leading-none" dir="rtl">{text}</span>
                  <span className="text-[9px] text-muted-foreground mt-0.5">{VOWEL[h]}</span>
                  {hasAudio && (
                    <Volume2 className="absolute bottom-1 right-1 w-2.5 h-2.5 text-muted-foreground/40" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {active && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Now repeat <span className="font-arabic text-base text-foreground" dir="rtl">{active.text}</span>
          </p>
          <ReciteMic
            targetWord={active.text}
            transliteration={active.translit}
            onComplete={() => onComplete?.(10)}
          />
        </div>
      )}

      {!active && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-xs text-muted-foreground"
          onClick={() => onComplete?.(5)}
        >
          Mark row practice done
        </Button>
      )}
    </Card>
  );
}
