import React, { useState, useRef } from 'react';
import { ArrowLeft, Trophy, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { articlesOfIman, ArticleOfIman } from '@/data/articlesOfIman';
import { cn } from '@/lib/utils';

interface ImanChallengeQuizProps {
  sessionLimit: number;
  opponentName: string;
  onComplete: (score: number) => void;
  onClose: () => void;
}

const ImanChallengeQuiz: React.FC<ImanChallengeQuizProps> = ({
  sessionLimit,
  opponentName,
  onComplete,
  onClose,
}) => {
  const [questions, setQuestions] = useState<ArticleOfIman[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [choices, setChoices] = useState<{ label: string; isCorrect: boolean }[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [questionType, setQuestionType] = useState<'name' | 'description'>('name');
  const hasSetup = useRef(false);

  React.useEffect(() => {
    document.body.dataset["hideBottomNav"] = '1';
    return () => { delete document.body.dataset["hideBottomNav"]; };
  }, []);

  React.useEffect(() => {
    if (hasSetup.current) return;
    hasSetup.current = true;
    const count = Math.min(sessionLimit, articlesOfIman.length);
    const shuffled = [...articlesOfIman].sort(() => Math.random() - 0.5).slice(0, count);
    setQuestions(shuffled);
    if (shuffled.length > 0) setupQuestion(shuffled, 0);
  }, [sessionLimit]);

  const setupQuestion = (q: ArticleOfIman[], index: number) => {
    const correct = q[index];
    const type = Math.random() > 0.5 ? 'name' : 'description';
    setQuestionType(type);
    const others = articlesOfIman.filter(a => a.id !== correct!.id).sort(() => Math.random() - 0.5).slice(0, 3);
    const tagged = type === 'name'
      ? [...others.map(a => ({ label: a.name, isCorrect: false })), { label: correct!.name, isCorrect: true }]
      : [...others.map(a => ({ label: a.description, isCorrect: false })), { label: correct!.description, isCorrect: true }];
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
      const next = currentIndex + 1;
      if (next >= questions.length) {
        const finalScore = isCorrect ? score + 1 : score;
        setIsComplete(true);
        onComplete(finalScore);
      } else {
        setCurrentIndex(next);
        setupQuestion(questions, next);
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
          <p className="text-muted-foreground text-sm">6 Articles of Iman vs {opponentName}</p>
          <div className="text-4xl font-bold text-primary">{score}/{questions.length}</div>
          <p className="text-sm text-muted-foreground">{percentage}% correct</p>
          <Button className="w-full" onClick={onClose}>Back to Challenges</Button>
        </Card>
      </div>
    );
  }

  const current = questions[currentIndex];
  if (!current) return null;

  return (
    <div className="min-h-screen pb-20">
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          <Button size="icon" variant="ghost" onClick={onClose}><ArrowLeft className="w-5 h-5" /></Button>
          <div className="flex-1">
            <p className="font-semibold text-sm">6 Articles of Iman Challenge</p>
            <p className="text-xs text-muted-foreground">vs {opponentName}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-primary">{score}/{currentIndex}</p>
            <p className="text-[10px] text-muted-foreground">{currentIndex + 1}/{questions.length}</p>
          </div>
        </div>
        <Progress value={((currentIndex + 1) / questions.length) * 100} className="mt-2 max-w-lg mx-auto" />
      </div>
      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        <Card className="p-6 text-center">
          <p className="text-xs text-muted-foreground mb-2">Article #{current.id}</p>
          <p className="arabic-text text-3xl mb-3" dir="rtl">{current.arabic}</p>
          {questionType === 'name' ? (
            <p className="text-sm text-muted-foreground">{current.description}</p>
          ) : (
            <p className="text-lg font-semibold">{current.name}</p>
          )}
        </Card>
        <p className="text-sm font-medium text-center text-muted-foreground">
          {questionType === 'name' ? 'Choose the correct article:' : 'Choose the correct description:'}
        </p>
        <div className="space-y-3">
          {choices.map((choice, i) => {
            const isSelected = selectedChoice === i;
            const isCorrectChoice = choice.isCorrect;
            return (
              <button key={i} onClick={() => handleChoice(i)} disabled={showResult}
                className={cn(
                  'w-full text-left p-4 rounded-xl border-2 transition-all text-sm leading-relaxed',
                  !showResult && 'border-border hover:border-primary/50 bg-card',
                  showResult && isCorrectChoice && 'border-primary bg-primary/10 text-primary',
                  showResult && isSelected && !isCorrectChoice && 'border-destructive bg-destructive/10 text-destructive',
                  showResult && !isSelected && !isCorrectChoice && 'opacity-50',
                )}>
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

export default ImanChallengeQuiz;
