import { cn } from "@/lib/utils";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Lock, CheckCircle2, Circle } from "lucide-react";
import type { NooraniLesson } from "@/data/nooraniCurriculum";

interface LessonSelectorProps {
  lessons: NooraniLesson[];
  activeLesson: number;
  completedLessonIds: number[];
  unlockAll?: boolean | undefined;
  onSelect: (id: number) => void;
}

export function LessonSelector({ lessons, activeLesson, completedLessonIds, unlockAll = false, onSelect }: LessonSelectorProps) {
  return (
    <ScrollArea className="w-full whitespace-nowrap">
      <div className="flex gap-2 pb-3">
        {lessons.map((lesson) => {
          const isActive = lesson.id === activeLesson;
          const isCompleted = completedLessonIds.includes(lesson.id);
          const isLocked = !unlockAll && lesson.prerequisites.length > 0 &&
            !lesson.prerequisites.every(p => completedLessonIds.includes(p));

          return (
            <button
              key={lesson.id}
              onClick={() => !isLocked && onSelect(lesson.id)}
              disabled={isLocked}
              className={cn(
                "flex-shrink-0 relative rounded-xl border px-3 py-2.5 text-left",
                "transition-all duration-200 min-w-[140px] max-w-[180px]",
                "flex flex-col gap-0.5",
                isActive
                  ? "bg-primary/10 border-primary/40 ring-1 ring-primary/20"
                  : isCompleted
                    ? "bg-emerald-500/5 border-emerald-500/20"
                    : isLocked
                      ? "bg-muted/20 border-border/20 opacity-50 cursor-not-allowed"
                      : "bg-card/40 border-border/30 hover:bg-card/60",
              )}
            >
              <div className="absolute top-2 right-2">
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-muted-foreground/50" />
                ) : (
                  <Circle className={cn("w-3.5 h-3.5", isActive ? "text-primary" : "text-muted-foreground/30")} />
                )}
              </div>

              <span className={cn(
                "text-[10px] font-bold uppercase tracking-wider",
                isActive ? "text-primary" : "text-muted-foreground"
              )}>
                Lesson {lesson.id}
              </span>

              <span className="text-xs font-medium text-foreground truncate pr-5">
                {lesson.title}
              </span>

              <span className="text-[10px] font-arabic text-muted-foreground truncate" dir="rtl">
                {lesson.titleAr}
              </span>

              <span className="text-[9px] text-muted-foreground/60 mt-0.5">
                {lesson.estimatedMinutes} min
              </span>
            </button>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
