import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Sparkles, ArrowRight, Flame, Zap, BookMarked, Play, Settings2, Mic, Trophy, Star, Heart, BookOpen, Droplets, Languages, Music, Clock, RotateCcw, Search, X, Swords } from 'lucide-react';
import { buildTajweedForSurah, ensureColrv2TajweedForSurah } from '@/lib/tajweedOverlay';
import Header from '@/components/layout/Header';
import QuizCard, { type QuizChoice, type QuizChoiceValue } from '@/components/learn/QuizCard';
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

import PopularVersesCourse from '@/components/learn/PopularVersesCourse';
import DhikrCourse from '@/components/learn/DhikrCourse';
import LearnArabicCourse from '@/components/learn/LearnArabicCourse';
import WuduCourse from '@/components/learn/WuduCourse';
import { HarakatCourse } from '@/components/learn/HarakatCourse';

import AyahReviewCourse from '@/components/learn/AyahReviewCourse';

import HisnAlMuslimCourse from '@/components/learn/HisnAlMuslimCourse';
import NamesOfAllahCourse from '@/components/learn/NamesOfAllahCourse';
import PillarsCourse from '@/components/learn/PillarsCourse';
import ArticlesOfImanCourse from '@/components/learn/ArticlesOfImanCourse';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { useQuran } from '@/context/QuranContext';
import { surahList, surahMap } from '@/data/surahs';
import { useQuranData } from '@/hooks/useQuranData';
import { useWordByWord } from '@/hooks/useWordByWord';
import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';
import { cn } from '@/lib/utils';
import { useProfile } from '@/context/ProfileContext';
import { useAchievements } from '@/hooks/useAchievements';
import { startSessionTracking, recordAnswer, reportSession } from '@/lib/antiCheat';
import { useActiveChallenges } from '@/hooks/useActiveChallenges';
import { supabase } from '@/integrations/supabase/client';

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';
type QuizMode = 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';

interface LearnSession {
  surahNumber: number;
  ayahNumber: number;
  arabic: string;
  tajweedHtml?: string;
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
  const navigate = useNavigate();
  const { showTransliteration, progress, updateProgress, selectedEdition, useTajweed, tajweedColorMode } = useQuran();
  const { fetchSurah, loading } = useQuranData();
  const { fetchSurahWords } = useWordByWord();
  const { profile, syncXP, addWeeklyXP, isAuthenticated } = useProfile();
  const { updateStats } = useAchievements();
  const { activeChallenges, getChallengeBySurah } = useActiveChallenges(profile?.id);
  const challengeSubmitRef = useRef<{ challengeId: string; leagueName: string } | null>(null);
  
  // Session state
  const [practiceMode, setPracticeMode] = useState<'surah' | 'memorized' | null>(null);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [gameMode, setGameMode] = useState<GameMode>('mixed');
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [memorizedSessionSize, setMemorizedSessionSize] = useState(10);
  
  const [showPopularVerses, setShowPopularVerses] = useState(false);
  const [showDhikrCourse, setShowDhikrCourse] = useState(false);
  const [showAlphabetCourse, setShowAlphabetCourse] = useState(false);
  const [showWuduCourse, setShowWuduCourse] = useState(false);
  const [showHarakatCourse, setShowHarakatCourse] = useState(false);
  const [showTajweedCourse, setShowTajweedCourse] = useState(false);
  const [showAyahReview, setShowAyahReview] = useState(false);
  
  const [showHisnCourse, setShowHisnCourse] = useState(false);
  const [showNamesCourse, setShowNamesCourse] = useState(false);
  const [showPillarsCourse, setShowPillarsCourse] = useState(false);
  const [showImanCourse, setShowImanCourse] = useState(false);
  const [pendingSurah, setPendingSurah] = useState<number | null>(null);
  const [showSurahModeSelector, setShowSurahModeSelector] = useState(false);
  const [showReviewModeSelector, setShowReviewModeSelector] = useState(false);
  const [reviewGameMode, setReviewGameMode] = useState<GameMode>('mixed');
  const [reviewSessionSize, setReviewSessionSize] = useState(5);
  const [session, setSession] = useState<LearnSession[]>([]);
  const [sessionPreparing, setSessionPreparing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentQuizMode, setCurrentQuizMode] = useState<QuizMode>('flashcard');
  const [choices, setChoices] = useState<QuizChoiceValue[]>([]);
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

