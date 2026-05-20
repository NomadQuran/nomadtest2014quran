import { useState, useEffect } from 'react';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft, 
  Volume2, 
  CheckCircle2, 
  BookOpen,
  GraduationCap,
  ChevronRight,
  Star,
  Sparkles,
  Loader2
} from 'lucide-react';
import { harakat, harakatCategories, type Haraka } from '@/data/harakat';
import { useToast } from '@/hooks/use-toast';
import { useHarakatAudio } from '@/hooks/useHarakatAudio';

interface HarakatProgress {
  [key: string]: {
    learned: boolean;
    lastPracticed: string;
  };
}

const loadProgress = (): HarakatProgress => {
  try {
    const saved = localStorage.getItem('harakat-progress');
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const saveProgress = (progress: HarakatProgress) => {
  localStorage.setItem('harakat-progress', JSON.stringify(progress));
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'harakat_progress', progress);
    }
  });
};

interface HarakatCourseProps {
  onClose: () => void;
}

const HarakaCard = ({ 
  haraka, 
  isLearned, 
  onClick 
}: { 
  haraka: Haraka; 
  isLearned: boolean; 
  onClick: () => void;
}) => (
  <Card 
    className={`cursor-pointer transition-all hover:scale-105 hover:shadow-lg ${
      isLearned ? 'bg-primary/10 border-primary/30' : ''
    }`}
    onClick={onClick}
  >
    <CardContent className="p-4 text-center">
      <div className="text-4xl font-arabic mb-2">{haraka.withLetter}</div>
      <div className="text-xs text-muted-foreground mb-1">{haraka.symbol}</div>
      <div className="font-medium text-sm">{haraka.name}</div>
      <div className="text-xs text-muted-foreground font-arabic">{haraka.arabicName}</div>
      {isLearned && (
        <CheckCircle2 className="h-4 w-4 text-primary mx-auto mt-2" />
      )}
    </CardContent>
  </Card>
);

