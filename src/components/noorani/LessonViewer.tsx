import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookMarked, Dumbbell, Lock, PenLine, Target, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { NooraniPageView } from "./NooraniPageView";
import { QaidaLessonTest } from "./QaidaLessonTest";
import { QaidaWriting } from "./QaidaWriting";
import { DRILL_LABEL, DrillRenderer } from "./drills/DrillRenderer";
import { NOORANI_DRILLS } from "@/data/nooraniDrills";
import type { NooraniLesson } from "@/data/nooraniCurriculum";
import { NOORANI_LESSON_PAGES } from "@/data/nooraniPages.generated";

interface LessonViewerProps {
  lesson: NooraniLesson;
  isLocked?: boolean | undefined;
  onComplete?: (() => void) | undefined;
}

type Tab = "book" | "write" | "drills" | "test";

export function LessonViewer({ lesson, isLocked = false, onComplete }: LessonViewerProps) {
  const [activeTab, setActiveTab] = useState<Tab>("book");
  const [drillIndex, setDrillIndex] = useState(0);
  const bookPages = NOORANI_LESSON_PAGES[lesson.id] ?? [];
  const drills = useMemo(() => NOORANI_DRILLS[lesson.id] ?? [], [lesson.id]);
  const drill = drills[Math.min(drillIndex, Math.max(0, drills.length - 1))];

  if (isLocked) {
    return (
      <Card className="bg-card/50 backdrop-blur-md border-border/40 p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mx-auto"><Lock className="w-8 h-8 text-muted-foreground/50" /></div>
        <h3 className="text-lg font-semibold text-foreground">Lesson Locked</h3>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">Complete the prerequisite lessons to unlock this content.</p>
        <div className="flex flex-wrap justify-center gap-2">{lesson.prerequisites.map((id) => <Badge key={id} variant="secondary" className="text-xs">Lesson {id}</Badge>)}</div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1"><Badge variant="outline" className="text-[10px] border-primary/30 text-primary">Lesson {lesson.id}</Badge><span className="text-[10px] text-muted-foreground">{lesson.estimatedMinutes} min</span></div>
          <h2 className="text-xl font-bold text-foreground">{lesson.title}</h2>
          <p className="text-sm font-arabic text-muted-foreground" dir="rtl">{lesson.titleAr}</p>
          <p className="text-xs text-muted-foreground mt-1">{lesson.description}</p>
        </div>
      </div>

      <div className="flex gap-1 bg-muted/20 p-1 rounded-lg">
        <Button variant={activeTab === "book" ? "secondary" : "ghost"} className="flex-1 h-9 px-1 text-[11px]" onClick={() => setActiveTab("book")}><BookMarked className="w-3.5 h-3.5 mr-1" /> Book{bookPages.length ? ` ${bookPages.length}` : ""}</Button>
        <Button variant={activeTab === "write" ? "secondary" : "ghost"} className="flex-1 h-9 px-1 text-[11px]" onClick={() => setActiveTab("write")}><PenLine className="w-3.5 h-3.5 mr-1" /> Write</Button>
        {drills.length > 0 && (
          <Button variant={activeTab === "drills" ? "secondary" : "ghost"} className="flex-1 h-9 px-1 text-[11px]" onClick={() => setActiveTab("drills")}><Dumbbell className="w-3.5 h-3.5 mr-1" /> Drills</Button>
        )}
        <Button variant={activeTab === "test" ? "secondary" : "ghost"} className="flex-1 h-9 px-1 text-[11px]" onClick={() => setActiveTab("test")}><Trophy className="w-3.5 h-3.5 mr-1" /> Test</Button>
      </div>

      <div className={cn("space-y-4", activeTab === "book" && "animate-fade-in-up")}>
        {activeTab === "book" && bookPages.length > 0 && <NooraniPageView lessonId={lesson.id} pages={bookPages} />}
        {activeTab === "book" && bookPages.length === 0 && <Card className="card-frosted border-border/40 p-5 text-sm text-muted-foreground">Book pages for this lesson are being prepared.</Card>}
        {activeTab === "write" && <QaidaWriting lesson={lesson} />}
        {activeTab === "drills" && drill && (
          <div className="space-y-3">
            {drills.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {drills.map((d, i) => (
                  <Button
                    key={`${d.kind}-${i}`}
                    variant="outline"
                    size="sm"
                    className={cn(
                      "h-8 rounded-full border-border/40 bg-background/30 text-[11px]",
                      i === drillIndex && "border-primary/50 text-primary",
                    )}
                    onClick={() => setDrillIndex(i)}
                  >
                    {DRILL_LABEL[d.kind]}
                  </Button>
                ))}
              </div>
            )}
            <DrillRenderer key={`${lesson.id}-${drillIndex}`} drill={drill} lessonId={lesson.id} />
          </div>
        )}
        {activeTab === "test" && <QaidaLessonTest lessonId={lesson.id} onComplete={onComplete ? () => onComplete() : undefined} />}
      </div>

      <p className="text-[10px] text-muted-foreground flex items-center gap-1.5"><Target className="w-3 h-3" /> The test uses the exact printed cells from this lesson&apos;s scanned page.</p>
    </div>
  );
}
