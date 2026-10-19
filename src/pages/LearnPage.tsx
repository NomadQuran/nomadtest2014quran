import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Sparkles, ArrowRight, Flame, Zap, BookMarked, Play, Settings2, Mic, Trophy, Star, Heart, BookOpen, Droplets, Languages, Music, Clock, RotateCcw, Search, X, Swords, ChevronRight, Shapes, Type, HandHeart, Landmark, ShieldCheck } from 'lucide-react';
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
import SurahListCourse from '@/components/learn/SurahListCourse';
import DhikrCourse from '@/components/learn/DhikrCourse';
import LearnArabicCourse from '@/components/learn/LearnArabicCourse';
import WuduCourse from '@/components/learn/WuduCourse';
import { HarakatCourse } from '@/components/learn/HarakatCourse';

import AyahReviewCourse from '@/components/learn/AyahReviewCourse';

import HisnAlMuslimCourse from '@/components/learn/HisnAlMuslimCourse';
import NamesOfAllahCourse from '@/components/learn/NamesOfAllahCourse';
import QuranWordsCourse from '@/components/learn/QuranWordsCourse';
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

type LearnTrackId = 'all' | 'foundations' | 'quran' | 'essentials' | 'surahs';
const LEARN_TRACKS: { id: LearnTrackId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'foundations', label: 'Reading foundations' },
  { id: 'quran', label: 'Quran' },
  { id: 'essentials', label: 'Islamic essentials' },
  { id: 'surahs', label: 'Practice by surah' },
];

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
  const [showSurahList, setShowSurahList] = useState(false);
  const [showDhikrCourse, setShowDhikrCourse] = useState(false);
  const [showAlphabetCourse, setShowAlphabetCourse] = useState(false);
  const [showWuduCourse, setShowWuduCourse] = useState(false);
  const [showHarakatCourse, setShowHarakatCourse] = useState(false);
  const [showTajweedCourse, setShowTajweedCourse] = useState(false);
  const [showAyahReview, setShowAyahReview] = useState(false);
  
  const [showHisnCourse, setShowHisnCourse] = useState(false);
  const [showNamesCourse, setShowNamesCourse] = useState(false);
  const [showWordsCourse, setShowWordsCourse] = useState(false);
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
      showPopularVerses || showSurahList || showDhikrCourse || showAlphabetCourse ||
      showWuduCourse || showHarakatCourse || showTajweedCourse || showAyahReview ||
      showHisnCourse || showNamesCourse || showWordsCourse || showPillarsCourse || showImanCourse ||
      !!practiceMode || showSurahModeSelector || showReviewModeSelector || showModeSelector;
    if (immersive) document.body.dataset.hideBottomNav = '1';
    else delete document.body.dataset.hideBottomNav;
    return () => { delete document.body.dataset.hideBottomNav; };
  }, [
    showPopularVerses, showSurahList, showDhikrCourse, showAlphabetCourse,
    showWuduCourse, showHarakatCourse, showTajweedCourse, showAyahReview,
    showHisnCourse, showNamesCourse, showWordsCourse, showPillarsCourse, showImanCourse,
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
  const [track, setTrack] = useState<LearnTrackId>('all');
  const [surahFilter, setSurahFilter] = useState<'juz' | 'progress'>('juz');
  const courses: { group: LearnTrackId; title: string; subtitle: string; badge?: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void }[] = [
    { group: 'foundations', title: "Noorani Qa'idah", subtitle: 'Tajweed foundations & pronunciation', badge: '17 lessons', icon: BookOpen, onClick: () => navigate('/noorani') },
    { group: 'foundations', title: 'Learn Arabic for Quran', subtitle: 'Master the alphabet with lessons & quizzes', badge: '28 letters', icon: Type, onClick: () => setShowAlphabetCourse(true) },
    { group: 'foundations', title: 'Harakat & Vowels', subtitle: 'Quranic Arabic vowel marks', icon: Languages, onClick: () => setShowHarakatCourse(true) },
    { group: 'quran', title: 'Popular Verses', subtitle: 'Ayatul Kursi, Amana Rasool & more', icon: BookMarked, onClick: () => setShowPopularVerses(true) },
    { group: 'quran', title: 'Surah list', subtitle: 'Your own surah playlist, looped with screen off', icon: Music, onClick: () => setShowSurahList(true) },
    { group: 'essentials', title: 'Hisn al-Muslim', subtitle: 'Fortress of the Muslim', badge: '77+ duas', icon: ShieldCheck, onClick: () => setShowHisnCourse(true) },
    { group: 'essentials', title: 'Dhikr & Adhkar', subtitle: 'Daily remembrance with counter', icon: HandHeart, onClick: () => setShowDhikrCourse(true) },
    { group: 'essentials', title: '99 Names of Allah', subtitle: 'Learn & quiz the Beautiful Names', badge: '99', icon: Star, onClick: () => setShowNamesCourse(true) },
    { group: 'essentials', title: 'Quranic Words', subtitle: '500 words covering most of the Quran', badge: '500', icon: Star, onClick: () => setShowWordsCourse(true) },
    { group: 'essentials', title: 'Learn Wudu', subtitle: 'Step-by-step ablution guide', icon: Droplets, onClick: () => setShowWuduCourse(true) },
    { group: 'essentials', title: '5 Pillars of Islam', subtitle: 'The foundations of Muslim life', badge: '5', icon: Landmark, onClick: () => setShowPillarsCourse(true) },
    { group: 'essentials', title: '6 Articles of Iman', subtitle: 'The pillars of faith', badge: '6', icon: Heart, onClick: () => setShowImanCourse(true) },
  ];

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
    if (surahFilter === 'progress') {
      const started = new Set(progress.filter(p => p.level >= 1).map(p => p.surahNumber));
      return surahList.filter(s => started.has(s.number));
    }
    // Default: Al-Fatiha + Juz Amma (78-114)
    const fatiha = surahMap.get(1);
    const juzAmma = surahList.filter(s => s.number >= 78 && s.number <= 114).reverse();
    return fatiha ? [fatiha, ...juzAmma] : juzAmma;
  }, [surahSearch, surahFilter, progress]);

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
      setTimeout(() => setShowLevelUp(true), 1200);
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
            {/* Stats hero */}
            <div className="card-frosted rounded-2xl border border-border/40 p-4 mb-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">Your learning</p>
                  <p className="text-xs text-muted-foreground">{100 - (gameState.xp % 100)} XP to level {gameState.level + 1}</p>
                </div>
              </div>
              <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${gameState.xp % 100}%` }} />
                </div>
                <div className="grid grid-cols-3 divide-x divide-border/30 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-foreground">{gameState.level}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Level</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-foreground flex items-center justify-center gap-1"><Zap className="w-4 h-4 text-primary" />{gameState.xp}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total XP</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-foreground">{memorizedAyahs.length}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Memorized</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Today */}
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-2">Today</p>
            {hasAyahsDueForReview && (
              <button
                onClick={() => setShowReviewModeSelector(true)}
                data-opc="learn-review"
                className="w-full mb-2 rounded-2xl border backdrop-blur-md p-4 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
                style={{
                  backgroundColor: 'hsl(var(--learn-studio-review-bg) / calc(calc(0.95 * var(--opacity-learn-review, 1)) * var(--learn-studio-review-bg-a, 1)))',
                  borderColor: 'hsl(var(--learn-studio-review-border) / calc(calc(0.6 * var(--opacity-learn-review, 1)) * var(--learn-studio-review-border-a, 1)))',
                }}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'hsl(var(--learn-studio-review-badge-bg) / calc(0.18 * var(--learn-studio-review-badge-bg-a, 1)))' }}>
                  <RotateCcw className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-review-icon) / var(--learn-studio-review-icon-a, 1))' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-review-title) / var(--learn-studio-review-title-a, 1))' }}>Review due</p>
                  <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-review-subtitle) / var(--learn-studio-review-subtitle-a, 1))' }}>
                    {ayahsDueForReview.length} ayah{ayahsDueForReview.length !== 1 ? 's' : ''} ready for spaced review
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full" style={{ backgroundColor: 'hsl(var(--learn-studio-review-badge-bg) / calc(0.18 * var(--learn-studio-review-badge-bg-a, 1)))', color: 'hsl(var(--learn-studio-review-badge-text) / var(--learn-studio-review-badge-text-a, 1))' }}>
                  {ayahsDueForReview.length}
                </span>
              </button>
            )}
            <div className={cn('grid gap-2 mb-5', hasMemorizedContent ? 'grid-cols-2' : 'grid-cols-1')}>
              {hasMemorizedContent && (
                <button
                  onClick={() => setShowModeSelector(true)}
                  data-opc="learn-practice"
                  className="rounded-2xl border backdrop-blur-md p-4 text-left space-y-2 active:scale-[0.99] transition-transform"
                  style={{
                    backgroundColor: 'hsl(var(--learn-studio-practice-bg) / calc(calc(0.95 * var(--opacity-learn-practice, 1)) * var(--learn-studio-practice-bg-a, 1)))',
                    borderColor: 'hsl(var(--learn-studio-practice-border) / calc(calc(0.6 * var(--opacity-learn-practice, 1)) * var(--learn-studio-practice-border-a, 1)))',
                  }}
                >
                  <Play className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-practice-icon) / var(--learn-studio-practice-icon-a, 1))' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-practice-title) / var(--learn-studio-practice-title-a, 1))' }}>Practice memorized</p>
                    <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-practice-subtitle) / var(--learn-studio-practice-subtitle-a, 1))' }}>{memorizedAyahs.length} verses</p>
                  </div>
                </button>
              )}
              <button
                onClick={() => navigate('/plan')}
                data-opc="learn-course"
                className="rounded-2xl border backdrop-blur-md p-4 text-left space-y-2 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
              >
                <Clock className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>Lesson plan</p>
                  <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>Daily schedule with audio</p>
                </div>
              </button>
            </div>

            {/* Track switcher — swipes here scroll the list, never switch tabs */}
            <div
              data-no-swipe-nav
              className="card-frosted rounded-2xl border border-border/40 p-1 mb-4 -mx-0"
            >
              <div
                className="flex gap-1 overflow-x-auto scrollbar-none overscroll-x-contain touch-pan-x snap-x"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  const max = el.scrollWidth - el.clientWidth;
                  const thumb = el.parentElement?.querySelector<HTMLElement>('[data-track-thumb]');
                  if (thumb) thumb.style.left = `${max > 0 ? (el.scrollLeft / max) * 60 : 0}%`;
                }}
                style={{
                  maskImage: 'linear-gradient(to right, transparent 0, black 10px, black calc(100% - 14px), transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, transparent 0, black 10px, black calc(100% - 14px), transparent 100%)',
                }}
              >
                {LEARN_TRACKS.map(t => {
                  const Icon = { all: Sparkles, foundations: Type, quran: BookOpen, essentials: HandHeart, surahs: BookMarked }[t.id];
                  const active = track === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTrack(t.id)}
                      className={cn(
                        'snap-start shrink-0 h-9 px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition-all',
                        active
                          ? 'bg-primary text-primary-foreground shadow-soft'
                          : 'text-muted-foreground active:bg-background/40'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <div className="relative mx-auto mt-1 mb-0.5 h-[3px] w-12 rounded-full bg-muted/40 overflow-hidden">
                <div data-track-thumb className="absolute top-0 h-full w-[40%] rounded-full bg-primary/70 transition-[left] duration-75" style={{ left: 0 }} />
              </div>
            </div>

            {/* Course groups */}
            {LEARN_TRACKS.filter(t => t.id !== 'all' && t.id !== 'surahs' && (track === 'all' || track === t.id)).map(group => {
              const items = courses.filter(c => c.group === group.id);
              return (
                <div key={group.id} className="mb-5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-2">{group.label}</p>
                  <div
                    data-opc="learn-course"
                    className="rounded-2xl border backdrop-blur-md overflow-hidden divide-y divide-border/30"
                    style={{ backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opacity-learn-course, 1)) * var(--learn-studio-course-border-a, 1)))' }}
                  >
                    {items.map(c => {
                      const Icon = c.icon;
                      return (
                        <button key={c.title} onClick={c.onClick} className="w-full flex items-center gap-3 p-3.5 text-left active:bg-background/20 transition-colors">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold truncate" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>{c.title}</p>
                              {c.badge && <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground tabular-nums">{c.badge}</span>}
                            </div>
                            <p className="text-xs truncate" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>{c.subtitle}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Course Modals */}
            {showPopularVerses && (
              <PopularVersesCourse onClose={() => setShowPopularVerses(false)} />
            )}
            {showSurahList && <SurahListCourse onClose={() => setShowSurahList(false)} />}
            {showDhikrCourse && (
              <DhikrCourse onClose={() => setShowDhikrCourse(false)} />
            )}
            {showAlphabetCourse && (
              <LearnArabicCourse onClose={() => setShowAlphabetCourse(false)} />
            )}
            {showWuduCourse && (
              <>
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
              </>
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
            {showWordsCourse && (
              <QuranWordsCourse onClose={() => setShowWordsCourse(false)} />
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

            {(track === 'all' || track === 'surahs') && (<>
            <div className="flex items-center justify-between mb-2 px-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Practice by surah</p>
              <div className="flex gap-1.5">
                {([['juz', "Juz 'Amma"], ['progress', 'In progress']] as const).map(([id, label]) => (
                  <button key={id} onClick={() => setSurahFilter(id)} className={cn('h-7 px-2.5 rounded-full text-[11px] font-medium border transition-colors', surahFilter === id ? 'bg-primary/15 text-primary border-primary/40' : 'bg-background/30 text-muted-foreground border-border/40')}>{label}</button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search all 114 surahs..."
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-background/30 backdrop-blur-md border border-border/40 rounded-xl text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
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
            {!surahSearch && displayedSurahs.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-6">No surahs in progress yet.</p>
            )}
            </>)}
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
              <div className="mb-2 flex justify-center">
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
