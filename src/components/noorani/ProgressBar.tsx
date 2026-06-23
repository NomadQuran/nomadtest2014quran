import { Progress } from "@/components/ui/progress";
import { Trophy, CheckCircle2 } from "lucide-react";
import type { NooraniLesson } from "@/data/nooraniCurriculum";

interface ProgressBarProps {
  lessons: NooraniLesson[];
  completedLessonIds: number[];
  totalScore: number;
}

export function ProgressBar({ lessons, completedLessonIds, totalScore }: ProgressBarProps) {
  const completed = completedLessonIds.length;
  const total = lessons.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="bg-card/50 backdrop-blur-md border border-border/40 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-medium text-foreground">
            {completed} of {total} lessons
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-full">
          <Trophy className="w-3 h-3" />
          {totalScore} XP
        </div>
      </div>
      <Progress value={percent} className="h-2" />
      <p className="text-[10px] text-muted-foreground text-right">{percent}% complete</p>
    </div>
  );
}
