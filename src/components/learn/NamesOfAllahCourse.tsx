import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, CheckCircle, XCircle, GraduationCap, RotateCcw, Search } from 'lucide-react';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { namesOfAllah, NameOfAllah } from '@/data/namesOfAllah';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';

const PROGRESS_KEY = 'names-of-allah-progress';

interface NamesProgress {
  learned: number[];
  quizBest: number;
}

const loadProgress = (): NamesProgress => {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    return saved ? JSON.parse(saved) : { learned: [], quizBest: 0 };
  } catch {
    return { learned: [], quizBest: 0 };
  }
};

const saveProgress = (p: NamesProgress) => {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  // Sync to cloud
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'names_of_allah', p);
    }
  });
};

interface NamesOfAllahCourseProps {
  onClose: () => void;
}

type View = 'list' | 'detail' | 'quiz';

interface QuizState {
  questions: NameOfAllah[];
  currentIndex: number;
  score: number;
  choices: { label: string; isCorrect: boolean }[];
  selected: number | null;
  showResult: boolean;
  complete: boolean;
  quizType: 'meaning' | 'arabic';
}

const NamesOfAllahCourse: React.FC<NamesOfAllahCourseProps> = ({ onClose }) => {
  const [view, setView] = useState<View>('list');
  const [progress, setProgress] = useState<NamesProgress>(loadProgress);
  const [selectedName, setSelectedName] = useState<NameOfAllah | null>(null);
  const [search, setSearch] = useState('');
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [quizSize, setQuizSize] = useState(10);

  useEffect(() => { scrollToTopAll(); }, []);
  useEffect(() => { scrollToTopAll(); }, [view, quiz?.currentIndex]);
  useEffect(() => { saveProgress(progress); }, [progress]);

  const markLearned = (id: number) => {
    setProgress(prev => ({
      ...prev,
      learned: prev.learned.includes(id) ? prev.learned : [...prev.learned, id],
    }));
  };

  const filtered = search.trim()
    ? namesOfAllah.filter(n =>
        n.transliteration.toLowerCase().includes(search.toLowerCase()) ||
        n.meaning.toLowerCase().includes(search.toLowerCase()) ||
        n.arabic.includes(search)
      )
    : namesOfAllah;

  // ── Quiz logic ──
  const generateChoices = (correct: NameOfAllah, type: 'meaning' | 'arabic') => {
    const pool = namesOfAllah.filter(n => n.id !== correct.id);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    const label = (n: NameOfAllah) => type === 'meaning' ? n.meaning : n.arabic;
    const tagged = [
      ...shuffled.map(n => ({ label: label(n), isCorrect: false })),
      { label: label(correct), isCorrect: true },
    ].sort(() => Math.random() - 0.5);
    return tagged;
  };

  const startQuiz = (type: 'meaning' | 'arabic' = 'meaning') => {
    const learnedNames = namesOfAllah.filter(n => progress.learned.includes(n.id));
    if (learnedNames.length < 4) return; // Need at least 4 for choices
    const count = Math.min(quizSize, learnedNames.length);
    const shuffled = [...learnedNames].sort(() => Math.random() - 0.5).slice(0, count);
    const first = shuffled[0];
    setQuiz({
      questions: shuffled,
      currentIndex: 0,
      score: 0,
      choices: generateChoices(first, type),
      selected: null,
      showResult: false,
      complete: false,
      quizType: type,
    });
    setView('quiz');
  };

  const handleQuizChoice = (index: number) => {
    if (!quiz || quiz.showResult) return;
    const isCorrect = quiz.choices[index].isCorrect;
    triggerHaptic(isCorrect ? 'success' : 'error');

    const newScore = isCorrect ? quiz.score + 1 : quiz.score;
    setQuiz(prev => prev ? { ...prev, selected: index, showResult: true, score: newScore } : null);

    setTimeout(() => {
      const nextIndex = quiz.currentIndex + 1;
      if (nextIndex >= quiz.questions.length) {
        setQuiz(prev => prev ? { ...prev, complete: true } : null);
        setProgress(prev => ({ ...prev, quizBest: Math.max(prev.quizBest, newScore) }));
      } else {
        const next = quiz.questions[nextIndex];
        setQuiz(prev => prev ? {
          ...prev,
          currentIndex: nextIndex,
          choices: generateChoices(next, prev.quizType),
          selected: null,
          showResult: false,
        } : null);
      }
    }, 1200);
  };

  // ── Detail View ──
  if (view === 'detail' && selectedName) {
    return (
      <div className="fixed inset-0 bg-background z-50 overflow-auto">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
          <div className="flex items-center gap-3 max-w-lg mx-auto">
            <Button size="icon" variant="ghost" onClick={() => { setView('list'); setSelectedName(null); }}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1">
              <p className="font-semibold text-sm">Name #{selectedName.id}</p>
            </div>
          </div>
        </div>
        <div className="max-w-lg mx-auto px-4 py-8 text-center space-y-6">
          <p className="text-5xl font-arabic text-primary leading-relaxed">{selectedName.arabic}</p>
          <p className="text-xl font-semibold">{selectedName.transliteration}</p>
          <p className="text-muted-foreground">{selectedName.meaning}</p>
          <Button
            className="w-full"
            onClick={() => {
              markLearned(selectedName.id);
              triggerHaptic('success');
              // Go to next
              const next = namesOfAllah.find(n => n.id === selectedName.id + 1);
              if (next) {
                setSelectedName(next);
              } else {
                setView('list');
                setSelectedName(null);
              }
            }}
          >
            {progress.learned.includes(selectedName.id) ? <CheckCircle className="w-4 h-4 mr-2" /> : null}
            {progress.learned.includes(selectedName.id) ? 'Learned — Next' : 'Mark as Learned & Next'}
          </Button>
        </div>
      </div>
    );
  }

  // ── Quiz View ──
  if (view === 'quiz' && quiz) {
    if (quiz.complete) {
      const pct = Math.round((quiz.score / quiz.questions.length) * 100);
      return (
        <div className="fixed inset-0 bg-background z-50 overflow-auto flex items-center justify-center px-4">
          <Card className="p-6 max-w-sm w-full text-center space-y-4">
            <GraduationCap className="w-12 h-12 text-primary mx-auto" />
            <h2 className="text-xl font-bold">Quiz Complete!</h2>
            <div className="text-4xl font-bold text-primary">{quiz.score}/{quiz.questions.length}</div>
            <p className="text-sm text-muted-foreground">{pct}% correct • Best: {progress.quizBest}/10</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setView('list')}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button className="flex-1" onClick={() => startQuiz(quiz.quizType)}>
                <RotateCcw className="w-4 h-4 mr-1" /> Retry
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    const current = quiz.questions[quiz.currentIndex];
    const prompt = quiz.quizType === 'meaning'
      ? current.arabic
      : current.meaning;
    const promptLabel = quiz.quizType === 'meaning'
      ? 'What does this name mean?'
      : 'Which name matches this meaning?';

    return (
      <div className="fixed inset-0 bg-background z-50 overflow-auto">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
          <div className="flex items-center gap-3 max-w-lg mx-auto">
            <Button size="icon" variant="ghost" onClick={() => setView('list')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1">
              <p className="font-semibold text-sm">Names Quiz</p>
              <p className="text-xs text-muted-foreground">{quiz.currentIndex + 1}/{quiz.questions.length}</p>
            </div>
            <p className="text-sm font-bold text-primary">{quiz.score}/{quiz.currentIndex}</p>
          </div>
          <Progress value={((quiz.currentIndex + 1) / quiz.questions.length) * 100} className="mt-2 max-w-lg mx-auto" />
        </div>

        <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
          <Card className="p-6 text-center">
            {quiz.quizType === 'meaning' ? (
              <>
                <p className="text-4xl font-arabic text-primary mb-2">{prompt}</p>
                <p className="text-sm text-muted-foreground">{current.transliteration}</p>
              </>
            ) : (
              <p className="text-xl font-semibold">{prompt}</p>
            )}
          </Card>

          <p className="text-sm font-medium text-center text-muted-foreground">{promptLabel}</p>

          <div className="space-y-3">
            {quiz.choices.map((choice, i) => {
              const isSelected = quiz.selected === i;
              const isCorrect = choice.isCorrect;

              return (
                <button
                  key={i}
                  onClick={() => handleQuizChoice(i)}
                  disabled={quiz.showResult}
                  className={cn(
                    'w-full text-left p-4 rounded-xl border-2 transition-all text-sm leading-relaxed',
                    quiz.quizType === 'arabic' && 'text-right font-arabic text-xl',
                    !quiz.showResult && 'border-border hover:border-primary/50 bg-card',
                    quiz.showResult && isCorrect && 'border-primary bg-primary/10 text-primary',
                    quiz.showResult && isSelected && !isCorrect && 'border-destructive bg-destructive/10 text-destructive',
                    quiz.showResult && !isSelected && !isCorrect && 'opacity-50',
                  )}
                >
                  <div className="flex items-center gap-3" dir={quiz.quizType === 'arabic' ? 'rtl' : 'ltr'}>
                    <span className={cn(
                      "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold",
                      quiz.showResult && isCorrect && 'border-primary text-primary',
                      quiz.showResult && isSelected && !isCorrect && 'border-destructive text-destructive',
                      !quiz.showResult && 'border-muted-foreground/30'
                    )}>
                      {quiz.showResult && isCorrect ? <CheckCircle className="w-4 h-4" /> :
                       quiz.showResult && isSelected && !isCorrect ? <XCircle className="w-4 h-4" /> :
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

  // ── List View ──
  return (
    <div className="fixed inset-0 bg-background z-50 overflow-auto">
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          <Button size="icon" variant="ghost" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <p className="font-semibold text-sm">99 Names of Allah</p>
            <p className="text-xs text-muted-foreground">{progress.learned.length}/99 learned</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => startQuiz('meaning')} disabled={progress.learned.length < 4}>
            <GraduationCap className="w-4 h-4 mr-1" /> Quiz
          </Button>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        <Progress value={(progress.learned.length / 99) * 100} className="h-2" />

        {/* Quiz section */}
        {progress.learned.length < 4 ? (
          <p className="text-xs text-muted-foreground text-center">Learn at least 4 names to unlock quizzes</p>
        ) : (
          <div className="space-y-2">
            {/* Quiz size */}
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted-foreground">Questions:</p>
              {[5, 10, 15, 20, 99].map(size => (
                <button
                  key={size}
                  onClick={() => setQuizSize(size)}
                  disabled={progress.learned.length < size}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium border transition-all',
                    quizSize === size
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'border-border text-muted-foreground hover:border-primary/50',
                    progress.learned.length < size && 'opacity-40 cursor-not-allowed'
                  )}
                >
                  {size}
                </button>
              ))}
            </div>
            {/* Quiz mode buttons */}
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => startQuiz('meaning')}>
                Meaning Quiz
              </Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={() => startQuiz('arabic')}>
                Arabic Quiz
              </Button>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search names..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Names grid */}
        <div className="grid grid-cols-1 gap-2">
          {filtered.map(name => {
            const isLearned = progress.learned.includes(name.id);
            return (
              <button
                key={name.id}
                onClick={() => { setSelectedName(name); setView('detail'); }}
                className={cn(
                  'w-full bg-card rounded-xl p-4 border transition-all text-left relative overflow-hidden',
                  isLearned ? 'border-primary/50 hover:border-primary' : 'border-border hover:border-primary/50'
                )}
              >
                <div className="flex items-center gap-4">
                  <span className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                    isLearned ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                  )}>
                    {name.id}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm truncate">{name.transliteration}</p>
                      <p className="font-arabic text-lg text-primary flex-shrink-0">{name.arabic}</p>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{name.meaning}</p>
                  </div>
                  {isLearned && <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default NamesOfAllahCourse;
