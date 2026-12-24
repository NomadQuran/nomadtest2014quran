import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowLeft, Volume2, CheckCircle2, ArrowRight, BookOpen, Sparkles, Target, Lightbulb, Eye, Ear, PenTool, Loader2, Pencil, Clock, RotateCcw, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { arabicAlphabet, ArabicLetter, letterGroups } from '@/data/arabicAlphabet';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { useArabicLetterAudio } from '@/hooks/useArabicLetterAudio';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import LetterTracingCanvas from './LetterTracingCanvas';
import ArabicCourseStats, { updateReviewStats } from './ArabicCourseStats';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const ALPHABET_PROGRESS_KEY = 'learn-arabic-quran-progress';

// Spaced repetition constants (SM-2 algorithm inspired)
const MIN_EASE_FACTOR = 1.3;
const DEFAULT_EASE_FACTOR = 2.5;
const INITIAL_INTERVAL = 1; // 1 day
const MAX_INTERVAL = 365; // 1 year max

interface LetterProgress {
  learned: boolean;
  practiceCount: number;
  quizScore: number;
  lastPracticed?: string | undefined;
  // Spaced repetition fields
  nextReview?: string | undefined; // ISO date string
  interval: number; // days until next review
  easeFactor: number; // multiplier for interval
  consecutiveCorrect: number; // streak of correct answers
}

interface CourseProgress {
  letters: { [letterId: string]: LetterProgress };
  currentLesson: number;
  completedLessons: string[];
}

const getDefaultLetterProgress = (): LetterProgress => ({
  learned: false,
  practiceCount: 0,
  quizScore: 0,
  interval: INITIAL_INTERVAL,
  easeFactor: DEFAULT_EASE_FACTOR,
  consecutiveCorrect: 0,
});

const defaultProgress: CourseProgress = {
  letters: {},
  currentLesson: 0,
  completedLessons: [],
};

const loadProgress = (): CourseProgress => {
  try {
    const saved = localStorage.getItem(ALPHABET_PROGRESS_KEY);
    return saved ? JSON.parse(saved) : defaultProgress;
  } catch {
    return defaultProgress;
  }
};

const saveProgress = (progress: CourseProgress) => {
  localStorage.setItem(ALPHABET_PROGRESS_KEY, JSON.stringify(progress));
};

// Calculate next review date based on performance (SM-2 inspired algorithm)
const calculateNextReview = (
  current: LetterProgress,
  quality: number // 0-5, where 5 is perfect recall
): Partial<LetterProgress> => {
  let { interval, easeFactor, consecutiveCorrect } = current;
  
  if (quality >= 3) {
    // Correct answer
    consecutiveCorrect++;
    if (consecutiveCorrect === 1) {
      interval = 1;
    } else if (consecutiveCorrect === 2) {
      interval = 3;
    } else {
      interval = Math.min(Math.round(interval * easeFactor), MAX_INTERVAL);
    }
    
    // Adjust ease factor based on quality
    easeFactor = Math.max(MIN_EASE_FACTOR, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  } else {
    // Incorrect answer - reset
    consecutiveCorrect = 0;
    interval = 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, easeFactor - 0.2);
  }
  
  const nextReview = new Date();
  nextReview.setDate(nextReview.getDate() + interval);
  
  return {
    interval,
    easeFactor,
    consecutiveCorrect,
    nextReview: nextReview.toISOString(),
  };
};

// Check if a letter is due for review
const isDueForReview = (progress: LetterProgress | undefined): boolean => {
  if (!progress?.learned || !progress.nextReview) return false;
  return new Date(progress.nextReview) <= new Date();
};

// Get letters due for review
const getLettersDueForReview = (courseProgress: CourseProgress): ArabicLetter[] => {
  return arabicAlphabet.filter(letter => {
    const progress = courseProgress.letters[letter.id];
    return isDueForReview(progress);
  });
};

interface LearnArabicCourseProps {
  onClose: () => void;
}

