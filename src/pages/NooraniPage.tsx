import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import BackgroundLayer from "@/components/layout/BackgroundLayer";

import MiniPlayer from "@/components/layout/MiniPlayer";
import { LessonSelector } from "@/components/noorani/LessonSelector";
import { LessonViewer } from "@/components/noorani/LessonViewer";
import { ProgressBar } from "@/components/noorani/ProgressBar";
import { ResourceLibrary } from "@/components/noorani/ResourceLibrary";
import { NooraniPageDownload } from "@/components/noorani/NooraniPageDownload";
import { NooraniAudioDownload } from "@/components/noorani/NooraniAudioDownload";
import { ReviewQueue } from "@/components/noorani/ReviewQueue";
import { Button } from "@/components/ui/button";
import { NOORANI_CURRICULUM } from "@/data/nooraniCurriculum";
import { useNoorani } from "@/context/NooraniContext";
import { BookOpen, ArrowLeft, RotateCcw, Sparkles, PlayCircle } from "lucide-react";
import { getResume } from "@/lib/qaidaCellProgress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { hydrateQaidaCloud } from "@/lib/qaidaCloud";

export default function NooraniPage() {
  // Reopen on the lesson the learner last had open, like the Qa'idah apps do.
  const [activeLesson, setActiveLesson] = useState(() => getResume()?.lessonId ?? 1);
  const [resume] = useState(() => getResume());
  const { completedLessons, totalScore, completeLesson, isLessonUnlocked, unlockAll, resetProgress } = useNoorani();
  const navigate = useNavigate();

  useEffect(() => {
    void hydrateQaidaCloud();
  }, []);

  const completedIds = completedLessons.map(l => l.lessonId);
  const currentLesson = NOORANI_CURRICULUM.find(l => l.id === activeLesson);
  const allCompleted = completedIds.length === NOORANI_CURRICULUM.length;

  const handleComplete = () => {
    const lessonScore = 100;
    completeLesson(activeLesson, lessonScore);
    toast.success(`Lesson ${activeLesson} completed! +${lessonScore} XP`, {
      icon: <Sparkles className="w-4 h-4" />,
    });

    const nextLesson = NOORANI_CURRICULUM.find(l => l.id === activeLesson + 1);
    if (nextLesson && isLessonUnlocked(nextLesson.id)) {
      setTimeout(() => {
        setActiveLesson(nextLesson.id);
        toast.info(`Unlocked: Lesson ${nextLesson.id} — ${nextLesson.title}`);
      }, 1500);
    }
  };

  return (
    <div className="min-h-screen pb-24">
      <BackgroundLayer />

      <div className="relative z-10 max-w-3xl mx-auto px-4 pt-6 space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-card/60"
              onClick={() => navigate("/learn")}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                <h1 className="text-xl font-bold text-gradient-gold">Noorani Qa&apos;idah</h1>
              </div>
              <p className="text-xs text-muted-foreground">
                Al-Qawa&apos;id an-Nooraniyyah — Master Arabic Reading
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {allCompleted && (
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-full">
                COMPLETE
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                if (confirm("Reset all Noorani progress? This cannot be undone.")) {
                  resetProgress();
                  toast.info("Progress reset");
                }
              }}
            >
              <RotateCcw className="w-3 h-3 mr-1" />
              Reset
            </Button>
          </div>
        </header>

        {allCompleted && (
          <div className="bg-gradient-to-r from-amber-500/10 via-primary/10 to-emerald-500/10 border border-amber-500/20 rounded-xl p-4 text-center animate-fade-in-up">
            <Sparkles className="w-6 h-6 text-amber-400 mx-auto mb-2" />
            <h3 className="font-bold text-foreground">Mashallah! You completed all lessons!</h3>
            <p className="text-xs text-muted-foreground mt-1">
              You are ready to read the Quran with correct pronunciation.
            </p>
          </div>
        )}

        <ProgressBar
          lessons={NOORANI_CURRICULUM}
          completedLessonIds={completedIds}
          totalScore={totalScore}
        />

        {resume && resume.lessonId !== activeLesson && (
          <Button
            variant="outline"
            className="w-full justify-start gap-2 border-primary/30 bg-background/30"
            onClick={() => setActiveLesson(resume.lessonId)}
          >
            <PlayCircle className="w-4 h-4 text-primary" />
            Continue Lesson {resume.lessonId} — page {resume.page}
          </Button>
        )}

        <ReviewQueue onSelectLesson={setActiveLesson} />

        <NooraniPageDownload />
        <NooraniAudioDownload />

        <ResourceLibrary />

        {unlockAll && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              className="w-full border-primary/30 bg-background/30"
              onClick={() => navigate("/admin/noorani-annotator")}
            >
              Open annotation boxes
            </Button>
            <Button
              variant="outline"
              className="w-full border-primary/30 bg-background/30"
              onClick={() => navigate("/admin/noorani-audio")}
            >
              Open audio timing tool
            </Button>
          </div>
        )}

        <LessonSelector
          lessons={NOORANI_CURRICULUM}
          activeLesson={activeLesson}
          completedLessonIds={completedIds}
          unlockAll={unlockAll}
          onSelect={setActiveLesson}
        />

        {currentLesson && (
          <div className={cn("transition-all duration-300", activeLesson !== currentLesson.id && "opacity-50")}>
            <LessonViewer
              lesson={currentLesson}
              isLocked={!isLessonUnlocked(currentLesson.id)}
              onComplete={handleComplete}
            />
          </div>
        )}
      </div>

      <MiniPlayer />
    </div>
  );
}
