import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, RotateCcw, Target, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { NOORANI_LESSON_PAGES, getNooraniPage } from "@/data/nooraniPages.generated";
import { cellKey, getPageCells, type NooraniCell } from "@/lib/nooraniCellMap";
import { recordReviewAnswer } from "@/lib/nooraniReview";

interface QaidaLessonTestProps {
  lessonId: number;
  onComplete?: ((score: number) => void) | undefined;
}

const ROUND_COUNT = 5;

/** A visual find-the-cell assessment built directly on the scanned lesson page. */
export function QaidaLessonTest({ lessonId, onComplete }: QaidaLessonTestProps) {
  const pages = NOORANI_LESSON_PAGES[lessonId] ?? [];
  const cells = useMemo(
    () => pages.flatMap((page) => getPageCells(page).map((cell) => ({ page, cell }))),
    [pages],
  );
  const [round, setRound] = useState(0);
  const [targetIndex, setTargetIndex] = useState(() => (cells.length ? 0 : -1));
  const [answered, setAnswered] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const choices = useMemo(() => {
    if (targetIndex < 0) return [];
    const target = cells[targetIndex];
    const samePage = cells.filter((item) => item.page === target!.page && item.cell !== target!.cell);
    return [target, ...samePage.slice(0, 3)].sort((a, b) => cellKey(a!.page, a!.cell).localeCompare(cellKey(b!.page, b!.cell)));
  }, [cells, targetIndex]);

  const target = targetIndex >= 0 ? cells[targetIndex] : null;
  const targetKey = target ? cellKey(target.page, target.cell) : null;

  const answer = (choice: { page: number; cell: NooraniCell }) => {
    if (!target || answered) return;
    const choiceKey = cellKey(choice.page, choice.cell);
    const isCorrect = choiceKey === targetKey;
    setAnswered(choiceKey);
    if (isCorrect) setCorrect((value) => value + 1);
    recordReviewAnswer({
      key: targetKey ?? `lesson:${lessonId}:round:${round}`,
      label: `Lesson ${lessonId}, page ${target.page}, row ${target.cell.row}, cell ${target.cell.col}`,
      lessonId,
      correct: isCorrect,
    });
  };

  const next = () => {
    if (!target) return;
    if (round + 1 >= ROUND_COUNT || round + 1 >= cells.length) {
      setFinished(true);
      onComplete?.(Math.round(((correct + (answered === targetKey ? 1 : 0)) / Math.min(ROUND_COUNT, cells.length)) * 100));
      return;
    }
    setRound((value) => value + 1);
    setTargetIndex((value) => (value + 1) % cells.length);
    setAnswered(null);
  };

  const restart = () => {
    setRound(0);
    setTargetIndex(cells.length ? 0 : -1);
    setAnswered(null);
    setCorrect(0);
    setFinished(false);
  };

  if (!target) {
    return <Card className="card-frosted border-border/40 p-5 text-sm text-muted-foreground">This lesson has no mapped page cells yet.</Card>;
  }

  if (finished) {
    const total = Math.min(ROUND_COUNT, cells.length);
    return (
      <Card className="card-frosted border-border/40 p-5 text-center space-y-3">
        <CheckCircle2 className="w-9 h-9 text-primary mx-auto" />
        <h3 className="text-lg font-semibold text-foreground">Lesson test complete</h3>
        <p className="text-sm text-muted-foreground">{correct} / {total} cells found</p>
        <Button variant="outline" onClick={restart}><RotateCcw className="w-4 h-4 mr-2" /> Try again</Button>
      </Card>
    );
  }

  const currentPage = getNooraniPage(target.page);
  return (
    <Card className="card-frosted border-border/40 p-3 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><Target className="w-4 h-4 text-primary" /><h3 className="text-sm font-semibold">Find the cell</h3></div>
          <p className="text-[11px] text-muted-foreground mt-1">Tap the printed cell at row {target.cell.row}, cell {target.cell.col}.</p>
        </div>
        <span className="text-[10px] text-muted-foreground tabular-nums">{round + 1} / {Math.min(ROUND_COUNT, cells.length)}</span>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg bg-background/30">
        <img src={currentPage?.imageUrl} alt={`Qa'idah page ${target.page}`} className="block w-full h-auto pointer-events-none" />
        {choices.map((choice) => {
          const key = cellKey(choice!.page, choice!.cell);
          const isTarget = key === targetKey;
          const isChosen = key === answered;
          const correctChoice = !!answered && isTarget;
          return (
            <Button
              key={key}
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Row ${choice!.cell.row}, cell ${choice!.cell.col}`}
              onClick={() => answer(choice!)}
              className={cn(
                "absolute rounded-[3px] border-2 p-0 h-auto w-auto",
                !answered && "border-primary/30 hover:bg-primary/15",
                answered && correctChoice && "border-emerald-400 bg-emerald-400/25",
                answered && isChosen && !isTarget && "border-destructive bg-destructive/20",
              )}
              style={{ left: `${choice!.cell.x}%`, top: `${choice!.cell.y}%`, width: `${choice!.cell.width}%`, height: `${choice!.cell.height}%` }}
            />
          );
        })}
      </div>

      {answered && (
        <div className={cn("flex items-center gap-2 rounded-md px-3 py-2 text-xs", answered === targetKey ? "bg-emerald-500/10 text-emerald-400" : "bg-destructive/10 text-destructive")}>
          {answered === targetKey ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          {answered === targetKey ? "Correct — well found." : "Not that cell. The correct cell is outlined."}
          <Button size="sm" variant="outline" className="ml-auto h-7 text-[11px]" onClick={next}>{round + 1 >= Math.min(ROUND_COUNT, cells.length) ? "Finish" : "Next"}</Button>
        </div>
      )}
    </Card>
  );
}
