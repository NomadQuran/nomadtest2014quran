import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Trophy, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { namesOfAllah, NameOfAllah } from '@/data/namesOfAllah';
import { cn } from '@/lib/utils';

interface NamesOfAllahChallengeQuizProps {
  sessionLimit: number;
  opponentName: string;
  onComplete: (score: number) => void;
  onClose: () => void;
}

const NamesOfAllahChallengeQuiz: React.FC<NamesOfAllahChallengeQuizProps> = ({
  sessionLimit,
  opponentName,
  onComplete,
  onClose,
}) => {
  const [questions, setQuestions] = useState<NameOfAllah[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [choices, setChoices] = useState<{ label: string; isCorrect: boolean }[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const hasSetup = useRef(false);

  useEffect(() => {
    document.body.dataset["hideBottomNav"] = '1';
    return () => { delete document.body.dataset["hideBottomNav"]; };
  }, []);

  useEffect(() => {
    if (hasSetup.current) return;
    hasSetup.current = true;

    const count = Math.min(sessionLimit, namesOfAllah.length);
    const shuffled = [...namesOfAllah].sort(() => Math.random() - 0.5).slice(0, count);
    setQuestions(shuffled);
    if (shuffled.length > 0) setupQuestion(shuffled, 0);
  }, [sessionLimit]);

  const setupQuestion = (q: NameOfAllah[], index: number) => {
    const correct = q[index];
    // Randomly choose question type: meaning or arabic
    const type = Math.random() > 0.5 ? 'meaning' : 'arabic';

    const others = namesOfAllah
      .filter(n => n.id !== correct!.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    let tagged: { label: string; isCorrect: boolean }[];
    if (type === 'meaning') {
      tagged = [
        ...others.map(n => ({ label: n.meaning, isCorrect: false })),
        { label: correct!.meaning, isCorrect: true },
      ];
    } else {
      tagged = [
        ...others.map(n => ({ label: n.transliteration, isCorrect: false })),
        { label: correct!.transliteration, isCorrect: true },
      ];
    }

    setChoices(tagged.sort(() => Math.random() - 0.5));
    setSelectedChoice(null);
    setShowResult(false);
  };

  const handleChoice = (index: number) => {
    if (showResult) return;
    setSelectedChoice(index);
    setShowResult(true);

    const isCorrect = choices[index]!.isCorrect;
    if (isCorrect) setScore(prev => prev + 1);

    setTimeout(() => {
      const nextIndex = currentIndex + 1;
      if (nextIndex >= questions.length) {
        const finalScore = isCorrect ? score + 1 : score;
        setIsComplete(true);
        onComplete(finalScore);
      } else {
        setCurrentIndex(nextIndex);
        setupQuestion(questions, nextIndex);
      }
    }, 1200);
  };

  if (isComplete) {
    const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="p-6 max-w-sm w-full text-center space-y-4">
          <Trophy className="w-12 h-12 text-primary mx-auto" />
          <h2 className="text-xl font-bold">Challenge Complete!</h2>
          <p className="text-muted-foreground text-sm">
            99 Names vs {opponentName}
          </p>
          <div className="text-4xl font-bold text-primary">{score}/{questions.length}</div>
          <p className="text-sm text-muted-foreground">{percentage}% correct</p>
          <Button className="w-full" onClick={onClose}>Back to Challenges</Button>
        </Card>
      </div>
    );
  }

  const current = questions[currentIndex];
  if (!current) return null;

  // Determine question type based on choices content
  const isMeaningQuestion = namesOfAllah.some(n => n.meaning === choices[0]?.label) ||
    namesOfAllah.some(n => n.meaning === choices[1]?.label);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          <Button size="icon" variant="ghost" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <p className="font-semibold text-sm">99 Names Challenge</p>
            <p className="text-xs text-muted-foreground">vs {opponentName}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-primary">{score}/{currentIndex}</p>
            <p className="text-[10px] text-muted-foreground">{currentIndex + 1}/{questions.length}</p>
          </div>
        </div>
        <Progress value={((currentIndex + 1) / questions.length) * 100} className="mt-2 max-w-lg mx-auto" />
      </div>

      {/* Question */}
      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        <Card className="p-6 text-center">
          <p className="text-xs text-muted-foreground mb-2">Name #{current.id}</p>
          <p className="arabic-text text-4xl mb-3" dir="rtl">{current.arabic}</p>
          {isMeaningQuestion ? (
            <p className="text-sm text-muted-foreground">{current.transliteration}</p>
          ) : (
            <p className="text-sm text-muted-foreground">{current.meaning}</p>
          )}
        </Card>

        <p className="text-sm font-medium text-center text-muted-foreground">
          {isMeaningQuestion ? 'Choose the correct meaning:' : 'Choose the correct name:'}
        </p>

        <div className="space-y-3">
          {choices.map((choice, i) => {
            const isSelected = selectedChoice === i;
            const isCorrectChoice = choice.isCorrect;

            return (
              <button
                key={i}
                onClick={() => handleChoice(i)}
                disabled={showResult}
                className={cn(
                  'w-full text-left p-4 rounded-xl border-2 transition-all text-sm leading-relaxed',
                  !showResult && 'border-border hover:border-primary/50 bg-card',
                  showResult && isCorrectChoice && 'border-primary bg-primary/10 text-primary',
                  showResult && isSelected && !isCorrectChoice && 'border-destructive bg-destructive/10 text-destructive',
                  showResult && !isSelected && !isCorrectChoice && 'opacity-50',
                )}
              >
                <div className="flex items-start gap-3">
                  <span className={cn(
                    "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                    showResult && isCorrectChoice && 'border-primary text-primary',
                    showResult && isSelected && !isCorrectChoice && 'border-destructive text-destructive',
                    !showResult && 'border-muted-foreground/30'
                  )}>
                    {showResult && isCorrectChoice ? <CheckCircle className="w-4 h-4" /> :
                     showResult && isSelected && !isCorrectChoice ? <XCircle className="w-4 h-4" /> :
                     String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1">{choice.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default NamesOfAllahChallengeQuiz;
