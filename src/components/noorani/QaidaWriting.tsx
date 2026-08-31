import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import LetterTracingCanvas from "@/components/learn/LetterTracingCanvas";
import { arabicAlphabet, type ArabicLetter } from "@/data/arabicAlphabet";
import type { NooraniLesson } from "@/data/nooraniCurriculum";
import { PenLine } from "lucide-react";

/**
 * Writing practice for the lesson's own letters — the Qa'idah apps pair every
 * reading page with a tracing sheet, so the learner draws the shape they just
 * read. Letters are taken from the lesson's printed grid; harakah forms of the
 * same letter collapse to one tracing card.
 */

const HAMZA_FORMS: Record<string, string> = {
  "أ": "ا",
  "إ": "ا",
  "آ": "ا",
  "ء": "ا",
  "ٱ": "ا",
  "ة": "ه",
  "ى": "ي",
};

const baseLetter = (raw: string): string => {
  const stripped = raw.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, "").trim();
  const first = stripped.charAt(0);
  return HAMZA_FORMS[first] ?? first;
};

export function QaidaWriting({ lesson }: { lesson: NooraniLesson }) {
  const [index, setIndex] = useState(0);

  const letters = useMemo<ArabicLetter[]>(() => {
    const wanted: string[] = [];
    for (const row of lesson.letterGrid ?? []) {
      for (const item of row) {
        const base = baseLetter(item.letter);
        if (base && !wanted.includes(base)) wanted.push(base);
      }
    }
    const found = wanted
      .map((char) => arabicAlphabet.find((l) => l.letter === char))
      .filter((l): l is ArabicLetter => !!l);
    // Lessons without a printed letter grid still get the full alphabet sheet.
    return found.length ? found : arabicAlphabet;
  }, [lesson]);

  const letter = letters[Math.min(index, letters.length - 1)];
  if (!letter) return null;

  return (
    <div className="space-y-3">
      <Card className="card-frosted border-border/40 p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <PenLine className="w-3.5 h-3.5 text-primary" />
          Trace the letters from this lesson
        </div>
        <Badge variant="outline" className="text-[10px] border-primary/30 text-primary tabular-nums">
          {index + 1} / {letters.length}
        </Badge>
      </Card>

      <LetterTracingCanvas
        key={letter.id}
        letter={letter}
        hasPrevious={index > 0}
        hasNext={index < letters.length - 1}
        onPrevious={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() => setIndex((i) => Math.min(letters.length - 1, i + 1))}
      />
    </div>
  );
}
