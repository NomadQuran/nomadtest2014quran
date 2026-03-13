import React, { useState, useCallback } from 'react';
import { ArrowLeft, CheckCircle, XCircle, ChevronRight } from 'lucide-react';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { articlesOfIman, ArticleOfIman } from '@/data/articlesOfIman';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface ArticlesOfImanCourseProps {
  onClose: () => void;
}

type View = 'list' | 'detail' | 'quiz';

interface QuizState {
  questions: ArticleOfIman[];
  currentIndex: number;
  score: number;
  choices: { label: string; isCorrect: boolean }[];
  selected: number | null;
  showResult: boolean;
  complete: boolean;
  questionType: 'name' | 'description';
}

const ArticlesOfImanCourse: React.FC<ArticlesOfImanCourseProps> = ({ onClose }) => {
  const [view, setView] = useState<View>('list');
  const [selectedArticle, setSelectedArticle] = useState<ArticleOfIman | null>(null);
  const [quiz, setQuiz] = useState<QuizState | null>(null);

  const buildChoices = (correct: ArticleOfIman, type: 'name' | 'description') => {
    const others = articlesOfIman
      .filter(a => a.id !== correct.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const tagged = type === 'name'
      ? [...others.map(a => ({ label: a.name, isCorrect: false })), { label: correct.name, isCorrect: true }]
      : [...others.map(a => ({ label: a.description, isCorrect: false })), { label: correct.description, isCorrect: true }];

    return tagged.sort(() => Math.random() - 0.5);
  };

  const startQuiz = () => {
    const shuffled = [...articlesOfIman].sort(() => Math.random() - 0.5);
    const type: 'name' | 'description' = Math.random() > 0.5 ? 'name' : 'description';
    setQuiz({
      questions: shuffled,
      currentIndex: 0,
      score: 0,
      choices: buildChoices(shuffled[0], type),
      selected: null,
      showResult: false,
      complete: false,
      questionType: type,
    });
    setView('quiz');
  };

  const handleQuizChoice = useCallback((choiceIndex: number) => {
    setQuiz(prev => {
      if (!prev || prev.showResult) return prev;
      triggerHaptic('light');
      const isCorrect = prev.choices[choiceIndex].isCorrect;
      return { ...prev, selected: choiceIndex, showResult: true, score: isCorrect ? prev.score + 1 : prev.score };
    });

    setTimeout(() => {
      setQuiz(prev => {
        if (!prev) return null;
        const next = prev.currentIndex + 1;
        if (next >= prev.questions.length) {
          return { ...prev, complete: true };
        }
        const type: 'name' | 'description' = Math.random() > 0.5 ? 'name' : 'description';
        const correct = prev.questions[next];
        return {
          ...prev,
          currentIndex: next,
          choices: buildChoices(correct, type),
          selected: null,
          showResult: false,
          questionType: type,
        };
      });
    }, 1200);
  }, []);

  // Detail view
  if (view === 'detail' && selectedArticle) {
    return (
      <div className="fixed inset-0 bg-background z-50 overflow-auto">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
          <div className="flex items-center gap-3 max-w-lg mx-auto">
            <Button size="icon" variant="ghost" onClick={() => { setView('list'); setSelectedArticle(null); }}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <p className="font-semibold">Article #{selectedArticle.id}</p>
          </div>
        </div>
        <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
          <Card className="p-6 text-center space-y-3">
            <p className="arabic-text text-3xl" dir="rtl">{selectedArticle.arabic}</p>
            <p className="text-lg font-semibold">{selectedArticle.transliteration}</p>
            <p className="text-primary font-bold text-xl">{selectedArticle.name}</p>
          </Card>
          <Card className="p-5 space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Description</p>
            <p className="text-sm leading-relaxed">{selectedArticle.description}</p>
          </Card>
          <Card className="p-5 space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Details</p>
            <p className="text-sm leading-relaxed">{selectedArticle.details}</p>
          </Card>
        </div>
      </div>
    );
  }

  // Quiz view
  if (view === 'quiz' && quiz) {
    if (quiz.complete) {
      return (
        <div className="fixed inset-0 bg-background z-50 flex items-center justify-center px-4">
          <Card className="p-6 max-w-sm w-full text-center space-y-4">
            <CheckCircle className="w-12 h-12 text-primary mx-auto" />
            <h2 className="text-xl font-bold">Quiz Complete!</h2>
            <div className="text-4xl font-bold text-primary">{quiz.score}/{quiz.questions.length}</div>
            <p className="text-sm text-muted-foreground">{Math.round((quiz.score / quiz.questions.length) * 100)}% correct</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { setView('list'); setQuiz(null); }}>Back</Button>
              <Button className="flex-1" onClick={startQuiz}>Retry</Button>
            </div>
          </Card>
        </div>
      );
    }

    const current = quiz.questions[quiz.currentIndex];
    return (
      <div className="fixed inset-0 bg-background z-50 overflow-auto">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
          <div className="flex items-center gap-3 max-w-lg mx-auto">
            <Button size="icon" variant="ghost" onClick={() => { setView('list'); setQuiz(null); }}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1">
              <p className="font-semibold text-sm">6 Articles of Iman Quiz</p>
            </div>
            <p className="text-sm font-bold text-primary">{quiz.score}/{quiz.currentIndex + (quiz.showResult ? 1 : 0)}</p>
          </div>
          <Progress value={((quiz.currentIndex + 1) / quiz.questions.length) * 100} className="mt-2 max-w-lg mx-auto" />
        </div>
        <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
          <Card className="p-6 text-center">
            <p className="arabic-text text-3xl mb-2" dir="rtl">{current.arabic}</p>
            {quiz.questionType === 'name' ? (
              <p className="text-sm text-muted-foreground">{current.description}</p>
            ) : (
              <p className="text-lg font-semibold">{current.name}</p>
            )}
          </Card>
          <p className="text-sm font-medium text-center text-muted-foreground">
            {quiz.questionType === 'name' ? 'Choose the correct article:' : 'Choose the correct description:'}
          </p>
          <div className="space-y-3">
            {quiz.choices.map((choice, i) => {
              const isSelected = quiz.selected === i;
              const isCorrectChoice = choice.isCorrect;
              return (
                <button
                  key={i}
                  onClick={() => handleQuizChoice(i)}
                  disabled={quiz.showResult}
                  className={cn(
                    'w-full text-left p-4 rounded-xl border-2 transition-all text-sm leading-relaxed',
                    !quiz.showResult && 'border-border hover:border-primary/50 bg-card',
                    quiz.showResult && isCorrectChoice && 'border-primary bg-primary/10 text-primary',
                    quiz.showResult && isSelected && !isCorrectChoice && 'border-destructive bg-destructive/10 text-destructive',
                    quiz.showResult && !isSelected && !isCorrectChoice && 'opacity-50',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className={cn(
                      "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                      quiz.showResult && isCorrectChoice && 'border-primary text-primary',
                      quiz.showResult && isSelected && !isCorrectChoice && 'border-destructive text-destructive',
                      !quiz.showResult && 'border-muted-foreground/30'
                    )}>
                      {quiz.showResult && isCorrectChoice ? <CheckCircle className="w-4 h-4" /> :
                       quiz.showResult && isSelected && !isCorrectChoice ? <XCircle className="w-4 h-4" /> :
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
  }

  // List view
  return (
    <div className="fixed inset-0 bg-background z-50 overflow-auto">
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          <Button size="icon" variant="ghost" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <p className="font-semibold">6 Articles of Iman</p>
            <p className="text-xs text-muted-foreground">The pillars of faith</p>
          </div>
          <Button size="sm" onClick={startQuiz}>Quiz</Button>
        </div>
      </div>
      <div className="max-w-lg mx-auto px-4 py-4 space-y-3 pb-20">
        {articlesOfIman.map(article => (
          <button
            key={article.id}
            onClick={() => { setSelectedArticle(article); setView('detail'); scrollToTopAll(); }}
            className="w-full text-left"
          >
            <Card className="p-4 hover:border-primary/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                  {article.id}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm">{article.name}</p>
                    <span className="text-xs text-muted-foreground">({article.transliteration})</span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{article.description}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </div>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ArticlesOfImanCourse;
