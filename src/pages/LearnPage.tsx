import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GraduationCap, Sparkles, ArrowRight, Flame, Zap, BookMarked, Play, Settings2, Mic, Trophy, HandHelping, Star, Heart, BookOpen, Droplets, Languages, Music, Clock, RotateCcw, TrendingUp, Search, X } from 'lucide-react';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import QuizCard from '@/components/learn/QuizCard';
import FillInBlankCard from '@/components/learn/FillInBlankCard';
import GameStats from '@/components/learn/GameStats';
import ModeSelector from '@/components/learn/ModeSelector';
import QuizModeSelectionDialog from '@/components/learn/QuizModeSelectionDialog';
import SessionComplete from '@/components/learn/SessionComplete';
import XPGainAnimation from '@/components/learn/XPGainAnimation';
import StreakCelebration from '@/components/learn/StreakCelebration';
import RecitationTest from '@/components/learn/RecitationTest';
import ConfettiEffect from '@/components/learn/ConfettiEffect';
import LevelUpCelebration from '@/components/learn/LevelUpCelebration';
import ComboIndicator from '@/components/learn/ComboIndicator';
import PrayerCourse from '@/components/learn/PrayerCourse';
import PopularVersesCourse from '@/components/learn/PopularVersesCourse';
import DhikrCourse from '@/components/learn/DhikrCourse';
import LearnArabicCourse from '@/components/learn/LearnArabicCourse';
import WuduCourse from '@/components/learn/WuduCourse';
import { HarakatCourse } from '@/components/learn/HarakatCourse';
import { TajweedCourse } from '@/components/learn/TajweedCourse';
import AyahReviewCourse from '@/components/learn/AyahReviewCourse';
import AyahReviewStatsDashboard from '@/components/learn/AyahReviewStats';
import HisnAlMuslimCourse from '@/components/learn/HisnAlMuslimCourse';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { useQuranData } from '@/hooks/useQuranData';
import { cn } from '@/lib/utils';
import { useProfile } from '@/context/ProfileContext';

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';
type QuizMode = 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';

interface LearnSession {
  surahNumber: number;
  ayahNumber: number;
  arabic: string;
  translation: string;
  transliteration: string;
}

interface GameState {
  xp: number;
  streak: number;
  maxStreak: number;
  level: number;
  correct: number;
  total: number;
}

