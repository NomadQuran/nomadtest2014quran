import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ArrowLeft, Clock, Flame, Trophy, Brain, CheckCircle, XCircle } from 'lucide-react';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';
import { buildTajweedForSurah, ensureColrv2TajweedForSurah } from '@/lib/tajweedOverlay';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { useWordByWord } from '@/hooks/useWordByWord';
import { surahMap } from '@/data/surahs';
import { MemorizationProgress } from '@/types/quran';
import { updateDailyStats } from './AyahReviewStats';
import { computeCurrentStreak, computeBestStreak } from '@/lib/streakCalc';
import QuizCard, { type QuizChoice, type QuizChoiceValue } from './QuizCard';
import RecitationTest from './RecitationTest';
import FillInBlankCard from './FillInBlankCard';

// Review statistics tracking
const AYAH_REVIEW_STATS_KEY = 'ayah-review-stats';

interface AyahReviewStats {
  totalReviews: number;
  correctReviews: number;
  currentStreak: number;
  bestStreak: number;
  lastReviewDate: string | null;
}

const loadReviewStats = (): AyahReviewStats => {
  const saved = localStorage.getItem(AYAH_REVIEW_STATS_KEY);
  if (saved) {
    return JSON.parse(saved);
  }
  return {
    totalReviews: 0,
    correctReviews: 0,
    currentStreak: 0,
    bestStreak: 0,
    lastReviewDate: null,
  };
};

const saveReviewStats = (stats: AyahReviewStats) => {
  localStorage.setItem(AYAH_REVIEW_STATS_KEY, JSON.stringify(stats));
  // Sync to cloud
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'ayah_review_stats', stats);
    }
  });
};

interface AyahData {
  surahNumber: number;
  ayahNumber: number;
  arabic: string;
  tajweedHtml?: string | undefined;
  translation: string;
  transliteration: string;
  progress: MemorizationProgress;
}

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';
type QuizMode = 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';

interface AyahReviewCourseProps {
  onClose: () => void;
  onXPGain?: ((xp: number) => void) | undefined;
  gameMode?: GameMode | undefined;
  sessionLimit?: number | undefined;
}