export const HarakatCourse = ({ onClose }: HarakatCourseProps) => {
  const [selectedHaraka, setSelectedHaraka] = useState<Haraka | null>(null);
  const [progress, setProgress] = useState<HarakatProgress>(loadProgress);
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [quizState, setQuizState] = useState({
    currentIndex: 0,
    score: 0,
    answered: false,
    selectedAnswer: '',
    questions: [] as Haraka[],
    currentChoices: [] as Haraka[]
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const { toast } = useToast();
  const { isPlaying, isLoading: audioLoading, play: playAudio, stop: stopAudio, currentHarakaId, getAudioInfo } = useHarakatAudio();

  // Scroll to top on mount and when content changes
  useEffect(() => {
    scrollToTopAll();
  }, [selectedHaraka, mode, quizState.currentIndex]);

  const learnedCount = Object.values(progress).filter(p => p.learned).length;
  const progressPercent = (learnedCount / harakat.length) * 100;

  const filteredHarakat = selectedCategory === 'all' 
    ? harakat 
    : harakat.filter(h => h.category === selectedCategory);

  const playPronunciation = async (haraka: Haraka) => {
    if (isPlaying) {
      stopAudio();
      return;
    }
    
    const success = await playAudio(haraka.id);
    if (!success) {
      toast({
        title: "Audio unavailable",
        description: "Could not load pronunciation audio",
        variant: "destructive"
      });
    }
  };

  const markAsLearned = (haraka: Haraka) => {
    const newProgress = {
      ...progress,
      [haraka.id]: {
        learned: true,
        lastPracticed: new Date().toISOString()
      }
    };
    setProgress(newProgress);
    saveProgress(newProgress);
    
    // Award XP
    const currentXP = parseInt(localStorage.getItem('quran-xp') || '0');
    localStorage.setItem('quran-xp', String(currentXP + 5));
    
    toast({
      title: "Mark learned! +5 XP",
      description: `You've learned ${haraka.name}`,
    });
  };

  const generateChoicesForQuestion = (correctHaraka: Haraka): Haraka[] => {
    const sameCategory = harakat.filter(h => h.category === correctHaraka.category && h.id !== correctHaraka.id);
    const others = harakat.filter(h => h.category !== correctHaraka.category);
    
    const wrongChoices = [...sameCategory.slice(0, 2), ...others.slice(0, 1)]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    
    return [...wrongChoices, correctHaraka].sort(() => Math.random() - 0.5);
  };

  const startQuiz = () => {
    const learnedHarakat = harakat.filter(h => progress[h.id]?.learned);
    
    if (learnedHarakat.length < 4) {
      toast({
        title: "Not enough learned",
        description: "Learn at least 4 harakat before taking the quiz",
        variant: "destructive"
      });
      return;
    }
    
    const shuffled = [...learnedHarakat].sort(() => Math.random() - 0.5).slice(0, 10);
    const firstQuestion = shuffled[0];
    setQuizState({
      currentIndex: 0,
      score: 0,
      answered: false,
      selectedAnswer: '',
      questions: shuffled,
      currentChoices: generateChoicesForQuestion(firstQuestion)
    });
    setMode('quiz');
  };

  const handleQuizAnswer = (answer: string) => {
    if (quizState.answered) return;
    
    const currentQuestion = quizState.questions[quizState.currentIndex];
    const isCorrect = answer === currentQuestion.id;
    
    setQuizState(prev => ({
      ...prev,
      answered: true,
      selectedAnswer: answer,
      score: isCorrect ? prev.score + 1 : prev.score
    }));
  };

  const nextQuizQuestion = () => {
    if (quizState.currentIndex + 1 >= quizState.questions.length) {
      // Quiz complete
      const xpEarned = quizState.score * 10;
      const currentXP = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXP + xpEarned));
      
      toast({
        title: `Quiz Complete! +${xpEarned} XP`,
        description: `You scored ${quizState.score}/${quizState.questions.length}`,
      });
      
      setMode('learn');
    } else {
      const nextIndex = quizState.currentIndex + 1;
      const nextQuestion = quizState.questions[nextIndex];
      setQuizState(prev => ({
        ...prev,
        currentIndex: nextIndex,
        answered: false,
        selectedAnswer: '',
        currentChoices: generateChoicesForQuestion(nextQuestion)
      }));
    }
  };

  // Quiz View
  if (mode === 'quiz' && quizState.questions.length > 0 && quizState.currentChoices.length > 0) {
    const currentQuestion = quizState.questions[quizState.currentIndex];

    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col overflow-hidden">
        <div className="p-4 border-b flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setMode('learn')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <Progress value={((quizState.currentIndex + 1) / quizState.questions.length) * 100} />
          </div>
          <Badge variant="secondary">
            {quizState.currentIndex + 1}/{quizState.questions.length}
          </Badge>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <div className="px-4 py-6 pb-8 flex flex-col items-center gap-8">
            <div className="text-center w-full">
              <p className="text-muted-foreground mb-4">What is this vowel mark?</p>
              <div className="text-8xl font-arabic mb-4">{currentQuestion.withLetter}</div>
              <div className="text-2xl text-muted-foreground">{currentQuestion.symbol}</div>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full max-w-md">
              {quizState.currentChoices.map((choice) => {
                const isCorrect = choice.id === currentQuestion.id;
                const isSelected = quizState.selectedAnswer === choice.id;

                return (
                  <Button
                    key={choice.id}
                    variant={quizState.answered
                      ? isCorrect
                        ? "default"
                        : isSelected
                          ? "destructive"
                          : "outline"
                      : "outline"
                    }
                    className="h-auto py-4 flex flex-col gap-1"
                    onClick={() => handleQuizAnswer(choice.id)}
                    disabled={quizState.answered}
                  >
                    <span className="font-medium">{choice.name}</span>
                    <span className="text-xs font-arabic">{choice.arabicName}</span>
                  </Button>
                );
              })}
            </div>
          </div>
        </div>

        {quizState.answered && (
          <div className="shrink-0 border-t border-border bg-background p-4">
            <div className="max-w-md mx-auto">
              <Button onClick={nextQuizQuestion} className="w-full">
                {quizState.currentIndex + 1 >= quizState.questions.length ? 'Finish' : 'Next'}
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Haraka Detail View
  if (selectedHaraka) {
    const categoryInfo = harakatCategories.find(c => c.id === selectedHaraka.category);
    
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col overflow-hidden">
        <div className="p-4 border-b flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setSelectedHaraka(null)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h2 className="font-semibold">{selectedHaraka.name}</h2>
            <p className="text-sm text-muted-foreground font-arabic">{selectedHaraka.arabicName}</p>
          </div>
          <Badge variant="outline">{categoryInfo?.name}</Badge>
        </div>

      <div className="flex-1 overflow-y-auto scrollbar-none">
        <div className="p-6 space-y-6 pb-8">
            {/* Main Display */}
            <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
              <CardContent className="p-8 text-center">
                <div className="text-8xl font-arabic mb-4">{selectedHaraka.withLetter}</div>
                <div className="text-3xl text-muted-foreground mb-4">{selectedHaraka.symbol}</div>
                {(() => {
                  const audioInfo = getAudioInfo(selectedHaraka.id);
                  return (
                    <div className="flex flex-col items-center gap-2">
                      <Button 
                        variant="outline" 
                        size="lg"
                        onClick={() => playPronunciation(selectedHaraka)}
                        disabled={audioLoading}
                        className="gap-2"
                      >
                        {audioLoading && currentHarakaId === selectedHaraka.id ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <Volume2 className={`h-5 w-5 ${isPlaying && currentHarakaId === selectedHaraka.id ? 'animate-pulse text-primary' : ''}`} />
                        )}
                        {isPlaying && currentHarakaId === selectedHaraka.id ? 'Playing...' : 'Listen to Example'}
                      </Button>
                      {audioInfo && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-arabic">{audioInfo.word}</span>
                          {' — '}
                          <span className="italic">{audioInfo.transliteration}</span>
                        </p>
                      )}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>

            {/* Pronunciation */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Volume2 className="h-4 w-4" />
                  Pronunciation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg">{selectedHaraka.pronunciation}</p>
              </CardContent>
            </Card>

            {/* Description */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="h-4 w-4" />
                  Description
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p>{selectedHaraka.description}</p>
              </CardContent>
            </Card>

            {/* Examples */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Examples
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {selectedHaraka.examples.map((example, index) => (
                  <div 
                    key={index}
                    className="p-4 rounded-lg bg-muted/50 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-medium">{example.meaning}</p>
                      <p className="text-sm text-muted-foreground">{example.transliteration}</p>
                    </div>
                    <div className="text-3xl font-arabic">{example.word}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Tips */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Star className="h-4 w-4" />
                  Learning Tip
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="italic">{selectedHaraka.tips}</p>
              </CardContent>
            </Card>

            {/* Mark as Learned */}
            {!progress[selectedHaraka.id]?.learned && (
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => markAsLearned(selectedHaraka)}
              >
                <CheckCircle2 className="h-5 w-5 mr-2" />
                Mark as Learned (+5 XP)
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main List View
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto scrollbar-none">
      {/* Re-paint the app background inside the overlay so underlying page
          content is fully covered while the background image stays visible. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-center"
        style={{
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--background) / 0.55) 0%, hsl(var(--background) / 0.78) 60%, hsl(var(--background) / 0.88) 100%)',
        }}
      />

      <div className="max-w-lg mx-auto px-4 pt-6 pb-10">
        {/* Back button */}
        <div className="mb-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="shrink-0 -ml-2 hover:bg-card/40"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </div>

        {/* Hero */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-3">
            <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-soft">
              <Sparkles className="w-6 h-6 text-primary" />
            </div>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Harakat & Vowels
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Learn the vowel marks of Quranic Arabic
          </p>
        </div>

        {/* Progress Card */}
        <div
          className="rounded-2xl p-5 mb-6 border border-border/60 shadow-soft"
          style={{
            backgroundColor: 'hsl(var(--card) / 0.55)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-1">
                Marks Learned
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {learnedCount}
                <span className="text-muted-foreground/60 font-medium text-lg">
                  {' / '}
                  {harakat.length}
                </span>
              </p>
            </div>
            <div className="text-right border-l border-border/40 pl-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-1">
                Categories
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {harakatCategories.length}
              </p>
            </div>
          </div>
          <div className="relative h-1.5 w-full rounded-full bg-muted/40 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-gold transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex justify-between mt-2 text-[11px] text-muted-foreground/70">
            <span>Progress</span>
            <span className="tabular-nums">{Math.round(progressPercent)}%</span>
          </div>
        </div>

        {/* Quiz CTA */}
        <button
          onClick={startQuiz}
          className="w-full rounded-2xl p-4 mb-6 border border-primary/30 flex items-center justify-between transition-all hover:border-primary/60 hover:-translate-y-0.5"
          style={{
            background:
              'linear-gradient(135deg, hsl(var(--primary) / 0.18), hsl(var(--primary) / 0.06))',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-primary" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">Start Quiz</p>
              <p className="text-sm text-muted-foreground">
                Test what you've learned
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-primary" />
        </button>

        {/* Category Tabs */}
        <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
          <div className="overflow-x-auto scrollbar-none -mx-1 px-1 mb-5">
            <TabsList
              className="h-11 rounded-xl border border-border/50 inline-flex w-max"
              style={{
                backgroundColor: 'hsl(var(--card) / 0.5)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
              }}
            >
              <TabsTrigger value="all" className="rounded-lg text-xs shrink-0">All</TabsTrigger>
              {harakatCategories.map(cat => (
                <TabsTrigger key={cat.id} value={cat.id} className="rounded-lg text-xs shrink-0">
                  {cat.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value={selectedCategory} className="m-0">
            {selectedCategory !== 'all' && (
              <div className="mb-4 px-1">
                <h3 className="font-semibold text-foreground">
                  {harakatCategories.find(c => c.id === selectedCategory)?.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {harakatCategories.find(c => c.id === selectedCategory)?.description}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              {filteredHarakat.map((haraka) => (
                <HarakaCard
                  key={haraka.id}
                  haraka={haraka}
                  isLearned={progress[haraka.id]?.learned || false}
                  onClick={() => setSelectedHaraka(haraka)}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};