const LearnPage: React.FC = () => {
  const { showTransliteration, progress, updateProgress, selectedEdition, useTajweed } = useQuran();
  const { fetchSurah, loading } = useQuranData();
  const { profile, syncXP, addWeeklyXP, isAuthenticated } = useProfile();
  
  // Session state
  const [practiceMode, setPracticeMode] = useState<'surah' | 'memorized' | null>(null);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [gameMode, setGameMode] = useState<GameMode>('mixed');
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [showPrayerCourse, setShowPrayerCourse] = useState(false);
  const [showPopularVerses, setShowPopularVerses] = useState(false);
  const [showDhikrCourse, setShowDhikrCourse] = useState(false);
  const [showAlphabetCourse, setShowAlphabetCourse] = useState(false);
  const [showWuduCourse, setShowWuduCourse] = useState(false);
  const [showHarakatCourse, setShowHarakatCourse] = useState(false);
  const [showTajweedCourse, setShowTajweedCourse] = useState(false);
  const [showAyahReview, setShowAyahReview] = useState(false);
  const [showAyahReviewStats, setShowAyahReviewStats] = useState(false);
  const [showHisnCourse, setShowHisnCourse] = useState(false);
  const [pendingSurah, setPendingSurah] = useState<number | null>(null);
  const [showSurahModeSelector, setShowSurahModeSelector] = useState(false);
  const [showReviewModeSelector, setShowReviewModeSelector] = useState(false);
  const [reviewGameMode, setReviewGameMode] = useState<GameMode>('mixed');
  const [session, setSession] = useState<LearnSession[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentQuizMode, setCurrentQuizMode] = useState<QuizMode>('flashcard');
  const [choices, setChoices] = useState<string[]>([]);
  const [correctChoice, setCorrectChoice] = useState(0);
  
  // Game state
  const [gameState, setGameState] = useState<GameState>({
    xp: parseInt(localStorage.getItem('quran-xp') || '0'),
    streak: 0,
    maxStreak: 0,
    level: Math.floor(parseInt(localStorage.getItem('quran-xp') || '0') / 100) + 1,
    correct: 0,
    total: 0,
  });
  
  // Animation state
  const [showXPGain, setShowXPGain] = useState(false);
  const [xpGained, setXpGained] = useState(0);
  const [showStreakCelebration, setShowStreakCelebration] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [previousLevel, setPreviousLevel] = useState(gameState.level);

  // Sync game state with profile when authenticated
  useEffect(() => {
    if (profile) {
      const profileXP = profile.xp || 0;
      const localXP = parseInt(localStorage.getItem('quran-xp') || '0');
      const maxXP = Math.max(profileXP, localXP);
      const level = Math.floor(maxXP / 100) + 1;
      
      setGameState(prev => ({
        ...prev,
        xp: maxXP,
        level,
        streak: profile.streak || prev.streak,
      }));
      setPreviousLevel(level);
      localStorage.setItem('quran-xp', String(maxXP));
      
      // If local XP was higher, sync to profile
      if (localXP > profileXP) {
        syncXP(localXP, Math.floor(localXP / 100) + 1, profile.streak || 0);
      }
    }
  }, [profile]);

  // Surah search state
  const [surahSearch, setSurahSearch] = useState('');

  // Get surahs for learning: Al-Fatiha (1) + Juz Amma (78-114) when not searching
  // When searching, filter all surahs
  const displayedSurahs = useMemo(() => {
    if (surahSearch.trim()) {
      const query = surahSearch.toLowerCase().trim();
      return surahList.filter(s => 
        s.englishName.toLowerCase().includes(query) ||
        s.name.includes(surahSearch) ||
        s.number.toString() === query ||
        s.englishNameTranslation.toLowerCase().includes(query)
      );
    }
    // Default: Al-Fatiha + Juz Amma (78-114)
    const fatiha = surahList.find(s => s.number === 1);
    const juzAmma = surahList.filter(s => s.number >= 78 && s.number <= 114).reverse();
    return fatiha ? [fatiha, ...juzAmma] : juzAmma;
  }, [surahSearch]);

  // Calculate how many ayahs are memorized
  const memorizedAyahs = progress.filter(p => p.level >= 1);
  const hasMemorizedContent = memorizedAyahs.length > 0;

  // Calculate ayahs due for review (spaced repetition)
  const ayahsDueForReview = useMemo(() => {
    const now = new Date();
    return progress.filter(p => {
      if (p.level < 1) return false;
      const nextReview = new Date(p.nextReview);
      return nextReview <= now;
    });
  }, [progress]);

  const hasAyahsDueForReview = ayahsDueForReview.length > 0;

  // Shuffle array helper
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  // Get random quiz mode
  const getRandomQuizMode = (): QuizMode => {
    const modes: QuizMode[] = ['flashcard', 'audio', 'choice', 'fillblank', 'recitation'];
    return modes[Math.floor(Math.random() * modes.length)];
  };

  // Generate choices for multiple choice / fill blank
  const generateChoices = useCallback((correctAnswer: string, allAnswers: string[], type: 'translation' | 'arabic'): { choices: string[], correctIndex: number } => {
    const otherAnswers = allAnswers.filter(a => a !== correctAnswer);
    const shuffledOthers = shuffleArray(otherAnswers).slice(0, 3);
    const allChoices = [correctAnswer, ...shuffledOthers];
    const shuffledChoices = shuffleArray(allChoices);
    const correctIndex = shuffledChoices.indexOf(correctAnswer);
    return { choices: shuffledChoices, correctIndex };
  }, []);

  // Setup next question
  const setupQuestion = useCallback((sessionData: LearnSession[], index: number) => {
    if (index >= sessionData.length) return;
    
    const mode = gameMode === 'mixed' ? getRandomQuizMode() : gameMode as QuizMode;
    setCurrentQuizMode(mode);
    
    if (mode === 'choice') {
      const allTranslations = sessionData.map(s => s.translation);
      const { choices: newChoices, correctIndex } = generateChoices(
        sessionData[index].translation,
        allTranslations,
        'translation'
      );
      setChoices(newChoices);
      setCorrectChoice(correctIndex);
    } else if (mode === 'fillblank') {
      // Strip HTML tags to get plain Arabic text for word splitting
      const plainArabic = sessionData[index].arabic.replace(/<[^>]*>/g, '');
      const words = plainArabic.split(' ').filter(w => w.trim());
      // In tajweed mode, the last word is just a verse number, so hide the second-to-last word
      const wordIndexToHide = useTajweed && words.length > 2 ? words.length - 2 : words.length - 1;
      if (words.length > 1) {
        const hiddenWord = words[wordIndexToHide];
        // Get corresponding words from other verses as incorrect choices
        const otherWords = sessionData
          .filter((_, i) => i !== index)
          .map(s => {
            const plainText = s.arabic.replace(/<[^>]*>/g, '');
            const w = plainText.split(' ').filter(w => w.trim());
            const idx = useTajweed && w.length > 2 ? w.length - 2 : w.length - 1;
            return w[idx];
          })
          .filter(w => w && w !== hiddenWord);
        const { choices: newChoices, correctIndex } = generateChoices(hiddenWord, otherWords, 'arabic');
        setChoices(newChoices);
        setCorrectChoice(correctIndex);
      }
    } else if (mode === 'audio') {
      // For audio quiz, use full Arabic ayah text as choices
      const allArabicTexts = sessionData.map(s => s.arabic);
      const { choices: newChoices, correctIndex } = generateChoices(
        sessionData[index].arabic,
        allArabicTexts,
        'arabic'
      );
      setChoices(newChoices);
      setCorrectChoice(correctIndex);
    }
  }, [gameMode, generateChoices]);

  // Handle surah card click - show mode selector first
  const handleSurahClick = (surahNumber: number) => {
    setPendingSurah(surahNumber);
    setShowSurahModeSelector(true);
  };

  // Start session from a specific surah with selected mode
  const startSurahSession = async (surahNumber: number, mode: GameMode) => {
    setGameMode(mode);
    setSelectedSurah(surahNumber);
    setPracticeMode('surah');
    setShowSurahModeSelector(false);
    setPendingSurah(null);
    
    const data = await fetchSurah(surahNumber, useTajweed, selectedEdition?.languageCode || 'en');
    
    if (data) {
      const sessionData = shuffleArray(data.arabic.map((arabic, index) => ({
        surahNumber,
        ayahNumber: index + 1,
        arabic: arabic.text,
        translation: data.translation[index]?.text || '',
        transliteration: data.transliteration[index]?.text || '',
      })));
      
      setSession(sessionData);
      setCurrentIndex(0);
      setGameState(prev => ({ ...prev, streak: 0, maxStreak: 0, correct: 0, total: 0 }));
      setupQuestion(sessionData, 0);
    }
  };

  // Start session from all memorized ayahs
  const startMemorizedSession = async () => {
    setPracticeMode('memorized');
    
    // Group memorized ayahs by surah for efficient fetching
    const surahGroups = memorizedAyahs.reduce((acc, p) => {
      if (!acc[p.surahNumber]) acc[p.surahNumber] = [];
      acc[p.surahNumber].push(p.ayahNumber);
      return acc;
    }, {} as Record<number, number[]>);

    const allSessionData: LearnSession[] = [];
    
    // Fetch all surahs that have memorized ayahs
    for (const [surahNum, ayahNums] of Object.entries(surahGroups)) {
      const data = await fetchSurah(Number(surahNum), useTajweed, selectedEdition?.languageCode || 'en');
      if (data) {
        for (const ayahNum of ayahNums) {
          const index = ayahNum - 1;
          if (data.arabic[index]) {
            allSessionData.push({
              surahNumber: Number(surahNum),
              ayahNumber: ayahNum,
              arabic: data.arabic[index].text,
              translation: data.translation[index]?.text || '',
              transliteration: data.transliteration[index]?.text || '',
            });
          }
        }
      }
    }

    const shuffledSession = shuffleArray(allSessionData);
    setSession(shuffledSession);
    setCurrentIndex(0);
    setGameState(prev => ({ ...prev, streak: 0, maxStreak: 0, correct: 0, total: 0 }));
    setupQuestion(shuffledSession, 0);
  };

  const handleCorrect = () => {
    // Calculate XP with streak multiplier
    const streakMultiplier = Math.min(1 + gameState.streak * 0.2, 3);
    const baseXP = 10;
    const xpEarned = Math.round(baseXP * streakMultiplier);
    const newStreak = gameState.streak + 1;
    const newXp = gameState.xp + xpEarned;
    const newLevel = Math.floor(newXp / 100) + 1;
    
    setXpGained(xpEarned);
    setShowXPGain(true);
    
    // Check for level up
    if (newLevel > previousLevel) {
      setTimeout(() => {
        setShowLevelUp(true);
        setShowConfetti(true);
      }, 1200);
      setPreviousLevel(newLevel);
    }
    
    // Check for streak milestone
    if (newStreak > 0 && newStreak % 5 === 0) {
      setTimeout(() => setShowStreakCelebration(true), 1000);
    }
    
    const current = session[currentIndex];
    updateProgress(
      current.surahNumber, 
      current.ayahNumber, 
      Math.min((progress.find(p => p.surahNumber === current.surahNumber && p.ayahNumber === current.ayahNumber)?.level || 0) + 1, 5)
    );
    
    setGameState(prev => ({
      ...prev,
      xp: newXp,
      streak: newStreak,
      maxStreak: Math.max(prev.maxStreak, newStreak),
      correct: prev.correct + 1,
      total: prev.total + 1,
      level: newLevel,
    }));
    
    localStorage.setItem('quran-xp', String(newXp));
    
    // Sync to profile if authenticated
    if (isAuthenticated) {
      syncXP(newXp, newLevel, newStreak);
      addWeeklyXP(xpEarned);
    }
    
    if (currentIndex < session.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setupQuestion(session, nextIndex);
    }
  };

  const handleIncorrect = () => {
    setGameState(prev => ({
      ...prev,
      streak: 0,
      total: prev.total + 1,
    }));
    
    if (currentIndex < session.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setupQuestion(session, nextIndex);
    }
  };

  const resetSession = () => {
    setPracticeMode(null);
    setSelectedSurah(null);
    setSession([]);
    setCurrentIndex(0);
    setShowModeSelector(false);
  };

  const isSessionComplete = session.length > 0 && currentIndex === session.length - 1 && gameState.total >= session.length;
  const progressPercent = session.length > 0 ? ((currentIndex + 1) / session.length) * 100 : 0;

  return (
    <>
      {/* Fixed background image layer */}
      <div 
        className="fixed inset-0 bg-cover bg-center bg-no-repeat -z-10"
        style={{ 
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))'
        }}
      />
      {/* Overlay for readability */}
      <div 
        className="fixed inset-0 -z-10"
        style={{ 
          backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`
        }}
      />
      
      <div className="min-h-screen pb-20 overflow-x-hidden">
      <Header 
        title="Practice"
        subtitle={practiceMode ? `${currentIndex + 1} / ${session.length}` : "Train your memory"}
        showBack={!!practiceMode}
        onBack={practiceMode ? resetSession : undefined}
        rightAction={
          practiceMode && !isSessionComplete ? (
            <GameStats
              streak={gameState.streak}
              xp={gameState.xp}
              accuracy={gameState.total > 0 ? Math.round((gameState.correct / gameState.total) * 100) : 100}
              level={gameState.level}
              className="text-xs"
            />
          ) : null
        }
      />

      {/* Progress bar */}
      {practiceMode && !isSessionComplete && (
        <div className="px-4">
          <Progress value={progressPercent} className="h-1" />
        </div>
      )}

      <main className="max-w-lg mx-auto px-4 py-4">
        {!practiceMode ? (
          <>
            {/* Game Stats Hero */}
            <div className="bg-islamic rounded-2xl p-6 mb-6 text-primary-foreground">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-primary-foreground/70 text-sm">Your Level</p>
                  <p className="text-3xl font-bold">{gameState.level}</p>
                </div>
                <div className="text-right">
                  <p className="text-primary-foreground/70 text-sm">Total XP</p>
                  <p className="text-3xl font-bold flex items-center justify-end gap-1">
                    <Zap className="w-6 h-6" />
                    {gameState.xp}
                  </p>
                </div>
              </div>
              <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gold rounded-full"
                  style={{ width: `${(gameState.xp % 100)}%` }}
                />
              </div>
              <p className="text-xs text-primary-foreground/60 mt-2">
                {100 - (gameState.xp % 100)} XP to next level
              </p>
            </div>

            {/* Spaced Repetition Review Banner */}
            {hasAyahsDueForReview && (
              <div className="mb-4">
                <Button
                  onClick={() => setShowReviewModeSelector(true)}
                  className="w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white p-6 h-auto rounded-2xl hover:opacity-90 relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyMCIgY3k9IjIwIiByPSIyIiBmaWxsPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMSkiLz48L3N2Zz4=')] opacity-30" />
                  <div className="flex items-center gap-4 w-full relative z-10">
                    <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center">
                      <Clock className="w-7 h-7" />
                    </div>
                    <div className="text-left flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-lg font-semibold">Review Due!</p>
                        <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full">
                          {ayahsDueForReview.length}
                        </span>
                      </div>
                      <p className="text-sm opacity-90">
                        {ayahsDueForReview.length} ayah{ayahsDueForReview.length !== 1 ? 's' : ''} ready for spaced review
                      </p>
                    </div>
                    <RotateCcw className="w-6 h-6" />
                  </div>
                </Button>
              </div>
            )}

            {/* Practice Memorized Section */}
            {hasMemorizedContent && (
              <div className="mb-6">
                <div className="flex gap-2 mb-2">
                  <Button
                    onClick={() => setShowModeSelector(true)}
                    className="flex-1 bg-gold-gradient text-secondary-foreground p-6 h-auto rounded-2xl hover:opacity-90"
                  >
                    <div className="flex items-center gap-4 w-full">
                      <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center">
                        <BookMarked className="w-7 h-7" />
                      </div>
                      <div className="text-left flex-1">
                        <p className="text-lg font-semibold">Practice All Memorized</p>
                        <p className="text-sm opacity-80">{memorizedAyahs.length} verses</p>
                      </div>
                      <Play className="w-6 h-6" />
                    </div>
                  </Button>
                </div>
                <Button
                  variant="outline"
                  onClick={() => setShowAyahReviewStats(true)}
                  className="w-full p-3 h-auto rounded-xl border-primary/20 hover:border-primary/40"
                >
                  <div className="flex items-center gap-3 w-full">
                    <TrendingUp className="w-5 h-5 text-primary" />
                    <span className="text-sm font-medium">View Memorization Stats</span>
                    <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
                  </div>
                </Button>
              </div>
            )}

            {/* Learn to Pray Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowPrayerCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <HandHelping className="w-6 h-6 text-primary" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Learn to Pray</p>
                    <p className="text-sm text-muted-foreground">Step-by-step prayer guide</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Popular Verses Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowPopularVerses(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-gold/10 rounded-full flex items-center justify-center">
                    <Star className="w-6 h-6 text-gold" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Popular Verses</p>
                    <p className="text-sm text-muted-foreground">Ayatul Kursi, Amana Rasool & more</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Dhikr Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowDhikrCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <Heart className="w-6 h-6 text-primary" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Dhikr & Adhkar</p>
                    <p className="text-sm text-muted-foreground">Daily remembrance with counter</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Hisn al-Muslim Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowHisnCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-amber-500/10 rounded-full flex items-center justify-center">
                    <BookMarked className="w-6 h-6 text-amber-500" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Hisn al-Muslim</p>
                    <p className="text-sm text-muted-foreground">Fortress of the Muslim - 77+ duas</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Learn Arabic for Quran Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowAlphabetCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-blue-500/10 rounded-full flex items-center justify-center">
                    <BookOpen className="w-6 h-6 text-blue-500" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Learn Arabic for Quran</p>
                    <p className="text-sm text-muted-foreground">Master the alphabet with lessons & quizzes</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Wudu Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowWuduCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-cyan-500/10 rounded-full flex items-center justify-center">
                    <Droplets className="w-6 h-6 text-cyan-500" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Learn Wudu</p>
                    <p className="text-sm text-muted-foreground">Step-by-step ablution guide</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Harakat & Vowels Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowHarakatCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-purple-500/10 rounded-full flex items-center justify-center">
                    <Languages className="w-6 h-6 text-purple-500" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Harakat & Vowels</p>
                    <p className="text-sm text-muted-foreground">Learn Quranic Arabic vowel marks</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Tajweed Rules Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowTajweedCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border border-border/50 hover:border-primary/30 shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center">
                    <Music className="w-6 h-6 text-rose-500" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold text-foreground">Tajweed Rules</p>
                    <p className="text-sm text-muted-foreground">Idgham, Ikhfa, Qalqalah & more</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Button>
            </div>

            {/* Course Modals */}
            {showPrayerCourse && (
              <PrayerCourse onClose={() => setShowPrayerCourse(false)} />
            )}
            {showPopularVerses && (
              <PopularVersesCourse onClose={() => setShowPopularVerses(false)} />
            )}
            {showDhikrCourse && (
              <DhikrCourse onClose={() => setShowDhikrCourse(false)} />
            )}
            {showAlphabetCourse && (
              <LearnArabicCourse onClose={() => setShowAlphabetCourse(false)} />
            )}
            {showWuduCourse && (
              <div className="fixed inset-0 bg-background z-50 overflow-auto p-4 pb-24">
                <WuduCourse 
                  onBack={() => setShowWuduCourse(false)}
                  onComplete={(xp) => {
                    const newXp = gameState.xp + xp;
                    const newLevel = Math.floor(newXp / 100) + 1;
                    setGameState(prev => ({ ...prev, xp: newXp, level: newLevel }));
                    localStorage.setItem('quran-xp', String(newXp));
                    if (isAuthenticated) {
                      syncXP(newXp, newLevel, gameState.streak);
                      addWeeklyXP(xp);
                    }
                    setShowWuduCourse(false);
                  }}
                />
              </div>
            )}
            {showHarakatCourse && (
              <HarakatCourse onClose={() => setShowHarakatCourse(false)} />
            )}
            {showTajweedCourse && (
              <TajweedCourse onClose={() => setShowTajweedCourse(false)} />
            )}
            {showAyahReview && (
              <AyahReviewCourse 
                onClose={() => setShowAyahReview(false)}
                gameMode={reviewGameMode}
                onXPGain={(xp) => {
                  const newXp = gameState.xp + xp;
                  const newLevel = Math.floor(newXp / 100) + 1;
                  setGameState(prev => ({ ...prev, xp: newXp, level: newLevel }));
                  localStorage.setItem('quran-xp', String(newXp));
                  if (isAuthenticated) {
                    syncXP(newXp, newLevel, gameState.streak);
                    addWeeklyXP(xp);
                  }
                }}
              />
            )}
            {showAyahReviewStats && (
              <AyahReviewStatsDashboard onClose={() => setShowAyahReviewStats(false)} />
            )}
            {showHisnCourse && (
              <HisnAlMuslimCourse onClose={() => setShowHisnCourse(false)} />
            )}

            {/* Mode Selection Sheet */}
            {showModeSelector && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
                <div className="bg-background rounded-t-3xl w-full p-6 pb-24 animate-slide-in-up">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold">Choose Practice Mode</h3>
                    <Button variant="ghost" size="sm" onClick={() => setShowModeSelector(false)}>
                      Cancel
                    </Button>
                  </div>
                  <ModeSelector selected={gameMode} onChange={setGameMode} />
                  <Button 
                    variant="gold" 
                    size="lg" 
                    className="w-full mt-6 h-14 text-base"
                    onClick={() => {
                      setShowModeSelector(false);
                      startMemorizedSession();
                    }}
                  >
                    <Play className="w-5 h-5 mr-2" />
                    Start Practice
                  </Button>
                </div>
              </div>
            )}

            {/* Surah Mode Selection Dialog */}
            <QuizModeSelectionDialog
              isOpen={showSurahModeSelector}
              onClose={() => {
                setShowSurahModeSelector(false);
                setPendingSurah(null);
              }}
              onStart={(mode) => {
                if (pendingSurah) {
                  startSurahSession(pendingSurah, mode);
                }
              }}
              title={`Practice ${surahList.find(s => s.number === pendingSurah)?.englishName || 'Surah'}`}
              subtitle={`${surahList.find(s => s.number === pendingSurah)?.numberOfAyahs || 0} verses`}
            />

            {/* Review Mode Selection Dialog */}
            <QuizModeSelectionDialog
              isOpen={showReviewModeSelector}
              onClose={() => setShowReviewModeSelector(false)}
              onStart={(mode) => {
                setReviewGameMode(mode);
                setShowReviewModeSelector(false);
                setShowAyahReview(true);
              }}
              title="Review Due Ayahs"
              subtitle={`${ayahsDueForReview.length} ayah${ayahsDueForReview.length !== 1 ? 's' : ''} ready for review`}
            />

            {/* Surah Selection */}
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <GraduationCap className="w-4 h-4" />
                Practice by Surah
              </h3>
            </div>
            
            {/* Search Input */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search all 114 surahs..."
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-card border border-border rounded-xl text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
              />
              {surahSearch && (
                <button
                  onClick={() => setSurahSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            
            {surahSearch && (
              <p className="text-xs text-muted-foreground mb-3">
                {displayedSurahs.length} surah{displayedSurahs.length !== 1 ? 's' : ''} found
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              {displayedSurahs.map((surah) => {
                const surahProgress = progress.filter(
                  p => p.surahNumber === surah.number && p.level >= 3
                ).length;
                const progressPercent = Math.round((surahProgress / surah.numberOfAyahs) * 100);

                return (
                  <button
                    key={surah.number}
                    onClick={() => handleSurahClick(surah.number)}
                    className="relative bg-card rounded-xl p-4 border border-border hover:border-primary transition-all text-left overflow-hidden group"
                  >
                    <div 
                      className="absolute bottom-0 left-0 h-1 bg-gold-gradient"
                      style={{ width: `${progressPercent}%` }}
                    />
                    <p className="font-arabic text-lg text-primary mb-1">{surah.name}</p>
                    <p className="text-sm text-foreground font-medium">{surah.englishName}</p>
                    <p className="text-xs text-muted-foreground">{surah.numberOfAyahs} verses</p>
                    <ArrowRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                );
              })}
            </div>
          </>
        ) : loading ? (
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Preparing your practice session...</p>
            </div>
          </div>
        ) : session.length > 0 ? (
          <div className="py-4">
            {/* Combo Indicator */}
            {!isSessionComplete && gameState.streak >= 2 && (
              <div className="mb-4 flex justify-center">
                <ComboIndicator streak={gameState.streak} />
              </div>
            )}
            
            {!isSessionComplete ? (
              currentQuizMode === 'recitation' ? (
                <RecitationTest
                  key={`recitation-${session[currentIndex].surahNumber}-${session[currentIndex].ayahNumber}`}
                  arabicText={session[currentIndex].arabic}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  transliteration={showTransliteration ? session[currentIndex].transliteration : undefined}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                  onSkip={handleIncorrect}
                  useTajweed={useTajweed}
                />
              ) : currentQuizMode === 'fillblank' ? (
                <FillInBlankCard
                  key={`fillblank-${session[currentIndex].surahNumber}-${session[currentIndex].ayahNumber}-${currentIndex}`}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  surahName={surahList.find(s => s.number === session[currentIndex].surahNumber)?.englishName || ''}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                  useTajweed={useTajweed}
                />
              ) : (
                <QuizCard
                  mode={currentQuizMode as 'flashcard' | 'audio' | 'choice' | 'fillblank'}
                  arabicText={session[currentIndex].arabic}
                  translation={session[currentIndex].translation}
                  transliteration={session[currentIndex].transliteration}
                  surahName={surahList.find(s => s.number === session[currentIndex].surahNumber)?.englishName || ''}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  choices={choices}
                  correctChoice={correctChoice}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                  showTransliteration={showTransliteration}
                  useTajweed={useTajweed}
                />
              )
            ) : (
              <SessionComplete
                correct={gameState.correct}
                total={gameState.total}
                xpEarned={gameState.correct * 10 + gameState.maxStreak * 5}
                maxStreak={gameState.maxStreak}
                level={gameState.level}
                onPlayAgain={() => {
                  if (practiceMode === 'memorized') {
                    startMemorizedSession();
                  } else if (selectedSurah) {
                    startSurahSession(selectedSurah, gameMode);
                  }
                }}
                onChooseNew={resetSession}
              />
            )}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No verses to practice yet.</p>
            <Button variant="outline" onClick={resetSession} className="mt-4">
              Go Back
            </Button>
          </div>
        )}
      </main>

      {/* Animations */}
      <XPGainAnimation xp={xpGained} show={showXPGain} streak={gameState.streak} onComplete={() => setShowXPGain(false)} />
      <StreakCelebration streak={gameState.streak} show={showStreakCelebration} onComplete={() => setShowStreakCelebration(false)} />
      <LevelUpCelebration level={gameState.level} show={showLevelUp} onComplete={() => setShowLevelUp(false)} />
      <ConfettiEffect show={showConfetti} onComplete={() => setShowConfetti(false)} />

      {/* Only show bottom nav when no course is open */}
      {!showPrayerCourse && !showPopularVerses && !showDhikrCourse && !showAlphabetCourse && 
       !showWuduCourse && !showHarakatCourse && !showTajweedCourse && !showAyahReview && 
       !showAyahReviewStats && !showHisnCourse && (
        <BottomNav />
      )}
      </div>
    </>
  );
};

export default LearnPage;