const AyahReviewCourse: React.FC<AyahReviewCourseProps> = ({ onClose, onXPGain, gameMode = 'mixed', sessionLimit = 5 }) => {
  const { progress, updateProgress, showTransliteration, useTajweed, selectedEdition, tajweedColorMode } = useQuran();
  const { fetchSurah } = useQuranData();
  const { fetchSurahWords } = useWordByWord();

  // Compute the effective quiz mode from the gameMode prop
  const getEffectiveMode = useCallback((): QuizMode => {
    if (gameMode === 'mixed') {
      const modes: QuizMode[] = ['flashcard', 'audio', 'choice', 'fillblank', 'recitation'];
      return modes[Math.floor(Math.random() * modes.length)]!;
    }
    if (gameMode === 'recitation') return 'recitation';
    return gameMode as QuizMode;
  }, [gameMode]);

  const [reviewQueue, setReviewQueue] = useState<AyahData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [reviewStats, setReviewStats] = useState<AyahReviewStats>(loadReviewStats);
  const [sessionStats, setSessionStats] = useState({ correct: 0, incorrect: 0, streak: 0 });
  const [isComplete, setIsComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentQuizMode, setCurrentQuizMode] = useState<QuizMode>(() => {
    if (gameMode === 'mixed') return 'flashcard'; // will be randomized per question
    if (gameMode === 'recitation') return 'flashcard';
    return gameMode as QuizMode;
  });
  const [choices, setChoices] = useState<QuizChoiceValue[]>([]);
  const [correctChoice, setCorrectChoice] = useState(0);
  const [choicesAreTajweed, setChoicesAreTajweed] = useState(false);

  // Scroll to top on mount
  useEffect(() => {
    scrollToTopAll();
  }, []);

  // Get ayahs due for review
  const ayahsDueForReview = useMemo(() => {
    const now = new Date();
    return progress.filter(p => {
      if (p.level < 1) return false; // Not memorized yet
      const nextReview = new Date(p.nextReview);
      return nextReview <= now;
    });
  }, [progress]);

  // Prevent loading effect from re-firing mid-session
  const hasLoadedRef = useRef(false);

  // Load ayah data for review (runs once)
  useEffect(() => {
    if (hasLoadedRef.current) return;

    const loadAyahData = async () => {
      setIsLoading(true);
      
      // Group by surah for efficient fetching
      const surahGroups = ayahsDueForReview.reduce((acc, p) => {
        if (!acc[p.surahNumber]) acc[p.surahNumber] = [];
        acc[p.surahNumber]!.push(p);
        return acc;
      }, {} as Record<number, MemorizationProgress[]>);

      const allAyahData: AyahData[] = [];

      for (const [surahNum, ayahs] of Object.entries(surahGroups)) {
        const num = Number(surahNum);
        // Fire-and-forget WBW prefetch so fill-in-the-blank questions (used
        // by 'mixed' and 'fillblank' modes) are warm and offline-ready.
        if (gameMode === 'mixed' || gameMode === 'fillblank') {
          const meta = surahMap.get(num);
          if (meta) fetchSurahWords(num, meta.numberOfAyahs).catch(() => {});
        }
        // Always fetch plain text (KFGQPC source)
        const data = await fetchSurah(num, false, selectedEdition?.languageCode || 'en', selectedEdition);
        if (data) {
          // Build QCF V4 tajweed overlay when enabled
          let tajweedMap: Map<number, string> | null = null;
          if (useTajweed) {
            const kfgqpcAyahs = data.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
            tajweedMap = await buildTajweedForSurah(num, kfgqpcAyahs, { loadFonts: 'await' });
            if (tajweedColorMode === 'dark') {
              await ensureColrv2TajweedForSurah(num, { loadFonts: 'await' });
            }
          }

          const translationByAyah = new Map(data.translation.map(a => [a.numberInSurah, a.text] as const));
          const transliterationByAyah = new Map(data.transliteration.map(a => [a.numberInSurah, a.text] as const));
          const arabicByAyah = new Map(data.arabic.map(a => [a.numberInSurah, a.text] as const));

          for (const ayahProgress of ayahs) {
            const arabicText = arabicByAyah.get(ayahProgress.ayahNumber);
            const translationText = translationByAyah.get(ayahProgress.ayahNumber);
            
            if (arabicText && translationText) {
              allAyahData.push({
                surahNumber: num,
                ayahNumber: ayahProgress.ayahNumber,
                arabic: arabicText,
                tajweedHtml: tajweedMap?.get(ayahProgress.ayahNumber) || undefined,
                translation: translationText,
                transliteration: transliterationByAyah.get(ayahProgress.ayahNumber) || '',
                progress: ayahProgress,
              });
            }
          }
        }
      }

      // Shuffle the queue and limit session size
      const shuffled = [...allAyahData].sort(() => Math.random() - 0.5);
      const limitedQueue = shuffled.slice(0, sessionLimit);
      hasLoadedRef.current = true;
      setReviewQueue(limitedQueue);
      // Setup the first question immediately with the queue data
      if (limitedQueue.length > 0) {
        setupQuestionImperative(limitedQueue, 0);
      }
      setIsLoading(false);
    };

    loadAyahData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayahsDueForReview]);

  const currentAyah = reviewQueue[currentIndex];

  // Shuffle array helper
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    return shuffled;
  };

  // Generate choices for multiple choice / fill blank
  const generateChoices = (correctAnswer: string, allAnswers: string[]): { choices: string[], correctIndex: number } => {
    const uniqueOthers = [...new Set(allAnswers.filter(a => a !== correctAnswer))];
    const shuffledOthers = shuffleArray(uniqueOthers).slice(0, 3);
    const tagged = shuffledOthers.map(text => ({ text, isCorrect: false }));
    tagged.push({ text: correctAnswer, isCorrect: true });
    const shuffled = shuffleArray(tagged);
    const correctIndex = shuffled.findIndex(c => c.isCorrect);
    console.log(`[AyahReview] Choices generated: correct="${correctAnswer.slice(0, 40)}..." at index ${correctIndex}`);
    return { choices: shuffled.map(c => c.text), correctIndex };
  };

  const generateAyahChoices = (queueData: AyahData[], index: number, useTajweedChoices: boolean): { choices: QuizChoice[], correctIndex: number } => {
    const correctAyah = queueData[index];
    const otherAyahs = queueData.filter((ayah, i) =>
      i !== index && `${ayah.surahNumber}:${ayah.ayahNumber}` !== `${correctAyah!.surahNumber}:${correctAyah!.ayahNumber}`
    );
    const tagged = [
      ...shuffleArray(otherAyahs).slice(0, 3).map(ayah => ({ ayah, isCorrect: false })),
      { ayah: correctAyah, isCorrect: true },
    ];
    const shuffled = shuffleArray(tagged);
    const choices = shuffled.map(({ ayah }) => ({
      text: useTajweedChoices && ayah!.tajweedHtml ? ayah!.tajweedHtml : ayah!.arabic,
      surahNumber: ayah!.surahNumber,
      ayahNumber: ayah!.ayahNumber,
      isTajweed: useTajweedChoices && !!ayah!.tajweedHtml,
      transliteration: ayah!.transliteration,
    }));
    return { choices, correctIndex: shuffled.findIndex(choice => choice.isCorrect) };
  };

  // Setup question for a given index - called imperatively, NOT from useEffect
  const setupQuestionImperative = (queueData: AyahData[], index: number) => {
    if (index >= queueData.length) return;
    
    const mode = getEffectiveMode();
    setCurrentQuizMode(mode);
    
    if (mode === 'choice') {
      const allTranslations = queueData.map(s => s.translation);
      const { choices: newChoices, correctIndex } = generateChoices(
        queueData[index]!.translation,
        allTranslations
      );
      setChoices(newChoices);
      setCorrectChoice(correctIndex);
    } else if (mode === 'fillblank') {
      const plainArabic = queueData[index]!.arabic.replace(/<[^>]*>/g, '');
      const words = plainArabic.split(' ').filter(w => w.trim());
      const wordIndexToHide = useTajweed && words.length > 2 ? words.length - 2 : words.length - 1;
      if (words.length > 1) {
        const hiddenWord = words[wordIndexToHide];
        const otherWords = queueData
          .filter((_, i) => i !== index)
          .map(s => {
            const plainText = s.arabic.replace(/<[^>]*>/g, '');
            const w = plainText.split(' ').filter(w => w.trim());
            const idx = useTajweed && w.length > 2 ? w.length - 2 : w.length - 1;
            return w[idx];
          })
          .filter((w): w is string => !!w && w !== hiddenWord);
        const { choices: newChoices, correctIndex } = generateChoices(hiddenWord!, otherWords);
        setChoices(newChoices);
        setCorrectChoice(correctIndex);
      }
    } else if (mode === 'audio') {
      const useTajweedChoices = useTajweed && queueData.every(s => !!s.tajweedHtml);
      setChoicesAreTajweed(useTajweedChoices);
      const { choices: newChoices, correctIndex } = generateAyahChoices(queueData, index, useTajweedChoices);
      setChoices(newChoices);
      setCorrectChoice(correctIndex);
    }
  };


  const handleAnswer = useCallback((quality: number) => {
    if (!currentAyah) return;

    const isCorrect = quality >= 3;
    console.log(`[AyahReview] handleAnswer: quality=${quality}, isCorrect=${isCorrect}, ayah=${currentAyah.surahNumber}:${currentAyah.ayahNumber}, correctChoice=${correctChoice}, choices=${JSON.stringify(choices.map(c => (typeof c === 'string' ? c : c.text).slice(0,30)))}`);
    const currentProgress = currentAyah.progress;
    
    // Calculate new interval using 10-level spaced repetition
    let newLevel = currentProgress.level;

    if (isCorrect) {
      // Increase level (max 10)
      newLevel = Math.min(currentProgress.level + 1, 10);
    } else {
      // Drop one level on failure (min 1), so progress isn't fully lost
      newLevel = Math.max(currentProgress.level - 1, 1);
    }

    // Update progress with new review date
    updateProgress(currentAyah.surahNumber, currentAyah.ayahNumber, newLevel);

    // Update session stats
    const newStreak = isCorrect ? sessionStats.streak + 1 : 0;
    setSessionStats(prev => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      incorrect: prev.incorrect + (isCorrect ? 0 : 1),
      streak: newStreak,
    }));

    // Track daily stats for charts FIRST (so streak calc sees today as active).
    updateDailyStats(1, isCorrect ? 1 : 0, 0);

    // Update global review stats. Streak is now derived from daily activity
    // (consecutive days with reviews or new ayahs learned), so multiple reviews
    // in one day no longer reset it and missed days correctly break it.
    const today = new Date().toDateString();
    const currentStreak = computeCurrentStreak();
    const bestStreak = Math.max(reviewStats.bestStreak, computeBestStreak(), currentStreak);

    const newStats: AyahReviewStats = {
      totalReviews: reviewStats.totalReviews + 1,
      correctReviews: reviewStats.correctReviews + (isCorrect ? 1 : 0),
      currentStreak,
      bestStreak,
      lastReviewDate: today,
    };
    setReviewStats(newStats);
    saveReviewStats(newStats);

    // Award XP
    if (isCorrect && onXPGain) {
      const xpEarned = 5 + Math.floor(newStreak / 3) * 2; // Bonus for streaks
      onXPGain(xpEarned);
    }

    // Move to next or complete
    if (currentIndex < reviewQueue.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setupQuestionImperative(reviewQueue, nextIndex);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } else {
      setIsComplete(true);
    }
  }, [currentAyah, currentIndex, reviewQueue, sessionStats.streak, reviewStats, updateProgress, onXPGain, choices, correctChoice]);

  const progressPercent = reviewQueue.length > 0 
    ? ((currentIndex + (isComplete ? 1 : 0)) / reviewQueue.length) * 100 
    : 0;

  const retentionRate = reviewStats.totalReviews > 0
    ? Math.round((reviewStats.correctReviews / reviewStats.totalReviews) * 100)
    : 0;

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading review session...</p>
        </div>
      </div>
    );
  }

  if (reviewQueue.length === 0) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h2 className="text-lg font-semibold">Ayah Review</h2>
        </div>
        
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mb-6">
            <Trophy className="w-10 h-10 text-green-500" />
          </div>
          <h3 className="text-xl font-semibold mb-2">All Caught Up!</h3>
          <p className="text-muted-foreground mb-6">
            No ayahs are due for review right now. Keep memorizing and check back later!
          </p>
          
          {/* Stats summary */}
          <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
            <Card className="p-4 text-center">
              <Flame className="w-6 h-6 text-orange-500 mx-auto mb-2" />
              <p className="text-2xl font-bold">{reviewStats.currentStreak}</p>
              <p className="text-xs text-muted-foreground">Day Streak</p>
            </Card>
            <Card className="p-4 text-center">
              <Brain className="w-6 h-6 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{retentionRate}%</p>
              <p className="text-xs text-muted-foreground">Retention</p>
            </Card>
          </div>
          
          <Button onClick={onClose} className="mt-8">
            Back to Learning
          </Button>
        </div>
      </div>
    );
  }

  if (isComplete) {
    const accuracy = sessionStats.correct + sessionStats.incorrect > 0
      ? Math.round((sessionStats.correct / (sessionStats.correct + sessionStats.incorrect)) * 100)
      : 0;

    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h2 className="text-lg font-semibold">Review Complete!</h2>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 bg-gold/20 rounded-full flex items-center justify-center mb-6">
            <Trophy className="w-10 h-10 text-gold" />
          </div>
          <h3 className="text-2xl font-bold mb-2">Session Complete!</h3>
          <p className="text-muted-foreground mb-8">
            You reviewed {reviewQueue.length} ayah{reviewQueue.length !== 1 ? 's' : ''}
          </p>

          <div className="grid grid-cols-3 gap-4 w-full max-w-md mb-8">
            <Card className="p-4 text-center">
              <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-500">{sessionStats.correct}</p>
              <p className="text-xs text-muted-foreground">Correct</p>
            </Card>
            <Card className="p-4 text-center">
              <XCircle className="w-6 h-6 text-destructive mx-auto mb-2" />
              <p className="text-2xl font-bold text-destructive">{sessionStats.incorrect}</p>
              <p className="text-xs text-muted-foreground">To Review</p>
            </Card>
            <Card className="p-4 text-center">
              <Flame className="w-6 h-6 text-orange-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-orange-500">{sessionStats.streak}</p>
              <p className="text-xs text-muted-foreground">Max Streak</p>
            </Card>
          </div>

          <div className="w-full max-w-md mb-8">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">Accuracy</span>
              <span className="font-semibold">{accuracy}%</span>
            </div>
            <Progress value={accuracy} className="h-3" />
          </div>

          <Button onClick={onClose} size="lg" className="w-full max-w-sm">
            Done
          </Button>
        </div>
      </div>
    );
  }

  // Guard against undefined currentAyah (can happen during state transitions)
  if (!currentAyah || !currentAyah.arabic) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading ayah...</p>
        </div>
      </div>
    );
  }

  const surahInfo = surahMap.get(currentAyah.surahNumber);

  return (
    <div className="fixed inset-0 bg-app z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">Review Due Ayahs</h2>
            <p className="text-xs text-muted-foreground">
              {currentIndex + 1} of {reviewQueue.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sessionStats.streak >= 2 && (
            <div className="flex items-center gap-1 bg-background/30 border border-border/40 text-muted-foreground px-2 py-0.5 rounded-full text-[11px]">
              <Flame className="w-4 h-4" />
              {sessionStats.streak}
            </div>
          )}
        </div>
      </div>

      {/* Progress */}
      <Progress value={progressPercent} className="h-1 rounded-none" />

      {/* Content */}
      <div className="flex-1 overflow-auto scrollbar-none p-4">
        <div key={`review-${currentIndex}`} className="max-w-lg mx-auto animate-fade-in">
          {/* Surah info */}
          <div className="text-center mb-4">
            <p className="text-sm text-muted-foreground">
              {surahInfo?.englishName} ({surahInfo?.name}) : Ayah {currentAyah.ayahNumber}
            </p>
            <div className="flex items-center justify-center gap-2 mt-1">
              <Clock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                Level {currentAyah.progress.level} • Last reviewed {
                  new Date(currentAyah.progress.lastReviewed || '').toLocaleDateString()
                }
              </span>
            </div>
          </div>

          {/* Quiz Card */}
          {currentQuizMode === 'fillblank' ? (
            <FillInBlankCard
              key={`fillblank-${currentAyah.surahNumber}-${currentAyah.ayahNumber}-${currentIndex}`}
              surahNumber={currentAyah.surahNumber}
              ayahNumber={currentAyah.ayahNumber}
              surahName={surahInfo?.englishName || ''}
              transliteration={currentAyah.transliteration}
              onCorrect={() => handleAnswer(5)}
              onIncorrect={() => handleAnswer(1)}
            />
          ) : currentQuizMode === 'recitation' ? (
            <RecitationTest
              key={`recitation-${currentAyah.surahNumber}-${currentAyah.ayahNumber}-${currentIndex}`}
              arabicText={useTajweed && currentAyah.tajweedHtml ? currentAyah.tajweedHtml : currentAyah.arabic}
              surahNumber={currentAyah.surahNumber}
              ayahNumber={currentAyah.ayahNumber}
              transliteration={currentAyah.transliteration}
              onCorrect={() => handleAnswer(5)}
              onIncorrect={() => handleAnswer(1)}
              onSkip={() => handleAnswer(2)}
              useTajweed={useTajweed && !!currentAyah.tajweedHtml}
            />
          ) : (
            <QuizCard
              key={`${currentAyah.surahNumber}-${currentAyah.ayahNumber}-${currentIndex}`}
              mode={currentQuizMode as 'flashcard' | 'audio' | 'choice'}
              arabicText={useTajweed && currentAyah.tajweedHtml ? currentAyah.tajweedHtml : currentAyah.arabic}
              translation={currentAyah.translation}
              transliteration={currentAyah.transliteration}
              surahName={surahInfo?.englishName || ''}
              surahNumber={currentAyah.surahNumber}
              ayahNumber={currentAyah.ayahNumber}
              choices={choices}
              correctChoice={correctChoice}
              onCorrect={() => handleAnswer(5)}
              onIncorrect={() => handleAnswer(1)}
              showTransliteration={showTransliteration}
              useTajweed={currentQuizMode === 'audio' ? choicesAreTajweed : (useTajweed && !!currentAyah.tajweedHtml)}
            />
          )}

          {/* Navigation hint */}
          <div className="text-center mt-6">
            <p className="text-xs text-muted-foreground">
              {reviewQueue.length - currentIndex - 1} ayah{reviewQueue.length - currentIndex - 1 !== 1 ? 's' : ''} remaining
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AyahReviewCourse;
