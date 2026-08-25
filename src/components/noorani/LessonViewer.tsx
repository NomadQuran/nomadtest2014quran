import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Grid3X3, Dumbbell, Trophy, Lock, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { LetterGrid } from "./LetterGrid";
import { TheoryCardComponent } from "./TheoryCard";
import { PracticeWords } from "./PracticeWords";
import { ExerciseCard } from "./ExerciseCard";
import type { NooraniLesson } from "@/data/nooraniCurriculum";
import { NOORANI_DRILLS } from "@/data/nooraniDrills";
import { DRILL_LABEL, DrillRenderer } from "./drills/DrillRenderer";

type TabType = "theory" | "grid" | "drills" | "practice" | "exercises";

interface LessonViewerProps {
  lesson: NooraniLesson;
  isLocked?: boolean;
  onComplete?: () => void;
}

export function LessonViewer({ lesson, isLocked = false, onComplete }: LessonViewerProps) {
  const [activeTab, setActiveTab] = useState<TabType>("theory");
  const [activeDrill, setActiveDrill] = useState(0);
  const drills = NOORANI_DRILLS[lesson.id] ?? [];
  const [exerciseScores, setExerciseScores] = useState<Record<string, number>>({});
  const totalLessonScore = Object.values(exerciseScores).reduce((a, b) => a + b, 0);

  const handleExerciseComplete = (exerciseId: string) => (score: number) => {
    setExerciseScores(prev => {
      // Only record the first attempt per exercise so progression is deterministic.
      if (prev[exerciseId] !== undefined) return prev;
      return { ...prev, [exerciseId]: score };
    });
  };

  const tabs: { id: TabType; label: string; icon: typeof BookOpen; count?: number }[] = [
    { id: "theory", label: "Theory", icon: BookOpen, count: lesson.theory.length },
    ...(lesson.letterGrid ? [{ id: "grid" as TabType, label: "Letter Grid", icon: Grid3X3, count: lesson.letterGrid.flat().length }] : []),
    ...(drills.length ? [{ id: "drills" as TabType, label: "Drills", icon: Target, count: drills.length }] : []),
    { id: "practice", label: "Practice", icon: Dumbbell, count: lesson.practiceWords.length },
    { id: "exercises", label: "Quiz", icon: Trophy, count: lesson.exercises.length },
  ];

  if (isLocked) {
    return (
      <Card className="bg-card/50 backdrop-blur-md border-border/40 p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8 text-muted-foreground/50" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Lesson Locked</h3>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Complete the prerequisite lessons to unlock this content.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {lesson.prerequisites.map(prereqId => (
            <Badge key={prereqId} variant="secondary" className="text-xs">
              Lesson {prereqId}
            </Badge>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
              {lesson.cdTrack}
            </Badge>
            <span className="text-[10px] text-muted-foreground">{lesson.estimatedMinutes} min</span>
          </div>
          <h2 className="text-xl font-bold text-foreground">{lesson.title}</h2>
          <p className="text-sm font-arabic text-muted-foreground" dir="rtl">{lesson.titleAr}</p>
          <p className="text-xs text-muted-foreground mt-1">{lesson.description}</p>
        </div>
        {totalLessonScore > 0 && (
          <Badge className="bg-primary/10 text-primary border-primary/20">
            {totalLessonScore} XP
          </Badge>
        )}
      </div>

      <div className="flex gap-1 bg-muted/20 p-1 rounded-lg">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-all",
              activeTab === tab.id
                ? "bg-card/80 text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground/70"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.count !== undefined && (
              <span className="text-[10px] bg-muted/50 px-1.5 py-0.5 rounded-full">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-4 animate-fade-in-up">
        {activeTab === "theory" && (
          <div className="space-y-3">
            {lesson.theory.map((card, idx) => (
              <TheoryCardComponent key={card.id} card={card} index={idx} />
            ))}
          </div>
        )}

        {activeTab === "grid" && lesson.letterGrid && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Tap any letter to hear its pronunciation
              </p>
              <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
                {lesson.letterGrid.flat().length} items
              </span>
            </div>
            <LetterGrid grid={lesson.letterGrid} />
          </div>
        )}

        {activeTab === "drills" && drills.length > 0 && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
              {drills.map((drill, idx) => (
                <button
                  key={`${drill.kind}-${idx}`}
                  onClick={() => setActiveDrill(idx)}
                  className={cn(
                    "shrink-0 px-3 py-1.5 rounded-full text-[11px] border transition-colors",
                    activeDrill === idx
                      ? "bg-primary/15 border-primary/40 text-primary"
                      : "bg-background/30 border-border/40 text-muted-foreground",
                  )}
                >
                  {DRILL_LABEL[drill.kind]}
                </button>
              ))}
            </div>

            <DrillRenderer
              key={`${lesson.id}-${activeDrill}`}
              drill={drills[activeDrill]}
              lessonId={lesson.id}
              onComplete={handleExerciseComplete(`drill-${activeDrill}`)}
            />
          </div>
        )}

        {activeTab === "practice" && (
          <PracticeWords words={lesson.practiceWords} />
        )}

        {activeTab === "exercises" && (
          <div className="space-y-4">
            {lesson.exercises.map((exercise, idx) => (
              <div key={exercise.id}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-bold text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
                    Q{idx + 1}
                  </span>
                </div>
                <ExerciseCard
                  exercise={exercise}
                  onComplete={handleExerciseComplete(exercise.id)}
                />
              </div>
            ))}

            {Object.keys(exerciseScores).length >= lesson.exercises.length && onComplete && (
              <Button
                onClick={onComplete}
                className="w-full h-12 text-sm font-semibold bg-gradient-to-r from-primary to-primary/80"
              >
                <Trophy className="w-4 h-4 mr-2" />
                Complete Lesson — Earn {totalLessonScore} XP
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
