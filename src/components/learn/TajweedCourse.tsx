import { useState, useEffect } from 'react';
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
  Lightbulb,
  FileText,
  Sparkles,
  Loader2
} from 'lucide-react';
import { tajweedRules, tajweedCategories, type TajweedRule } from '@/data/tajweedRules';
import { useToast } from '@/hooks/use-toast';
import { useTajweedAudio } from '@/hooks/useTajweedAudio';

interface TajweedProgress {
  [key: string]: {
    learned: boolean;
    lastPracticed: string;
  };
}

const loadProgress = (): TajweedProgress => {
  try {
    const saved = localStorage.getItem('tajweed-rules-progress');
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const saveProgress = (progress: TajweedProgress) => {
  localStorage.setItem('tajweed-rules-progress', JSON.stringify(progress));
};

interface TajweedCourseProps {
  onClose: () => void;
}

const RuleCard = ({ 
  rule, 
  isLearned, 
  onClick 
}: { 
  rule: TajweedRule; 
  isLearned: boolean; 
  onClick: () => void;
}) => (
  <Card 
    className={`cursor-pointer transition-all hover:scale-[1.02] hover:shadow-lg ${
      isLearned ? 'bg-primary/10 border-primary/30' : ''
    }`}
    onClick={onClick}
  >
    <CardContent className="p-4">
      <div className="flex items-start gap-3">
        <div 
          className="w-3 h-3 rounded-full mt-1.5 shrink-0" 
          style={{ backgroundColor: rule.color || 'hsl(var(--primary))' }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-sm">{rule.name}</h3>
            {isLearned && <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />}
          </div>
          <p className="text-sm font-arabic text-muted-foreground">{rule.arabicName}</p>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{rule.definition}</p>
        </div>
      </div>
    </CardContent>
  </Card>
);

export const TajweedCourse = ({ onClose }: TajweedCourseProps) => {
  const [selectedRule, setSelectedRule] = useState<TajweedRule | null>(null);
  const [progress, setProgress] = useState<TajweedProgress>(loadProgress);
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [quizState, setQuizState] = useState({
    currentIndex: 0,
    score: 0,
    answered: false,
    selectedAnswer: '',
    questions: [] as TajweedRule[],
    currentChoices: [] as TajweedRule[],
    currentExample: null as { arabic: string; explanation: string } | null
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const { toast } = useToast();
  const { isPlaying: isAudioPlaying, isLoading: isAudioLoading, playingKey, play: playAudio, stop: stopAudio } = useTajweedAudio();

  // Scroll to top on mount and when content changes
  useEffect(() => {
    scrollToTopAll();
  }, []);

  useEffect(() => {
    scrollToTopAll();
  }, [selectedRule, mode, quizState.currentIndex]);

  const learnedCount = Object.values(progress).filter(p => p.learned).length;
  const progressPercent = (learnedCount / tajweedRules.length) * 100;

  const filteredRules = selectedCategory === 'all' 
    ? tajweedRules 
    : tajweedRules.filter(r => r.category === selectedCategory);

  const playExample = (surah: string | undefined, ayah: number | undefined, key: string) => {
    if (!surah || !ayah) return;
    if (playingKey === key) {
      stopAudio();
    } else {
      playAudio(surah, ayah, key);
    }
  };

  const markAsLearned = (rule: TajweedRule) => {
    const newProgress = {
      ...progress,
      [rule.id]: {
        learned: true,
        lastPracticed: new Date().toISOString()
      }
    };
    setProgress(newProgress);
    saveProgress(newProgress);
    
    const currentXP = parseInt(localStorage.getItem('quran-xp') || '0');
    localStorage.setItem('quran-xp', String(currentXP + 10));
    
    toast({
      title: "Rule learned! +10 XP",
      description: `You've learned ${rule.name}`,
    });
  };

  const generateChoicesForQuestion = (correctRule: TajweedRule): TajweedRule[] => {
    const sameCategory = tajweedRules.filter(r => r.category === correctRule.category && r.id !== correctRule.id);
    const others = tajweedRules.filter(r => r.category !== correctRule.category);
    
    const wrongChoices = [...sameCategory.slice(0, 2), ...others.slice(0, 1)]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    
    return [...wrongChoices, correctRule].sort(() => Math.random() - 0.5);
  };

  const startQuiz = () => {
    const shuffled = [...tajweedRules].sort(() => Math.random() - 0.5).slice(0, 10);
    const firstQuestion = shuffled[0];
    const firstExample = firstQuestion.examples[Math.floor(Math.random() * firstQuestion.examples.length)];
    setQuizState({
      currentIndex: 0,
      score: 0,
      answered: false,
      selectedAnswer: '',
      questions: shuffled,
      currentChoices: generateChoicesForQuestion(firstQuestion),
      currentExample: firstExample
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
      const xpEarned = quizState.score * 15;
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
      const nextExample = nextQuestion.examples[Math.floor(Math.random() * nextQuestion.examples.length)];
      setQuizState(prev => ({
        ...prev,
        currentIndex: nextIndex,
        answered: false,
        selectedAnswer: '',
        currentChoices: generateChoicesForQuestion(nextQuestion),
        currentExample: nextExample
      }));
    }
  };

  // Quiz View
  if (mode === 'quiz' && quizState.questions.length > 0 && quizState.currentExample) {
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
          <div className="px-4 py-6 pb-32 flex flex-col items-center gap-6">
            <div className="text-center w-full max-w-md">
              <p className="text-muted-foreground mb-4">Which Tajweed rule applies to this example?</p>
              <div className="text-4xl font-arabic mb-2">{quizState.currentExample.arabic}</div>
              <p className="text-sm text-muted-foreground">{quizState.currentExample.explanation}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 w-full max-w-md">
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
                    className="h-auto py-3 flex flex-col gap-0.5 items-start text-left"
                    onClick={() => handleQuizAnswer(choice.id)}
                    disabled={quizState.answered}
                  >
                    <span className="font-medium">{choice.name}</span>
                    <span className="text-xs font-arabic opacity-70">{choice.arabicName}</span>
                  </Button>
                );
              })}
            </div>

            {quizState.answered && (
              <div className="w-full max-w-md text-center">
                <p className="text-sm text-muted-foreground">
                  {quizState.selectedAnswer === currentQuestion.id
                    ? "Correct! "
                    : `The answer was: ${currentQuestion.name}. `}
                  {currentQuestion.definition}
                </p>
              </div>
            )}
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

  // Rule Detail View
  if (selectedRule) {
    const categoryInfo = tajweedCategories.find(c => c.id === selectedRule.category);
    
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col overflow-hidden">
        <div className="p-4 border-b flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setSelectedRule(null)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h2 className="font-semibold">{selectedRule.name}</h2>
            <p className="text-sm text-muted-foreground font-arabic">{selectedRule.arabicName}</p>
          </div>
          <Badge 
            variant="outline" 
            style={{ borderColor: selectedRule.color, color: selectedRule.color }}
          >
            {categoryInfo?.name}
          </Badge>
        </div>

      <div className="flex-1 overflow-y-auto scrollbar-none">
        <div className="p-6 space-y-6 pb-8">
            {/* Definition */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Definition
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p>{selectedRule.definition}</p>
              </CardContent>
            </Card>

            {/* Letters */}
            {selectedRule.letters && selectedRule.letters.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Applicable Letters</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {selectedRule.letters.map((letter, i) => (
                      <Badge 
                        key={i} 
                        variant="secondary" 
                        className="text-2xl font-arabic px-4 py-2"
                      >
                        {letter}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* How To Apply */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="h-4 w-4" />
                  How to Apply
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p>{selectedRule.howTo}</p>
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
                {selectedRule.examples.map((example, index) => (
                  <div 
                    key={index}
                    className="p-4 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-3xl font-arabic">{example.arabic}</div>
                      {example.surah && example.ayah && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => playExample(example.surah, example.ayah, `${selectedRule.id}-${index}`)}
                        >
                          {isAudioLoading && playingKey === `${selectedRule.id}-${index}` ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isAudioPlaying && playingKey === `${selectedRule.id}-${index}` ? (
                            <Volume2 className="h-4 w-4 text-primary animate-pulse" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </div>
                    <p className="text-sm">{example.explanation}</p>
                    {example.surah && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {example.surah} {example.ayah && `: ${example.ayah}`}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Tips */}
            <Card className="bg-primary/5 border-primary/20">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2 text-primary">
                  <Lightbulb className="h-4 w-4" />
                  Learning Tip
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="italic">{selectedRule.tips}</p>
              </CardContent>
            </Card>

            {/* Mark as Learned */}
            {!progress[selectedRule.id]?.learned && (
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => markAsLearned(selectedRule)}
              >
                <CheckCircle2 className="h-5 w-5 mr-2" />
                Mark as Learned (+10 XP)
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main List View
  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      <div className="p-4 border-b flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onClose}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h2 className="font-semibold">Tajweed Rules</h2>
          <p className="text-sm text-muted-foreground">Master Quranic recitation</p>
        </div>
        <Button onClick={startQuiz} size="sm" className="gap-2">
          <GraduationCap className="h-4 w-4" />
          Quiz
        </Button>
      </div>

      {/* Progress */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Progress</span>
          <span className="text-sm text-muted-foreground">
            {learnedCount}/{tajweedRules.length} rules learned
          </span>
        </div>
        <Progress value={progressPercent} className="h-2" />
      </div>

      {/* Category Tabs */}
      <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="border-b px-4 overflow-x-auto scrollbar-none shrink-0">
          <TabsList className="h-12 bg-transparent w-max inline-flex">
            <TabsTrigger value="all" className="text-xs shrink-0">All</TabsTrigger>
            {tajweedCategories.map(cat => (
              <TabsTrigger key={cat.id} value={cat.id} className="text-xs whitespace-nowrap shrink-0">
                {cat.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-none">
          <TabsContent value={selectedCategory} className="p-4 m-0 pb-24">
            {selectedCategory !== 'all' && (
              <div className="mb-4">
                <h3 className="font-semibold">
                  {tajweedCategories.find(c => c.id === selectedCategory)?.name}
                </h3>
                <p className="text-sm text-muted-foreground font-arabic">
                  {tajweedCategories.find(c => c.id === selectedCategory)?.arabicName}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {tajweedCategories.find(c => c.id === selectedCategory)?.description}
                </p>
              </div>
            )}
            
            <div className="grid gap-3">
              {filteredRules.map((rule) => (
                <RuleCard
                  key={rule.id}
                  rule={rule}
                  isLearned={progress[rule.id]?.learned || false}
                  onClick={() => setSelectedRule(rule)}
                />
              ))}
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};
