import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Volume2, CheckCircle2, XCircle, Lightbulb, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Exercise } from "@/data/nooraniCurriculum";

interface ExerciseCardProps {
  exercise: Exercise;
  audioBasePath?: string;
  onComplete?: (score: number) => void;
}

export function ExerciseCard({ exercise, audioBasePath = "/audio/noorani", onComplete }: ExerciseCardProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const playAudio = async () => {
    if (!exercise.audioKey) return;
    const audioUrl = `${audioBasePath}/${exercise.audioKey}.mp3`;
    setIsPlaying(true);
    
    try {
      const audio = new Audio(audioUrl);
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => setIsPlaying(false);
      await audio.play();
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSelect = (optionId: string) => {
    if (showResult) return;
    setSelectedOption(optionId);
    setShowResult(true);

    const isCorrect = exercise.options?.find(o => o.id === optionId)?.isCorrect ?? false;
    if (onComplete) {
      onComplete(isCorrect ? exercise.points : 0);
    }
  };

  const handleReset = () => {
    setSelectedOption(null);
    setShowResult(false);
    setShowHint(false);
  };

  const isCorrect = selectedOption
    ? exercise.options?.find(o => o.id === selectedOption)?.isCorrect
    : null;

  return (
    <Card className="bg-card/50 backdrop-blur-md border-border/40 p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">{exercise.question}</p>
          {exercise.questionAr && (
            <p className="text-sm font-arabic text-muted-foreground mt-1" dir="rtl">
              {exercise.questionAr}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {exercise.audioKey && (
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-8 w-8 rounded-full", isPlaying && "text-primary animate-pulse")}
              onClick={playAudio}
            >
              <Volume2 className="w-4 h-4" />
            </Button>
          )}
          {exercise.hint && (
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-8 w-8 rounded-full", showHint && "text-amber-500")}
              onClick={() => setShowHint(!showHint)}
            >
              <Lightbulb className="w-4 h-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full"
            onClick={handleReset}
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {showHint && exercise.hint && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 text-xs text-amber-200">
          <Lightbulb className="w-3 h-3 inline mr-1" />
          {exercise.hint}
        </div>
      )}

      {exercise.type === "multiple-choice" && exercise.options && (
        <div className="grid grid-cols-2 gap-2">
          {exercise.options.map((option) => {
            const isSelected = selectedOption === option.id;
            const showCorrect = showResult && option.isCorrect;
            const showWrong = showResult && isSelected && !option.isCorrect;

            return (
              <Button
                key={option.id}
                variant="outline"
                onClick={() => handleSelect(option.id)}
                disabled={showResult}
                className={cn(
                  "h-auto py-3 px-4 justify-center text-lg",
                  "border-border/40 bg-background/30",
                  "transition-all duration-200",
                  !showResult && "hover:bg-primary/5 hover:border-primary/30",
                  showCorrect && "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
                  showWrong && "bg-red-500/15 border-red-500/40 text-red-400"
                )}
              >
                <span className="flex items-center gap-2">
                  {showCorrect && <CheckCircle2 className="w-4 h-4" />}
                  {showWrong && <XCircle className="w-4 h-4" />}
                  <span
                    className="arabic-text"
                    style={{ fontFamily: "'KFGQPC HAFS Uthmanic Script', 'Scheherazade New', 'Amiri Quran', serif" }}
                  >
                    {option.text}
                  </span>
                </span>
              </Button>
            );
          })}
        </div>
      )}

      {exercise.type === "listen-select" && exercise.correctAnswer && (
        <div className="text-center space-y-3">
          <Button
            variant="outline"
            size="lg"
            className={cn(
              "rounded-full px-6 h-12",
              isPlaying && "animate-pulse border-primary"
            )}
            onClick={playAudio}
          >
            <Volume2 className={cn("w-5 h-5 mr-2", isPlaying && "animate-bounce")} />
            {isPlaying ? "Playing..." : "Play Audio"}
          </Button>

          {showResult && (
            <div className={cn(
              "p-3 rounded-lg text-sm",
              isCorrect
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border border-red-500/30 text-red-400"
            )}>
              {isCorrect ? (
                <span className="flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Correct! +{exercise.points} XP
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <XCircle className="w-4 h-4" />
                  Try again!
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <span className="text-[10px] text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
          {exercise.points} XP
        </span>
      </div>
    </Card>
  );
}