  // Hide global bottom nav whenever an immersive course / practice / mode-selector is open
  useEffect(() => {
    const immersive =
      showPopularVerses || showDhikrCourse || showAlphabetCourse ||
      showWuduCourse || showHarakatCourse || showTajweedCourse || showAyahReview ||
      showHisnCourse || showNamesCourse || showPillarsCourse || showImanCourse ||
      !!practiceMode || showSurahModeSelector || showReviewModeSelector || showModeSelector;
    if (immersive) document.body.dataset.hideBottomNav = '1';
    else delete document.body.dataset.hideBottomNav;
    return () => { delete document.body.dataset.hideBottomNav; };
  }, [
    showPopularVerses, showDhikrCourse, showAlphabetCourse,
    showWuduCourse, showHarakatCourse, showTajweedCourse, showAyahReview,
    showHisnCourse, showNamesCourse, showPillarsCourse, showImanCourse,
    practiceMode, showSurahModeSelector, showReviewModeSelector, showModeSelector,
  ]);

  // Practice sessions must always begin at the very top of the page.
  // Content (tajweed fonts, images) loads async and can shift layout, so we
  // re-assert the scroll position over a few frames instead of once.
  useEffect(() => {
    if (!practiceMode) return;
    let cancelled = false;
    let attempts = 0;
    const pin = () => {
      if (cancelled) return;
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (++attempts < 8) requestAnimationFrame(pin);
    };
    pin();
    const t = setTimeout(pin, 220);
    return () => { cancelled = true; clearTimeout(t); };
  }, [practiceMode, currentIndex, currentQuizMode, sessionPreparing]);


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
    const fatiha = surahMap.get(1);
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

  const generateAyahChoices = useCallback((sessionData: LearnSession[], index: number, useTajweedChoices: boolean): { choices: QuizChoice[], correctIndex: number } => {
    const correctAyah = sessionData[index];
    const otherAyahs = sessionData.filter((ayah, i) =>
      i !== index && `${ayah.surahNumber}:${ayah.ayahNumber}` !== `${correctAyah.surahNumber}:${correctAyah.ayahNumber}`
    );
    const taggedChoices = [
      ...shuffleArray(otherAyahs).slice(0, 3).map(ayah => ({ ayah, isCorrect: false })),
      { ayah: correctAyah, isCorrect: true },
    ];
    const shuffledChoices = shuffleArray(taggedChoices);
    const choices = shuffledChoices.map(({ ayah }) => ({
      text: useTajweedChoices && ayah.tajweedHtml ? ayah.tajweedHtml : ayah.arabic,
      surahNumber: ayah.surahNumber,
      ayahNumber: ayah.ayahNumber,
      isTajweed: useTajweedChoices && !!ayah.tajweedHtml,
      transliteration: ayah.transliteration,
    }));
    return { choices, correctIndex: shuffledChoices.findIndex(choice => choice.isCorrect) };
  }, []);