// Lesson structure for progressive learning
const lessons = [
  {
    id: 'intro',
    title: 'Introduction to Arabic',
    description: 'Understanding the Arabic writing system',
    letters: [],
    content: {
      overview: 'Arabic is written from right to left. The alphabet has 28 letters, and most letters connect to each other in words.',
      tips: [
        'Each letter has up to 4 forms depending on its position in a word',
        'Arabic is a consonantal language - vowels are shown with diacritical marks',
        'Learning the alphabet is the first step to reading the Quran',
      ],
    },
  },
  {
    id: 'group1',
    title: 'Foundation Letters',
    description: 'Alif, Ba, Ta, Tha - The building blocks',
    letters: ['alif', 'ba', 'ta', 'tha'],
    quranicWords: [
      { word: 'بِسْمِ', meaning: 'In the name of', context: 'Opening of every surah' },
      { word: 'أَحَد', meaning: 'One', context: 'Surah Al-Ikhlas' },
    ],
  },
  {
    id: 'group2',
    title: 'Throat Letters',
    description: 'Jim, Ha, Kha - Sounds from the throat',
    letters: ['jim', 'ha', 'kha'],
    quranicWords: [
      { word: 'جَنَّة', meaning: 'Paradise', context: 'Mentioned 66 times' },
      { word: 'حَمْد', meaning: 'Praise', context: 'Al-Fatiha' },
    ],
  },
  {
    id: 'group3',
    title: 'Non-Connecting Letters',
    description: 'Dal, Dhal, Ra, Zay - Letters that don\'t connect forward',
    letters: ['dal', 'dhal', 'ra', 'zay'],
    quranicWords: [
      { word: 'رَبّ', meaning: 'Lord', context: 'Most common word for God' },
      { word: 'ذِكْر', meaning: 'Remembrance', context: 'Core Quranic concept' },
    ],
  },
  {
    id: 'group4',
    title: 'Sibilant Letters',
    description: 'Sin, Shin - Hissing sounds',
    letters: ['sin', 'shin'],
    quranicWords: [
      { word: 'سَلَام', meaning: 'Peace', context: 'Greeting of Paradise' },
      { word: 'شَمْس', meaning: 'Sun', context: 'Surah Ash-Shams' },
    ],
  },
  {
    id: 'group5',
    title: 'Emphatic Letters',
    description: 'Sad, Dad, Ta, Dha - Heavy, deep sounds unique to Arabic',
    letters: ['sad', 'dad', 'taa', 'dhaa'],
    quranicWords: [
      { word: 'صَلَاة', meaning: 'Prayer', context: 'Second pillar of Islam' },
      { word: 'صِرَاط', meaning: 'Path', context: 'Al-Fatiha' },
    ],
  },
  {
    id: 'group6',
    title: 'Deep Throat Letters',
    description: 'Ayn, Ghayn - Unique Arabic sounds',
    letters: ['ayn', 'ghayn'],
    quranicWords: [
      { word: 'عَرْش', meaning: 'Throne', context: 'Ayatul Kursi' },
      { word: 'غَفُور', meaning: 'Forgiving', context: "Allah's attribute" },
    ],
  },
  {
    id: 'group7',
    title: 'Common Letters',
    description: 'Fa, Qaf, Kaf - Frequently used letters',
    letters: ['fa', 'qaf', 'kaf'],
    quranicWords: [
      { word: 'قُرْآن', meaning: 'Quran', context: 'The Holy Book' },
      { word: 'كِتَاب', meaning: 'Book', context: 'Often refers to Quran' },
    ],
  },
  {
    id: 'group8',
    title: 'Essential Letters',
    description: 'Lam, Mim, Nun - The most common letters',
    letters: ['lam', 'mim', 'nun'],
    quranicWords: [
      { word: 'اللَّه', meaning: 'Allah', context: 'The Name of God' },
      { word: 'مُسْلِم', meaning: 'Muslim', context: 'One who submits' },
    ],
  },
  {
    id: 'group9',
    title: 'Final Letters',
    description: 'Ha, Waw, Ya - Completing the alphabet',
    letters: ['ha2', 'waw', 'ya'],
    quranicWords: [
      { word: 'هُدَى', meaning: 'Guidance', context: 'Core Quranic theme' },
      { word: 'يَوْم', meaning: 'Day', context: 'Day of Judgment' },
    ],
  },
];

const LetterCard: React.FC<{
  letter: ArabicLetter;
  onSelect: () => void;
  progress?: LetterProgress | undefined;
  size?: 'small' | 'large' | undefined;
}> = ({ letter, onSelect, progress, size = 'small' }) => (
  <button
    onClick={onSelect}
    className={cn(
      "bg-card rounded-xl border transition-all text-center relative group hover:scale-105 overflow-hidden",
      size === 'large' ? 'p-6' : 'p-4',
      progress?.learned
        ? "border-primary/50 hover:border-primary"
        : "border-border hover:border-primary/50"
    )}
  >
    {progress?.learned && (
      <div className="absolute top-1 right-1">
        <CheckCircle2 className="w-4 h-4 text-primary" />
      </div>
    )}
    <p className={cn("font-arabic text-primary mb-1", size === 'large' ? 'text-5xl' : 'text-4xl')}>
      {letter.letter}
    </p>
    <p className="text-sm font-medium text-foreground truncate">{letter.name}</p>
    <p className="text-xs text-muted-foreground truncate">{letter.transliteration}</p>
  </button>
);

