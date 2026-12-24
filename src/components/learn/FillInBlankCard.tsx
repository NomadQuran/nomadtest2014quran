import React, { useState, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useFillInBlankQuiz, FillInBlankQuestion } from '@/hooks/useFillInBlankQuiz';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { useQuran } from '@/context/QuranContext';

interface FillInBlankCardProps {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  transliteration?: string | undefined;
  onCorrect: () => void;
  onIncorrect: () => void;
}

const FillInBlankCard: React.FC<FillInBlankCardProps> = ({
  surahNumber,
  ayahNumber,
  surahName,
  transliteration,
  onCorrect,
  onIncorrect,
}) => {
  const { showTransliteration } = useQuran();
  const { generateQuestion, loading: questionLoading, error: questionError } = useFillInBlankQuiz();
  const { isPlaying, isLoading: audioLoading, play } = useQuranAudio();
  
  const [question, setQuestion] = useState<FillInBlankQuestion | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [failedToGenerate, setFailedToGenerate] = useState(false);
  const loadingTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Generate question when ayah changes - use refs to avoid dependency issues
  const surahRef = React.useRef(surahNumber);
  const ayahRef = React.useRef(ayahNumber);
  
  useEffect(() => {
    // Only regenerate if surah or ayah actually changed
    if (surahRef.current !== surahNumber || ayahRef.current !== ayahNumber) {
      surahRef.current = surahNumber;
      ayahRef.current = ayahNumber;
      setQuestion(null);
      setSelectedChoice(null);
      setShowResult(false);
      setFailedToGenerate(false);
    }
    
    const loadQuestion = async () => {
      const q = await generateQuestion(surahNumber, ayahNumber);
      if (q) {
        if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current);
        setQuestion(q);
        setSelectedChoice(null);
        setShowResult(false);
        setFailedToGenerate(false);
      } else {
        // Question couldn't be generated (too few words or network error) - auto-skip
        setFailedToGenerate(true);
        setTimeout(() => {
          onCorrect();
        }, 1500);
      }
    };
    // Set a timeout to auto-skip if loading takes too long
    if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current);
    loadingTimeoutRef.current = setTimeout(() => {
      setFailedToGenerate(true);
      setTimeout(() => onCorrect(), 500);
    }, 8000);

    loadQuestion();

    return () => {
      if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, ayahNumber]);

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

  if (failedToGenerate) {
    return (
      <div
        className="w-full max-w-md mx-auto rounded-3xl p-6 shadow-card border backdrop-blur-md"
        data-opc="learn-fill" style={{ backgroundColor: 'hsl(var(--learn-studio-fill-bg) / calc(calc(0.95 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-fill-border) / calc(calc(0.6 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-border-a, 1)))' }}
      >
        <div className="flex flex-col items-center justify-center h-48 gap-3">
          <p className="text-muted-foreground text-sm text-center">
            {questionError === 'too_few_words' 
              ? 'This verse is too short for fill-in-the-blank' 
              : 'Could not load this question'}
          </p>
          <p className="text-xs text-muted-foreground">Skipping automatically...</p>
        </div>
      </div>
    );
  }

  if (questionLoading || !question) {
    return (
      <div
        className="w-full max-w-md mx-auto rounded-3xl p-6 shadow-card border backdrop-blur-md"
        data-opc="learn-fill" style={{ backgroundColor: 'hsl(var(--learn-studio-fill-bg) / calc(calc(0.95 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-fill-border) / calc(calc(0.6 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-border-a, 1)))' }}
      >
        <div className="flex flex-col items-center justify-center h-48 gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          {questionError && (
            <Button variant="ghost" size="sm" onClick={() => {
              setFailedToGenerate(true);
              setTimeout(() => onCorrect(), 500);
            }}>
              Skip this question
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-md mx-auto rounded-3xl p-6 shadow-card border backdrop-blur-md"
      data-opc="learn-fill" style={{ backgroundColor: 'hsl(var(--learn-studio-fill-bg) / calc(calc(0.95 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-fill-border) / calc(calc(0.6 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-border-a, 1)))' }}
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm" style={{ color: 'hsl(var(--learn-studio-fill-header) / var(--learn-studio-fill-header-a, 1))' }}>{surahName} : {ayahNumber}</span>
        <Button 
          variant="ghost" 
          size="icon"
          onClick={playAudio}
          disabled={audioLoading}
          className={cn(isPlaying && "text-primary")}
          style={{ color: !isPlaying ? 'hsl(var(--learn-studio-fill-icon) / var(--learn-studio-fill-icon-a, 1))' : undefined }}
        >
          {audioLoading ? (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <Volume2 className={cn("w-5 h-5", isPlaying && "animate-pulse")} />
          )}
        </Button>
      </div>

      <p className="text-center mb-4 text-sm" style={{ color: 'hsl(var(--learn-studio-fill-prompt) / var(--learn-studio-fill-prompt-a, 1))' }}>Complete the verse:</p>

      {/* Word-by-word display with hidden word - Arabic only */}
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
                
              )}
            >
              <span
                className={cn(
                  "arabic-text text-lg",
                  isHidden && !isRevealed && "opacity-0 select-none",
                  isRevealed && "text-primary font-semibold"
                )}
                style={!isRevealed && !isHidden ? { color: 'hsl(var(--learn-studio-fill-word-text) / var(--learn-studio-fill-word-text-a, 1))' } : undefined}
              >
                {isHidden && !isRevealed ? '؟' : word.text}
              </span>
            </div>
          );
        })}
      </div>

      {showTransliteration && transliteration && (
        <p className="text-sm italic text-center mb-4 px-2" style={{ color: 'hsl(var(--learn-studio-fill-transliteration) / var(--learn-studio-fill-transliteration-a, 1))' }}>
          {transliteration}
        </p>
      )}

      {/* Choices - Arabic only */}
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
                "p-3 rounded-xl border-2 text-lg transition-all arabic-text",
                showResult && isCorrect && "border-primary bg-primary/10 text-primary",
                showResult && isSelected && !isCorrect && "border-destructive bg-destructive/10 text-destructive",
                !showResult && "border-border hover:border-primary/50 active:scale-95"
              )}
              style={!showResult ? { color: 'hsl(var(--learn-studio-fill-choice-text) / var(--learn-studio-fill-choice-text-a, 1))', backgroundColor: 'hsl(var(--learn-studio-fill-choice-bg) / calc(0.5 * var(--learn-studio-fill-choice-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-fill-choice-border) / calc(0.6 * var(--learn-studio-fill-choice-border-a, 1)))' } : undefined}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default FillInBlankCard;