  // Setup next question
  const setupQuestion = useCallback((sessionData: LearnSession[], index: number, overrideGameMode?: GameMode) => {
    if (index >= sessionData.length) return;
    
    const effectiveGameMode = overrideGameMode ?? gameMode;
    const mode = effectiveGameMode === 'mixed' ? getRandomQuizMode() : effectiveGameMode as QuizMode;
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
      const useTajweedChoices = useTajweed && sessionData.every(s => !!s.tajweedHtml);
      const { choices: newChoices, correctIndex } = generateAyahChoices(sessionData, index, useTajweedChoices);
      setChoices(newChoices);
      setCorrectChoice(correctIndex);
    }
  }, [gameMode, generateChoices, generateAyahChoices, useTajweed]);

  // Handle surah card click - show mode selector first
  const handleSurahClick = (surahNumber: number) => {
    setPendingSurah(surahNumber);
    setShowSurahModeSelector(true);
  };

  // Start a challenge practice session directly
  const startChallengePractice = (surahNumber: number, challengeId: string, leagueName: string) => {
    challengeSubmitRef.current = { challengeId, leagueName };
    setPendingSurah(surahNumber);
    setShowSurahModeSelector(true);
  };

  // Start session from a specific surah with selected mode
  const startSurahSession = async (surahNumber: number, mode: GameMode, order: 'random' | 'sequential' = 'random') => {
    setGameMode(mode);
    setSelectedSurah(surahNumber);
    setPracticeMode('surah');
    setShowSurahModeSelector(false);
    setPendingSurah(null);
    setSessionPreparing(true);

    // Fire-and-forget WBW prefetch when fill-in-the-blank may appear, so the
    // first fillblank question doesn't pay a full network round-trip and the
    // surah works offline in fillblank mode after first open.
    if (mode === 'fillblank' || mode === 'mixed') {
      const meta = surahMap.get(surahNumber);
      if (meta) fetchSurahWords(surahNumber, meta.numberOfAyahs).catch(() => {});
    }

    try {
      // Always fetch plain text (KFGQPC source). Pass selectedEdition so the
      // cache key matches SurahPage — otherwise quizmode caches under bare
      // language code and SurahPage misses, refetches, and (offline) caches
      // an empty translation that sticks even after coming back online.
      const data = await fetchSurah(surahNumber, false, selectedEdition?.languageCode || 'en', selectedEdition);

      if (data) {
        // Build QCF V4 tajweed overlay when enabled
        let tajweedMap: Map<number, string> | null = null;
        if (useTajweed) {
          const kfgqpcAyahs = data.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
          tajweedMap = await buildTajweedForSurah(surahNumber, kfgqpcAyahs, { loadFonts: 'await' });
          if (tajweedColorMode === 'dark') {
            await ensureColrv2TajweedForSurah(surahNumber, { loadFonts: 'await' });
          }
        }

        const orderedData = data.arabic.map((arabic, index) => ({
          surahNumber,
          ayahNumber: index + 1,
          arabic: arabic.text,
          tajweedHtml: tajweedMap?.get(index + 1) || undefined,
          translation: data.translation[index]?.text || '',
          transliteration: data.transliteration[index]?.text || '',
        }));
        const sessionData = order === 'sequential' ? orderedData : shuffleArray(orderedData);

        setSession(sessionData);
        setCurrentIndex(0);
        setGameState(prev => ({ ...prev, streak: 0, maxStreak: 0, correct: 0, total: 0 }));
        setupQuestion(sessionData, 0, mode);
      }
    } finally {
      setSessionPreparing(false);
    }
  };

  // Start session from all memorized ayahs
  const startMemorizedSession = async (limit?: number, mode?: GameMode) => {
    setPracticeMode('memorized');
    setSessionPreparing(true);
    if (mode) setGameMode(mode);

    try {
      // Group memorized ayahs by surah for efficient fetching
      const surahGroups = memorizedAyahs.reduce((acc, p) => {
        if (!acc[p.surahNumber]) acc[p.surahNumber] = [];
        acc[p.surahNumber].push(p.ayahNumber);
        return acc;
      }, {} as Record<number, number[]>);

      const allSessionData: LearnSession[] = [];

      // Fetch all surahs that have memorized ayahs - always use plain text
      for (const [surahNum, ayahNums] of Object.entries(surahGroups)) {
        const num = Number(surahNum);
        // Fire-and-forget WBW prefetch so fillblank questions in mixed mode
        // are warm and offline-ready for every memorized surah.
        const meta = surahMap.get(num);
        if (meta) fetchSurahWords(num, meta.numberOfAyahs).catch(() => {});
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

          for (const ayahNum of ayahNums) {
            const index = ayahNum - 1;
            if (data.arabic[index]) {
              allSessionData.push({
                surahNumber: num,
                ayahNumber: ayahNum,
                arabic: data.arabic[index].text,
                tajweedHtml: tajweedMap?.get(ayahNum) || undefined,
                translation: data.translation[index]?.text || '',
                transliteration: data.transliteration[index]?.text || '',
              });
            }
          }
        }
      }

      const shuffledSession = shuffleArray(allSessionData);
      const limitedSession = limit ? shuffledSession.slice(0, limit) : shuffledSession;
      setSession(limitedSession);
      setCurrentIndex(0);
      setGameState(prev => ({ ...prev, streak: 0, maxStreak: 0, correct: 0, total: 0 }));
      setupQuestion(limitedSession, 0, mode);
      startSessionTracking();
    } finally {
      setSessionPreparing(false);
    }
  };

  const handleCorrect = () => {
    recordAnswer();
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
    const practiceLevel = progress.find(p => p.surahNumber === current.surahNumber && p.ayahNumber === current.ayahNumber)?.level || 0;
    // Practice only marks as learned (level 1), doesn't level up beyond that — only Ayah Review levels up retention
    if (practiceLevel < 1) {
      updateProgress(current.surahNumber, current.ayahNumber, 1);
    }
    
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
    
    // Track daily challenge progress based on quiz mode
    incrementDailyChallengeProgress(currentQuizMode as any);
    // Memorize: tracked when level goes from 0 to 1
    const currentLevel = progress.find(p => p.surahNumber === current.surahNumber && p.ayahNumber === current.ayahNumber)?.level || 0;
    if (currentLevel === 0) {
      incrementDailyChallengeProgress('memorize');
    }
    // Review: any correct answer on an already-memorized ayah
    if (currentLevel >= 1) {
      incrementDailyChallengeProgress('review');
    }
    
    // Update achievement stats so achievements can unlock
    updateStats({ currentStreak: newStreak });
    // Sync to profile if authenticated
    if (isAuthenticated) {
      syncXP(newXp, newLevel, newStreak);
      addWeeklyXP(xpEarned);
    }
    
    if (currentIndex < session.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setupQuestion(session, nextIndex);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  const handleIncorrect = () => {
    recordAnswer();
    setGameState(prev => ({
      ...prev,
      streak: 0,
      total: prev.total + 1,
    }));
    
    if (currentIndex < session.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setupQuestion(session, nextIndex);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  const resetSession = () => {
    setPracticeMode(null);
    setSelectedSurah(null);
    setSession([]);
    setCurrentIndex(0);
    setShowModeSelector(false);
    challengeSubmitRef.current = null;
  };

  const isSessionComplete = session.length > 0 && currentIndex === session.length - 1 && gameState.total >= session.length;
  const progressPercent = session.length > 0 ? ((currentIndex + 1) / session.length) * 100 : 0;

  // Report session for anti-cheat analysis when complete + submit challenge score
  const challengeSubmitted = useRef(false);
  useEffect(() => {
    if (isSessionComplete && isAuthenticated && gameState.total >= 5) {
      reportSession(gameState.xp, gameState.correct, gameState.total);
      // Post activity feed event for session completion
      if (profile?.id && selectedSurah) {
        const surahName = surahMap.get(selectedSurah)?.englishName || 'a surah';
        supabase.from('activity_feed').insert([{
          user_id: profile.id,
          event_type: 'memorize',
          event_data: { surahName, count: gameState.correct, accuracy: Math.round((gameState.correct / gameState.total) * 100) } as any,
        }]).then(() => {});
      }
    }
    // Submit to league challenge if applicable
    if (isSessionComplete && challengeSubmitRef.current && !challengeSubmitted.current) {
      challengeSubmitted.current = true;
      const submitChallengeScore = async () => {
        try {
          const { challengeId } = challengeSubmitRef.current!;
          // Fetch existing score
          const { data: existing } = await supabase
            .from('league_challenge_scores')
            .select('*')
            .eq('challenge_id', challengeId)
            .eq('user_id', profile?.id)
            .maybeSingle();

          const newSessions = (existing?.sessions_completed || 0) + 1;
          const newCorrect = (existing?.total_correct || 0) + gameState.correct;
          const newTotal = (existing?.total_questions || 0) + gameState.total;
          const accuracy = newTotal > 0 ? newCorrect / newTotal : 0;
          const newScore = Math.round(newSessions * accuracy * 10);

          await supabase
            .from('league_challenge_scores')
            .upsert({
              challenge_id: challengeId,
              user_id: profile?.id,
              sessions_completed: newSessions,
              total_correct: newCorrect,
              total_questions: newTotal,
              score: newScore,
            } as any, { onConflict: 'challenge_id,user_id' });
        } catch (err) {
          console.error('Error submitting challenge score:', err);
        }
      };
      submitChallengeScore();
    }
    if (!isSessionComplete) {
      challengeSubmitted.current = false;
    }
  }, [isSessionComplete]);

  return (
    <>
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
                  data-opc="learn-review"
                  className="w-full p-6 h-auto rounded-2xl hover:opacity-90 relative overflow-hidden border backdrop-blur-md"
                  style={{
                    backgroundColor: 'hsl(var(--learn-studio-review-bg) / calc(calc(0.95 * var(--opacity-learn-review, 1)) * var(--learn-studio-review-bg-a, 1)))',
                    borderColor: 'hsl(var(--learn-studio-review-border) / calc(calc(0.6 * var(--opacity-learn-review, 1)) * var(--learn-studio-review-border-a, 1)))',
                    color: 'hsl(var(--learn-studio-review-subtitle) / var(--learn-studio-review-subtitle-a, 1))',
                  }}
                >
                  
                  <div className="flex items-center gap-4 w-full relative z-10">
                    <div className="text-left flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-lg font-semibold" style={{ color: 'hsl(var(--learn-studio-review-title) / var(--learn-studio-review-title-a, 1))' }}>Review Due!</p>
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'hsl(var(--learn-studio-review-badge-bg) / calc(0.18 * var(--learn-studio-review-badge-bg-a, 1)))', color: 'hsl(var(--learn-studio-review-badge-text) / var(--learn-studio-review-badge-text-a, 1))' }}>
                          {ayahsDueForReview.length}
                        </span>
                      </div>
                      <p className="text-sm opacity-90" style={{ color: 'hsl(var(--learn-studio-review-subtitle) / var(--learn-studio-review-subtitle-a, 1))' }}>
                        {ayahsDueForReview.length} ayah{ayahsDueForReview.length !== 1 ? 's' : ''} ready for spaced review
                      </p>
                    </div>
                    <RotateCcw className="w-6 h-6" style={{ color: 'hsl(var(--learn-studio-review-icon) / var(--learn-studio-review-icon-a, 1))' }} />
                  </div>
                </Button>
              </div>
            )}

            {/* Practice Memorized Section */}
            {hasMemorizedContent && (
              <div className="mb-4">
                <Button
                  onClick={() => setShowModeSelector(true)}
                  data-opc="learn-practice"
                  className="w-full p-6 h-auto rounded-2xl hover:opacity-90 relative overflow-hidden border backdrop-blur-md"
                  style={{
                    backgroundColor: 'hsl(var(--learn-studio-practice-bg) / calc(calc(0.95 * var(--opacity-learn-practice, 1)) * var(--learn-studio-practice-bg-a, 1)))',
                    borderColor: 'hsl(var(--learn-studio-practice-border) / calc(calc(0.6 * var(--opacity-learn-practice, 1)) * var(--learn-studio-practice-border-a, 1)))',
                    color: 'hsl(var(--learn-studio-practice-subtitle) / var(--learn-studio-practice-subtitle-a, 1))',
                  }}
                >
                  <div className="flex items-center gap-4 w-full relative z-10">
                    <div className="text-left flex-1">
                      <p className="text-lg font-semibold" style={{ color: 'hsl(var(--learn-studio-practice-title) / var(--learn-studio-practice-title-a, 1))' }}>Practice All Memorized</p>
                      <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-practice-subtitle) / var(--learn-studio-practice-subtitle-a, 1))' }}>{memorizedAyahs.length} verses</p>
                    </div>
                    <Play className="w-6 h-6" style={{ color: 'hsl(var(--learn-studio-practice-icon) / var(--learn-studio-practice-icon-a, 1))' }} />
                  </div>
                </Button>
              </div>
            )}


            {/* Lesson Plan builder */}
            <div className="mb-4">
              <Button
                onClick={() => navigate('/plan')}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Lesson Plan</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Pick a surah and get a daily schedule with audio</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Learn Arabic for Quran Course */}
            <div className="mb-4">

              <Button
                onClick={() => setShowAlphabetCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Learn Arabic for Quran</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Master the alphabet with lessons & quizzes</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Noorani Qa'idah Course */}
            <div className="mb-4">
              <Button
                onClick={() => navigate('/noorani')}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Noorani Qa'idah</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>17 lessons — Tajweed foundations & pronunciation</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Harakat & Vowels Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowHarakatCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Harakat & Vowels</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Learn Quranic Arabic vowel marks</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Popular Verses Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowPopularVerses(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Popular Verses</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Ayatul Kursi, Amana Rasool & more</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Dhikr Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowDhikrCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Dhikr & Adhkar</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Daily remembrance with counter</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Wudu Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowWuduCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Learn Wudu</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Step-by-step ablution guide</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Hisn al-Muslim Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowHisnCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Hisn al-Muslim</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Fortress of the Muslim - 77+ duas</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* 99 Names of Allah Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowNamesCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>99 Names of Allah</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Learn & quiz the Beautiful Names</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* 5 Pillars of Islam Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowPillarsCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>5 Pillars of Islam</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>The foundations of Muslim life</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* 6 Articles of Iman Course */}
            <div className="mb-4">
              <Button
                onClick={() => setShowImanCourse(true)}
                variant="ghost"
                className="w-full p-5 h-auto rounded-2xl border shadow-soft hover:shadow-card backdrop-blur-md transition-all duration-300"
                data-opc="learn-course" style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="text-left flex-1">
                    <p className="text-base font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>6 Articles of Iman</p>
                    <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>The pillars of faith</p>
                  </div>
                  <ArrowRight className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                </div>
              </Button>
            </div>

            {/* Course Modals */}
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
              <div className="fixed inset-0 bg-background z-50 overflow-auto p-4 pb-8">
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
            {showAyahReview && (
              <AyahReviewCourse 
                onClose={() => setShowAyahReview(false)}
                gameMode={reviewGameMode}
                sessionLimit={reviewSessionSize}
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
            {showHisnCourse && (
              <HisnAlMuslimCourse onClose={() => setShowHisnCourse(false)} />
            )}
            {showNamesCourse && (
              <NamesOfAllahCourse onClose={() => setShowNamesCourse(false)} />
            )}
            {showPillarsCourse && (
              <PillarsCourse onClose={() => setShowPillarsCourse(false)} />
            )}
            {showImanCourse && (
              <ArticlesOfImanCourse onClose={() => setShowImanCourse(false)} />
            )}

            {/* Mode Selection Sheet */}
            <QuizModeSelectionDialog
              isOpen={showModeSelector}
              onClose={() => setShowModeSelector(false)}
              onStart={(mode, size) => {
                setGameMode(mode);
                setShowModeSelector(false);
                startMemorizedSession(
                  size && size < memorizedAyahs.length ? size : undefined,
                  mode
                );
              }}
              title="Choose Practice Mode"
              showSessionSlider
              totalAyahs={memorizedAyahs.length}
              sessionSize={memorizedSessionSize}
              onSessionSizeChange={setMemorizedSessionSize}
            />


            {/* Surah Mode Selection Dialog */}
            <QuizModeSelectionDialog
              isOpen={showSurahModeSelector}
              onClose={() => {
                setShowSurahModeSelector(false);
                setPendingSurah(null);
              }}
              onStart={(mode, _size, order) => {
                if (pendingSurah) {
                  startSurahSession(pendingSurah, mode, order);
                }
              }}
              title={`Practice ${surahMap.get(pendingSurah!)?.englishName || 'Surah'}`}
              subtitle={`${surahMap.get(pendingSurah!)?.numberOfAyahs || 0} verses`}
              showOrderToggle
            />

            {/* Review Mode Selection Dialog */}
            <QuizModeSelectionDialog
              isOpen={showReviewModeSelector}
              onClose={() => setShowReviewModeSelector(false)}
              onStart={(mode, size) => {
                setReviewGameMode(mode);
                if (size) setReviewSessionSize(size);
                setShowReviewModeSelector(false);
                setShowAyahReview(true);
              }}
              title="Review Due Ayahs"
              subtitle={`${ayahsDueForReview.length} ayah${ayahsDueForReview.length !== 1 ? 's' : ''} ready for review`}
              showSessionSlider
              totalAyahs={ayahsDueForReview.length}
              sessionSize={reviewSessionSize}
              onSessionSizeChange={setReviewSessionSize}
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
                  p => p.surahNumber === surah.number && p.level >= 5
                ).length;
                const progressPercent = Math.round((surahProgress / surah.numberOfAyahs) * 100);
                const activeChallenge = getChallengeBySurah(surah.number);

                return (
                  <div key={surah.number} className="flex flex-col gap-1.5">
                    <button
                      onClick={() => handleSurahClick(surah.number)}
                      data-opc="learn-surah"
                      className="relative rounded-xl p-4 border transition-all text-left overflow-hidden group"
                      style={{
                        backgroundColor: 'hsl(var(--learn-studio-surah-bg) / calc(calc(0.95 * var(--opacity-learn-surah, 1)) * var(--learn-studio-surah-bg-a, 1)))',
                        borderColor: 'hsl(var(--learn-studio-surah-border) / calc(calc(0.6 * var(--opacity-learn-surah, 1)) * var(--learn-studio-surah-border-a, 1)))',
                      }}
                    >
                      <div
                        className="absolute bottom-0 left-0 h-1"
                        style={{ width: `${progressPercent}%`, backgroundColor: 'hsl(var(--learn-studio-surah-progress) / var(--learn-studio-surah-progress-a, 1))' }}
                      />
                      <p className="font-arabic text-lg mb-1" style={{ color: 'hsl(var(--learn-studio-surah-arabic) / var(--learn-studio-surah-arabic-a, 1))' }}>{surah.name}</p>
                      <p className="text-sm font-medium" style={{ color: 'hsl(var(--learn-studio-surah-english) / var(--learn-studio-surah-english-a, 1))' }}>{surah.englishName}</p>
                      <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-surah-verses) / var(--learn-studio-surah-verses-a, 1))' }}>{surah.numberOfAyahs} verses</p>
                      <ArrowRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'hsl(var(--learn-studio-surah-arrow) / var(--learn-studio-surah-arrow-a, 1))' }} />
                    </button>
                    {activeChallenge && (
                      <button
                        onClick={() => startChallengePractice(surah.number, activeChallenge.id, activeChallenge.league_name)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 border border-primary/30 text-primary text-xs font-medium hover:bg-primary/25 transition-colors"
                      >
                        <Swords className="w-3 h-3" />
                        <span className="truncate">{activeChallenge.league_name} Challenge</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : loading || sessionPreparing ? (
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Preparing your practice session...</p>
            </div>
          </div>
        ) : session.length > 0 ? (
          <div key={`quiz-${currentIndex}`} className="pt-1 pb-8 animate-fade-in">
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
                  arabicText={useTajweed && session[currentIndex].tajweedHtml ? session[currentIndex].tajweedHtml! : session[currentIndex].arabic}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  transliteration={showTransliteration ? session[currentIndex].transliteration : undefined}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                  onSkip={handleIncorrect}
                  useTajweed={useTajweed && !!session[currentIndex].tajweedHtml}
                />
              ) : currentQuizMode === 'fillblank' ? (
                <FillInBlankCard
                  key={`fillblank-${session[currentIndex].surahNumber}-${session[currentIndex].ayahNumber}-${currentIndex}`}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  surahName={surahMap.get(session[currentIndex].surahNumber)?.englishName || ''}
                  transliteration={session[currentIndex].transliteration}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                />

              ) : (
                <QuizCard
                  mode={currentQuizMode as 'flashcard' | 'audio' | 'choice' | 'fillblank'}
                  arabicText={useTajweed && session[currentIndex].tajweedHtml ? session[currentIndex].tajweedHtml! : session[currentIndex].arabic}
                  translation={session[currentIndex].translation}
                  transliteration={session[currentIndex].transliteration}
                  surahName={surahMap.get(session[currentIndex].surahNumber)?.englishName || ''}
                  surahNumber={session[currentIndex].surahNumber}
                  ayahNumber={session[currentIndex].ayahNumber}
                  choices={choices}
                  correctChoice={correctChoice}
                  onCorrect={handleCorrect}
                  onIncorrect={handleIncorrect}
                  showTransliteration={showTransliteration}
                  useTajweed={useTajweed && !!session[currentIndex].tajweedHtml}
                />
              )
            ) : (
              <SessionComplete
                correct={gameState.correct}
                total={gameState.total}
                xpEarned={gameState.correct * 10 + gameState.maxStreak * 5}
                maxStreak={gameState.maxStreak}
                level={gameState.level}
                challengeInfo={challengeSubmitRef.current ? {
                  leagueName: challengeSubmitRef.current.leagueName,
                } : undefined}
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

      </div>
    </>
  );
};

export default LearnPage;