const LearnArabicCourse: React.FC<LearnArabicCourseProps> = ({ onClose }) => {
  const [selectedLetter, setSelectedLetter] = useState<ArabicLetter | null>(null);
  const [currentLesson, setCurrentLesson] = useState<typeof lessons[0] | null>(null);
  const [mode, setMode] = useState<'lessons' | 'all' | 'quiz' | 'practice' | 'review'>('lessons');
  const [practiceLetterIndex, setPracticeLetterIndex] = useState(0);
  const [reviewState, setReviewState] = useState<{
    currentIndex: number;
    letters: ArabicLetter[];
    answered: boolean;
    selectedAnswer: string | null;
    score: number;
    currentChoices: string[];
  } | null>(null);
  const [quizState, setQuizState] = useState<{
    currentIndex: number;
    score: number;
    answered: boolean;
    selectedAnswer: string | null;
    letters: ArabicLetter[];
    quizType: 'name' | 'sound' | 'form';
    currentChoices: string[];
  } | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress>(loadProgress);
  
  const { isPlaying, isLoading: isAudioLoading, play: playLetterAudio, stop: stopLetterAudio, hasAudio } = useArabicLetterAudio();

  // Scroll to top on mount
  useEffect(() => {
    scrollToTopAll();
  }, []);

  // Scroll to top when mode/content changes
  useEffect(() => {
    scrollToTopAll();
  }, [mode, selectedLetter, currentLesson, quizState?.currentIndex, reviewState?.currentIndex]);

  useEffect(() => {
    saveProgress(courseProgress);
  }, [courseProgress]);

  const learnedCount = Object.values(courseProgress.letters).filter(p => p.learned).length;
  const progressPercent = (learnedCount / arabicAlphabet.length) * 100;
  const completedLessons = courseProgress.completedLessons.length;
  
  // Get letters due for review
  const lettersDueForReview = useMemo(() => getLettersDueForReview(courseProgress), [courseProgress]);
  const reviewCount = lettersDueForReview.length;

  const playPronunciation = async (letter: ArabicLetter) => {
    // Stop any current playback
    stopLetterAudio();
    
    // Try real audio first
    if (hasAudio(letter.id)) {
      const success = await playLetterAudio(letter.id);
      if (success) return;
    }
    
    // Fallback to speech synthesis
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(letter.letter);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.5;
    
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find(v => v.lang.startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    
    window.speechSynthesis.speak(utterance);
    triggerHaptic('light');
  };

  const markAsLearned = (letter: ArabicLetter) => {
    const currentProgress = courseProgress.letters[letter.id] || getDefaultLetterProgress();
    const srUpdate = calculateNextReview(currentProgress, 4); // Quality 4 = good recall
    
    setCourseProgress(prev => ({
      ...prev,
      letters: {
        ...prev.letters,
        [letter.id]: {
          ...getDefaultLetterProgress(),
          ...prev.letters[letter.id],
          learned: true,
          practiceCount: (prev.letters[letter.id]?.practiceCount || 0) + 1,
          lastPracticed: new Date().toISOString(),
          ...srUpdate,
        }
      }
    }));

    const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
    const newXp = currentXp + 5;
    localStorage.setItem('quran-xp', String(newXp));

    toast.success(`Learned ${letter.name}! +5 XP`);
    triggerHaptic('success');
  };

  const completeLesson = (lessonId: string) => {
    if (!courseProgress.completedLessons.includes(lessonId)) {
      setCourseProgress(prev => ({
        ...prev,
        completedLessons: [...prev.completedLessons, lessonId],
      }));

      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      const newXp = currentXp + 20;
      localStorage.setItem('quran-xp', String(newXp));

      toast.success(`Lesson complete! +20 XP`);
      triggerHaptic('success');
    }
    setCurrentLesson(null);
  };

  const startQuiz = (quizType: 'name' | 'sound' | 'form' = 'name') => {
    const shuffled = [...arabicAlphabet].sort(() => Math.random() - 0.5).slice(0, 10);
    const firstChoices = getQuizChoices(shuffled[0]!, quizType);
    setQuizState({
      currentIndex: 0,
      score: 0,
      answered: false,
      selectedAnswer: null,
      letters: shuffled,
      quizType,
      currentChoices: firstChoices,
    });
    setMode('quiz');
    triggerHaptic('light');
  };

  const handleQuizAnswer = (answer: string) => {
    if (!quizState || quizState.answered) return;

    const currentLetter = quizState.letters[quizState.currentIndex];
    let isCorrect = false;
    
    if (quizState.quizType === 'name') {
      isCorrect = answer === currentLetter!.name;
    } else if (quizState.quizType === 'form') {
      isCorrect = answer === currentLetter!.letter;
    }

    setQuizState(prev => prev ? {
      ...prev,
      answered: true,
      selectedAnswer: answer,
      score: isCorrect ? prev.score + 1 : prev.score,
    } : null);

    const currentProgress = courseProgress.letters[currentLetter!.id] || getDefaultLetterProgress();
    const quality = isCorrect ? 4 : 1; // 4 = good, 1 = failed
    const srUpdate = calculateNextReview(currentProgress, quality);

    if (isCorrect) {
      triggerHaptic('success');
      setCourseProgress(prev => ({
        ...prev,
        letters: {
          ...prev.letters,
          [currentLetter!.id]: {
            ...getDefaultLetterProgress(),
            ...prev.letters[currentLetter!.id],
            learned: true,
            quizScore: (prev.letters[currentLetter!.id]?.quizScore || 0) + 1,
            practiceCount: (prev.letters[currentLetter!.id]?.practiceCount || 0) + 1,
            lastPracticed: new Date().toISOString(),
            ...srUpdate,
          }
        }
      }));
    } else {
      triggerHaptic('error');
      setCourseProgress(prev => ({
        ...prev,
        letters: {
          ...prev.letters,
          [currentLetter!.id]: {
            ...getDefaultLetterProgress(),
            ...prev.letters[currentLetter!.id],
            ...srUpdate,
          }
        }
      }));
    }
  };

  const nextQuizQuestion = () => {
    if (!quizState) return;

    if (quizState.currentIndex >= quizState.letters.length - 1) {
      const xpEarned = quizState.score * 5;
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXp + xpEarned));
      
      toast.success(`Quiz complete! ${quizState.score}/${quizState.letters.length} correct. +${xpEarned} XP`);
      setQuizState(null);
      setMode('lessons');
    } else {
      const nextIndex = quizState.currentIndex + 1;
      const nextLetter = quizState.letters[nextIndex];
      const nextChoices = getQuizChoices(nextLetter!, quizState.quizType);
      setQuizState(prev => prev ? {
        ...prev,
        currentIndex: nextIndex,
        answered: false,
        selectedAnswer: null,
        currentChoices: nextChoices,
      } : null);
    }
    triggerHaptic('light');
  };

  const getQuizChoices = (correctLetter: ArabicLetter, quizType: 'name' | 'sound' | 'form' = 'name'): string[] => {
    if (quizType === 'form') {
      const otherLetters = arabicAlphabet
        .filter(l => l.id !== correctLetter.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map(l => l.letter);
      
      const choices = [correctLetter.letter, ...otherLetters];
      return choices.sort(() => Math.random() - 0.5);
    }
    
    const otherLetters = arabicAlphabet
      .filter(l => l.id !== correctLetter.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(l => l.name);
    
    const choices = [correctLetter.name, ...otherLetters];
    return choices.sort(() => Math.random() - 0.5);
  };

  const startPractice = () => {
    setPracticeLetterIndex(0);
    setMode('practice');
    triggerHaptic('light');
  };

  const handlePracticeComplete = () => {
    const letter = arabicAlphabet[practiceLetterIndex];
    const currentProgress = courseProgress.letters[letter!.id] || getDefaultLetterProgress();
    const srUpdate = calculateNextReview(currentProgress, 3); // Practice = moderate quality
    
    setCourseProgress(prev => ({
      ...prev,
      letters: {
        ...prev.letters,
        [letter!.id]: {
          ...getDefaultLetterProgress(),
          ...prev.letters[letter!.id],
          practiceCount: (prev.letters[letter!.id]?.practiceCount || 0) + 1,
          lastPracticed: new Date().toISOString(),
          ...srUpdate,
        }
      }
    }));
    
    const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
    localStorage.setItem('quran-xp', String(currentXp + 2));
    
    toast.success(`Practiced ${letter!.name}! +2 XP`);
    triggerHaptic('success');
  };

  // Review mode functions
  const startReview = () => {
    if (lettersDueForReview.length === 0) {
      toast.info('No letters due for review! Great job keeping up.');
      return;
    }
    
    const firstChoices = getReviewChoices(lettersDueForReview[0]!);
    setReviewState({
      currentIndex: 0,
      letters: lettersDueForReview,
      answered: false,
      selectedAnswer: null,
      score: 0,
      currentChoices: firstChoices,
    });
    setMode('review');
    triggerHaptic('light');
  };

const handleReviewAnswer = (answer: string) => {
    if (!reviewState || reviewState.answered) return;

    const currentLetter = reviewState.letters[reviewState.currentIndex];
    const isCorrect = answer === currentLetter!.name;
    
    // Update review stats for tracking
    updateReviewStats(isCorrect);
    
    const currentProgress = courseProgress.letters[currentLetter!.id] || getDefaultLetterProgress();
    const quality = isCorrect ? 5 : 2; // 5 = perfect, 2 = hard
    const srUpdate = calculateNextReview(currentProgress, quality);

    setReviewState(prev => prev ? {
      ...prev,
      answered: true,
      selectedAnswer: answer,
      score: isCorrect ? prev.score + 1 : prev.score,
    } : null);

    setCourseProgress(prev => ({
      ...prev,
      letters: {
        ...prev.letters,
        [currentLetter!.id]: {
          ...getDefaultLetterProgress(),
          ...prev.letters[currentLetter!.id],
          lastPracticed: new Date().toISOString(),
          ...srUpdate,
        }
      }
    }));

    if (isCorrect) {
      triggerHaptic('success');
    } else {
      triggerHaptic('error');
    }
  };

  const nextReviewQuestion = () => {
    if (!reviewState) return;

    if (reviewState.currentIndex >= reviewState.letters.length - 1) {
      const xpEarned = reviewState.score * 8; // Extra XP for reviews
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXp + xpEarned));
      
      toast.success(`Review complete! ${reviewState.score}/${reviewState.letters.length} correct. +${xpEarned} XP`);
      setReviewState(null);
      setMode('lessons');
    } else {
      const nextIndex = reviewState.currentIndex + 1;
      const nextLetter = reviewState.letters[nextIndex];
      const nextChoices = getReviewChoices(nextLetter!);
      setReviewState(prev => prev ? {
        ...prev,
        currentIndex: nextIndex,
        answered: false,
        selectedAnswer: null,
        currentChoices: nextChoices,
      } : null);
    }
    triggerHaptic('light');
  };

  const getReviewChoices = (correctLetter: ArabicLetter): string[] => {
    const otherLetters = arabicAlphabet
      .filter(l => l.id !== correctLetter.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(l => l.name);
    
    const choices = [correctLetter.name, ...otherLetters];
    return choices.sort(() => Math.random() - 0.5);
  };

  // Review View
  if (mode === 'review' && reviewState) {
    const currentLetter = reviewState.letters[reviewState.currentIndex];
    const choices = reviewState.currentChoices;

    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => { setReviewState(null); setMode('lessons'); }}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="text-center">
            <p className="font-semibold text-sm">
              {reviewState.currentIndex + 1} / {reviewState.letters.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Score: {reviewState.score}
            </p>
          </div>
          <div className="w-10" />
        </div>

        <Progress 
          value={((reviewState.currentIndex + 1) / reviewState.letters.length) * 100} 
          className="h-2 rounded-none bg-gold/20"
        />

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <div className="px-4 py-6 pb-8 flex flex-col items-center gap-6">
            <div className="flex items-center gap-2 text-gold">
              <RotateCcw className="w-5 h-5" />
              <span className="font-medium">Spaced Repetition Review</span>
            </div>
            
            <p className="text-muted-foreground text-center">
              What is the name of this letter?
            </p>
            
            <div className="w-32 h-32 bg-card rounded-2xl border-2 border-gold/30 flex items-center justify-center">
              <p className="font-arabic text-6xl text-primary">{currentLetter!.letter}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
              {choices.map((choice) => {
                const isCorrect = choice === currentLetter!.name;
                const isSelected = reviewState.selectedAnswer === choice;
                
                return (
                  <button
                    key={choice}
                    onClick={() => handleReviewAnswer(choice)}
                    disabled={reviewState.answered}
                    className={cn(
                      "p-4 rounded-xl border-2 transition-all font-medium",
                      reviewState.answered
                        ? isCorrect
                          ? "bg-primary/20 border-primary text-primary"
                          : isSelected
                            ? "bg-red-500/20 border-red-500 text-red-600"
                            : "bg-card border-border text-muted-foreground"
                        : "bg-card border-border hover:border-gold"
                    )}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>

            {reviewState.answered && (
              <Button onClick={nextReviewQuestion} variant="gold" className="w-full max-w-sm">
                {reviewState.currentIndex >= reviewState.letters.length - 1 ? 'Finish' : 'Next'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Writing Practice View
  if (mode === 'practice') {
    const currentLetter = arabicAlphabet[practiceLetterIndex];

    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => setMode('lessons')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="text-center">
            <p className="font-semibold text-sm">
              {practiceLetterIndex + 1} / {arabicAlphabet.length}
            </p>
            <p className="text-xs text-muted-foreground">Arabic</p>
          </div>
          <div className="w-20" />
        </div>

        <Progress 
          value={((practiceLetterIndex + 1) / arabicAlphabet.length) * 100} 
          className="h-2 rounded-none" 
        />

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <div className="max-w-md mx-auto px-4 py-6 pb-8">
            <LetterTracingCanvas
              letter={currentLetter!}
              onComplete={handlePracticeComplete}
              onNext={() => {
                if (practiceLetterIndex < arabicAlphabet.length - 1) {
                  setPracticeLetterIndex(prev => prev + 1);
                } else {
                  toast.success('Writing practice complete!');
                  setMode('lessons');
                }
              }}
              onPrevious={() => {
                if (practiceLetterIndex > 0) {
                  setPracticeLetterIndex(prev => prev - 1);
                }
              }}
              hasNext={practiceLetterIndex < arabicAlphabet.length - 1}
              hasPrevious={practiceLetterIndex > 0}
            />
          </div>
        </div>
      </div>
    );
  }

  // Quiz View
  if (mode === 'quiz' && quizState) {
    const currentLetter = quizState.letters[quizState.currentIndex];
    const choices = quizState.currentChoices;

    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => { setQuizState(null); setMode('lessons'); }}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="text-center">
            <p className="font-semibold text-sm">
              {quizState.currentIndex + 1} / {quizState.letters.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Score: {quizState.score}
            </p>
          </div>
          <div className="w-10" />
        </div>

        <Progress 
          value={((quizState.currentIndex + 1) / quizState.letters.length) * 100} 
          className="h-2 rounded-none" 
        />

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <div className="px-4 py-6 pb-8 flex flex-col items-center gap-6">
            <p className="text-muted-foreground text-center">
              {quizState.quizType === 'name' ? 'What is the name of this letter?' : 
               quizState.quizType === 'form' ? 'Select the correct letter:' : 
               'Listen and identify:'}
            </p>
            
            {quizState.quizType === 'name' ? (
              <div className="w-32 h-32 bg-card rounded-2xl border-2 border-primary/20 flex items-center justify-center">
                <p className="font-arabic text-6xl text-primary">{currentLetter!.letter}</p>
              </div>
            ) : quizState.quizType === 'form' ? (
              <div className="text-center">
                <p className="text-2xl font-bold text-primary mb-2">{currentLetter!.name}</p>
                <p className="text-muted-foreground">{currentLetter!.transliteration}</p>
              </div>
            ) : null}

            <div className={cn(
              "grid gap-3 w-full max-w-sm",
              quizState.quizType === 'form' ? 'grid-cols-2' : 'grid-cols-2'
            )}>
              {choices.map((choice) => {
                const isCorrect = quizState.quizType === 'form' 
                  ? choice === currentLetter!.letter 
                  : choice === currentLetter!.name;
                const isSelected = quizState.selectedAnswer === choice;
                
                return (
                  <button
                    key={choice}
                    onClick={() => handleQuizAnswer(choice)}
                    disabled={quizState.answered}
                    className={cn(
                      "p-4 rounded-xl border-2 transition-all font-medium",
                      quizState.quizType === 'form' && "font-arabic text-3xl",
                      quizState.answered
                        ? isCorrect
                          ? "bg-primary/20 border-primary text-primary"
                          : isSelected
                            ? "bg-red-500/20 border-red-500 text-red-600"
                            : "bg-card border-border text-muted-foreground"
                        : "bg-card border-border hover:border-primary"
                    )}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>

            {quizState.answered && (
              <Button onClick={nextQuizQuestion} className="w-full max-w-sm">
                {quizState.currentIndex >= quizState.letters.length - 1 ? 'Finish' : 'Next'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Letter Detail View
  if (selectedLetter) {
    const isLearned = courseProgress.letters[selectedLetter.id]?.learned;

    return (
      <div className="fixed inset-0 bg-app z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-8">
          <div className="flex items-center justify-between mb-6">
            <Button variant="ghost" size="icon" onClick={() => setSelectedLetter(null)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1" />
          </div>

          {/* Letter Display */}
          <div className="text-center mb-8">
            <div className="w-36 h-36 mx-auto bg-gradient-to-br from-primary/20 to-primary/5 rounded-3xl border-2 border-primary/30 flex items-center justify-center mb-4 shadow-lg">
              <p className="font-arabic text-8xl text-primary">{selectedLetter.letter}</p>
            </div>
            <h2 className="text-2xl font-bold">{selectedLetter.name}</h2>
            <p className="text-muted-foreground">{selectedLetter.transliteration}</p>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => playPronunciation(selectedLetter)}
              disabled={isAudioLoading}
              className="mt-3"
            >
              {isAudioLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Volume2 className={cn("w-4 h-4 mr-2", isPlaying && "animate-pulse text-primary")} />
              )}
              Listen to Pronunciation
            </Button>
          </div>

          {/* Pronunciation Guide */}
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <Ear className="w-5 h-5 text-primary" />
              <h3 className="font-semibold">How to Pronounce</h3>
            </div>
            <p className="text-foreground">{selectedLetter.pronunciation}</p>
          </div>

          {/* Letter Forms */}
          <div className="bg-card rounded-xl border border-border p-4 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <PenTool className="w-5 h-5 text-primary" />
              <h3 className="font-semibold">Letter Forms in Words</h3>
            </div>
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="bg-background rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-2">Isolated</p>
                <p className="font-arabic text-3xl text-primary">{selectedLetter.isolatedForm}</p>
              </div>
              <div className="bg-background rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-2">Beginning</p>
                <p className="font-arabic text-3xl text-foreground">{selectedLetter.initialForm}</p>
              </div>
              <div className="bg-background rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-2">Middle</p>
                <p className="font-arabic text-3xl text-foreground">{selectedLetter.medialForm}</p>
              </div>
              <div className="bg-background rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-2">End</p>
                <p className="font-arabic text-3xl text-foreground">{selectedLetter.finalForm}</p>
              </div>
            </div>
          </div>

          {/* Quranic Examples */}
          <div className="bg-card rounded-xl border border-border p-4 mb-6">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-5 h-5 text-primary" />
              <h3 className="font-semibold">Examples in Quranic Words</h3>
            </div>
            <div className="space-y-4">
              {selectedLetter.examples.map((example, i) => (
                <div key={i} className="flex items-center justify-between bg-background rounded-lg p-3">
                  <div>
                    <p className="font-arabic text-2xl text-primary" dir="rtl">{example.word}</p>
                    <p className="text-xs text-muted-foreground mt-1">{example.transliteration}</p>
                  </div>
                  <p className="text-sm font-medium text-foreground">{example.meaning}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Learning Tips */}
          <div className="bg-gold/10 rounded-xl p-4 mb-6 border border-gold/20">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-5 h-5 text-gold" />
              <h3 className="font-semibold text-gold">Learning Tip</h3>
            </div>
            <p className="text-sm text-foreground">{selectedLetter.tips}</p>
          </div>

          {/* Mark as Learned */}
          <Button
            onClick={() => {
              markAsLearned(selectedLetter);
              setSelectedLetter(null);
            }}
            className="w-full"
            variant={isLearned ? 'outline' : 'default'}
          >
            {isLearned ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Learned - Practice Again
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Mark as Learned (+5 XP)
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Lesson View
  if (currentLesson) {
    const lessonLetters = currentLesson.letters.map(id => arabicAlphabet.find(l => l.id === id)!).filter(Boolean);
    const isCompleted = courseProgress.completedLessons.includes(currentLesson.id);

    return (
      <div className="fixed inset-0 bg-app z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-8">
          <div className="flex items-center justify-between mb-6">
            <Button variant="ghost" size="icon" onClick={() => setCurrentLesson(null)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1" />
          </div>

          {/* Lesson Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
              <Target className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-1">{currentLesson.title}</h2>
            <p className="text-muted-foreground">{currentLesson.description}</p>
          </div>

          {currentLesson.id === 'intro' ? (
            // Introduction lesson content
            <div className="space-y-6">
              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="font-semibold mb-3">Overview</h3>
                <p className="text-foreground">{currentLesson.content?.overview}</p>
              </div>
              
              <div className="bg-primary/5 rounded-xl p-4">
                <h3 className="font-semibold mb-3">Key Points</h3>
                <ul className="space-y-2">
                  {currentLesson.content?.tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button onClick={() => completeLesson(currentLesson.id)} className="w-full">
                {isCompleted ? 'Continue Learning' : 'Complete Introduction'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          ) : (
            // Letter lessons
            <div className="space-y-6">
              {/* Letters in this lesson */}
              <div>
                <h3 className="font-semibold mb-3">Letters in This Lesson</h3>
                <div className="grid grid-cols-2 gap-3">
                  {lessonLetters.map(letter => (
                    <LetterCard
                      key={letter.id}
                      letter={letter}
                      onSelect={() => setSelectedLetter(letter)}
                      progress={courseProgress.letters[letter.id]}
                      size="large"
                    />
                  ))}
                </div>
              </div>

              {/* Quranic Words */}
              {currentLesson.quranicWords && (
                <div className="bg-gold/5 rounded-xl p-4 border border-gold/20">
                  <div className="flex items-center gap-2 mb-3">
                    <BookOpen className="w-5 h-5 text-gold" />
                    <h3 className="font-semibold">See These Letters in the Quran</h3>
                  </div>
                  <div className="space-y-3">
                    {currentLesson.quranicWords.map((word, i) => (
                      <div key={i} className="bg-background rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-arabic text-2xl text-primary" dir="rtl">{word.word}</p>
                          <p className="font-medium">{word.meaning}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{word.context}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Complete Lesson */}
              <Button 
                onClick={() => completeLesson(currentLesson.id)} 
                className="w-full"
                variant={isCompleted ? 'outline' : 'default'}
              >
                {isCompleted ? 'Review Complete' : 'Complete Lesson (+20 XP)'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Main View
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto scrollbar-none">
      {/* Re-paint the app background inside the overlay so the underlying
          Learn page content is fully covered, while the background image
          itself stays visible (the global BackgroundLayer sits at z-index
          -10 and is hidden by intermediate page content). */}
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
        {/* Header — back button on its own line, then centered hero */}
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

        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-3">
            <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-soft">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Learn Arabic for Quran
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Master the alphabet to read the Quran
          </p>
        </div>

        {/* Review Alert */}
        {reviewCount > 0 && (
          <button
            onClick={startReview}
            className="w-full rounded-2xl p-4 mb-4 border border-gold/30 flex items-center justify-between transition-all hover:border-gold/60"
            style={{
              background:
                'linear-gradient(135deg, hsl(var(--gold) / 0.18), hsl(var(--gold) / 0.06))',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-gold" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-gold">Review Due</p>
                <p className="text-sm text-muted-foreground">
                  {reviewCount} letter{reviewCount > 1 ? 's' : ''} ready for review
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-gold" />
          </button>
        )}

        {/* Progress Overview — frosted glass */}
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
                Letters Learned
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {learnedCount}
                <span className="text-muted-foreground/60 font-medium text-lg">
                  {' / '}
                  {arabicAlphabet.length}
                </span>
              </p>
            </div>
            <div className="text-right border-l border-border/40 pl-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-1">
                Lessons Complete
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {completedLessons}
                <span className="text-muted-foreground/60 font-medium text-lg">
                  {' / '}
                  {lessons.length}
                </span>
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

        {/* Navigation Tabs */}
        <Tabs defaultValue="lessons" className="w-full" onValueChange={(v) => setMode(v as any)}>
          <TabsList
            className="w-full mb-5 h-11 rounded-xl border border-border/50"
            style={{
              backgroundColor: 'hsl(var(--card) / 0.5)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            <TabsTrigger value="lessons" className="flex-1 rounded-lg">Lessons</TabsTrigger>
            <TabsTrigger value="all" className="flex-1 rounded-lg">All Letters</TabsTrigger>
            <TabsTrigger value="stats" className="flex-1 rounded-lg">
              <BarChart3 className="w-4 h-4 mr-1" />
              Stats
            </TabsTrigger>
          </TabsList>

          <TabsContent value="lessons">
            {/* Practice Options */}
            <div className="mb-6">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2 px-1">
                Practice
              </p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { key: 'quiz', icon: Eye, label: 'Quiz', accent: 'primary', onClick: () => startQuiz('name') },
                  { key: 'name', icon: PenTool, label: 'Name', accent: 'primary', onClick: () => startQuiz('form') },
                  { key: 'write', icon: Pencil, label: 'Write', accent: 'gold', onClick: startPractice },
                  {
                    key: 'review',
                    icon: RotateCcw,
                    label: 'Review',
                    accent: reviewCount > 0 ? 'gold' : 'muted',
                    onClick: startReview,
                    badge: reviewCount > 0 ? reviewCount : undefined,
                  },
                ].map(({ key, icon: Icon, label, accent, onClick, badge }) => (
                  <button
                    key={key}
                    onClick={onClick}
                    className={cn(
                      'relative flex flex-col items-center justify-center gap-1.5 rounded-xl p-3 aspect-square border transition-all hover:-translate-y-0.5',
                      accent === 'gold'
                        ? 'border-gold/40 hover:border-gold/70'
                        : accent === 'muted'
                          ? 'border-border/60 hover:border-primary/40'
                          : 'border-primary/30 hover:border-primary/60'
                    )}
                    style={{
                      backgroundColor: 'hsl(var(--card) / 0.45)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                    }}
                  >
                    <Icon
                      className={cn(
                        'w-6 h-6',
                        accent === 'gold'
                          ? 'text-gold'
                          : accent === 'muted'
                            ? 'text-muted-foreground'
                            : 'text-primary'
                      )}
                    />
                    <span className="font-semibold text-xs text-foreground">{label}</span>
                    {badge !== undefined && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-gold text-secondary-foreground text-[10px] rounded-full flex items-center justify-center font-bold shadow-soft">
                        {badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Lessons List */}
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2 px-1">
              Lessons
            </p>
            <div className="space-y-2.5">
              {lessons.map((lesson, index) => {
                const isCompleted = courseProgress.completedLessons.includes(lesson.id);
                const isLocked = index > 0 && !courseProgress.completedLessons.includes(lessons[index - 1]!.id);

                return (
                  <button
                    key={lesson.id}
                    onClick={() => !isLocked && setCurrentLesson(lesson)}
                    disabled={isLocked}
                    className={cn(
                      'w-full p-4 rounded-2xl border text-left transition-all',
                      isCompleted
                        ? 'border-primary/40 hover:border-primary/60'
                        : isLocked
                          ? 'border-border/40 opacity-50'
                          : 'border-border/60 hover:border-primary/50 hover:-translate-y-0.5'
                    )}
                    style={{
                      backgroundColor: isCompleted
                        ? 'hsl(var(--primary) / 0.08)'
                        : 'hsl(var(--card) / 0.55)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                    }}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
                          isCompleted
                            ? 'bg-primary/15 border-primary/30'
                            : isLocked
                              ? 'bg-muted/30 border-border/40'
                              : 'bg-primary/10 border-primary/20'
                        )}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-primary" />
                        ) : (
                          <span
                            className={cn(
                              'font-bold tabular-nums',
                              isLocked ? 'text-muted-foreground' : 'text-primary'
                            )}
                          >
                            {index + 1}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">{lesson.title}</p>
                        <p className="text-sm text-muted-foreground truncate">{lesson.description}</p>
                      </div>
                      {lesson.letters.length > 0 && (
                        <div className="flex items-baseline gap-1 shrink-0">
                          <span className="font-arabic text-xl text-primary leading-none">
                            {arabicAlphabet
                              .filter(l => (lesson.letters as readonly string[]).includes(l.id))
                              .slice(0, 3)
                              .map(l => l.letter)
                              .join('')}
                          </span>
                          {lesson.letters.length > 3 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{lesson.letters.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="all">
            <div className="grid grid-cols-4 gap-3">
              {arabicAlphabet.map(letter => (
                <LetterCard
                  key={letter.id}
                  letter={letter}
                  onSelect={() => setSelectedLetter(letter)}
                  progress={courseProgress.letters[letter.id]}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="stats">
            <ArabicCourseStats
              courseProgress={courseProgress}
              totalLetters={arabicAlphabet.length}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default LearnArabicCourse;
