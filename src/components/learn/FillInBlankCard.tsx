import React, { useState, useEffect } from 'react';
import { Volume2, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useFillInBlankQuiz, FillInBlankQuestion } from '@/hooks/useFillInBlankQuiz';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface FillInBlankCardProps {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  onCorrect: () => void;
  onIncorrect: () => void;
  useTajweed?: boolean;
}

const FillInBlankCard: React.FC<FillInBlankCardProps> = ({
  surahNumber,
  ayahNumber,
  surahName,
  onCorrect,
  onIncorrect,
  useTajweed = false,
}) => {
  const { generateQuestion, loading: questionLoading } = useFillInBlankQuiz();
  const { isPlaying, isLoading: audioLoading, play } = useQuranAudio();
  
  const [question, setQuestion] = useState<FillInBlankQuestion | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Generate question when ayah changes
  useEffect(() => {
    const loadQuestion = async () => {
      const q = await generateQuestion(surahNumber, ayahNumber);
      setQuestion(q);
      setSelectedChoice(null);
      setShowResult(false);
      setShowHint(false);
    };
    loadQuestion();
  }, [surahNumber, ayahNumber, generateQuestion]);

  const handleChoice = (index: number) => {
    if (showResult || !question) return;
    
    triggerHaptic('light');
    setSelectedChoice(index);
    setShowResult(true);
    
    const isCorrect = index === question.correctChoiceIndex;
    
    setTimeout(() => {
      if (isCorrect) {
        triggerHaptic('success');
        onCorrect();
      } else {
        triggerHaptic('error');
        onIncorrect();
      }
    }, 1000);
  };

  const playAudio = async () => {
    await play(surahNumber, ayahNumber);
  };

  if (questionLoading || !question) {
    return (
      <div className="w-full max-w-md mx-auto bg-card rounded-3xl p-6 shadow-card border border-border">
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto bg-card rounded-3xl p-6 shadow-card border border-border">
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">{surahName} : {ayahNumber}</span>
        <Button 
          variant="ghost" 
          size="icon"
          onClick={playAudio}
          disabled={audioLoading}
          className={cn(isPlaying && "text-primary")}
        >
          {audioLoading ? (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <Volume2 className={cn("w-5 h-5", isPlaying && "animate-pulse")} />
          )}
        </Button>
      </div>

      <p className="text-muted-foreground text-center mb-4 text-sm">Complete the verse:</p>

      {/* Word-by-word display with hidden word */}
      <div className="flex flex-wrap gap-2 justify-center py-4 mb-6" dir="rtl">
        {question.displayWords.map((word, index) => {
          const isHidden = index === question.hiddenWordIndex;
          const isRevealed = showResult && isHidden;
          
          return (
            <div
              key={word.id}
              className={cn(
                "flex flex-col items-center p-2 rounded-lg min-w-[60px] transition-all",
                isHidden && !isRevealed && "bg-primary/10 border-2 border-dashed border-primary",
                isRevealed && selectedChoice === question.correctChoiceIndex && "bg-primary/20 border-2 border-primary",
                isRevealed && selectedChoice !== question.correctChoiceIndex && "bg-destructive/20 border-2 border-destructive",
                !isHidden && "bg-muted/30"
              )}
            >
              <span className={cn(
                useTajweed ? "tajweed-text" : "arabic-text",
                "text-lg",
                isHidden && !isRevealed && "opacity-0 select-none",
                isRevealed && "text-primary font-semibold"
              )}>
                {isHidden && !isRevealed ? '؟' : word.text}
              </span>
              {word.translation && (
                <span className="text-[10px] text-muted-foreground text-center leading-tight mt-1" dir="ltr">
                  {isHidden && !isRevealed ? '?' : word.translation}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Hint */}
      {showHint && !showResult && (
        <p className="text-center text-sm text-muted-foreground mb-4 italic">
          Translation: "{question.hiddenWord.translation}"
        </p>
      )}

      {/* Choices */}
      <div className="grid grid-cols-2 gap-3">
        {question.choices.map((choice, index) => {
          const isCorrect = index === question.correctChoiceIndex;
          const isSelected = index === selectedChoice;
          
          return (
            <button
              key={index}
              onClick={() => handleChoice(index)}
              disabled={showResult}
              className={cn(
                "p-3 rounded-xl border-2 text-lg transition-all",
                useTajweed ? "tajweed-text" : "arabic-text",
                showResult && isCorrect && "border-primary bg-primary/10 text-primary",
                showResult && isSelected && !isCorrect && "border-destructive bg-destructive/10 text-destructive",
                !showResult && "border-border hover:border-primary/50 active:scale-95"
              )}
            >
              {choice}
            </button>
          );
        })}
      </div>

      {/* Hint button */}
      {!showResult && !showHint && (
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setShowHint(true)}
          className="w-full mt-4"
        >
          <Lightbulb className="w-4 h-4 mr-2" />
          Show Hint
        </Button>
      )}
    </div>
  );
};

export default FillInBlankCard;
