import React, { useMemo, useState, useEffect } from 'react';
import { BarChart3, Trophy, Flame, Target, Award, Zap, ChevronRight, TrendingUp, BookOpen, BookMarked, Clock, Brain, Calendar } from 'lucide-react';
import Header from '@/components/layout/Header';
import HafizTestCourse from '@/components/learn/HafizTestCourse';
import BottomNav from '@/components/layout/BottomNav';
import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuran } from '@/context/QuranContext';
import { surahList, surahMap } from '@/data/surahs';
import { achievements } from '@/data/achievements';
import { getDailyChallengeProgress } from '@/data/dailyChallenges';
import { useAchievements } from '@/hooks/useAchievements';
import AchievementBadge from '@/components/achievements/AchievementBadge';
import AchievementUnlocked from '@/components/achievements/AchievementUnlocked';
import DailyChallengeCard from '@/components/challenges/DailyChallengeCard';
import { loadDailyStats } from '@/components/learn/AyahReviewStats';
import { computeCurrentStreak, computeBestStreak } from '@/lib/streakCalc';
import FriendsRankings from '@/components/progress/FriendsRankings';
import WeeklyActivityHeatmap from '@/components/progress/WeeklyActivityHeatmap';
import TodaySessionCard from '@/components/progress/TodaySessionCard';
import MemorizationInsights from '@/components/progress/MemorizationInsights';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';

const ProgressPage: React.FC = () => {
  const { progress } = useQuran();
  const navigate = useNavigate();
  const { 
    userAchievements, 
    stats, 
    newAchievements, 
    clearNewAchievements,
    getAchievementProgress,
    isUnlocked,
    updateStats
  } = useAchievements();

  const [dailyChallenge, setDailyChallenge] = useState(getDailyChallengeProgress());
  const [showingAchievement, setShowingAchievement] = useState<typeof achievements[0] | null>(null);
  const [hafizTestSurah, setHafizTestSurah] = useState<number | null>(null);

  // Show new achievements one by one
  const shownAchievementIds = React.useRef<Set<string>>(new Set());
  
  useEffect(() => {
    if (newAchievements.length > 0 && !showingAchievement) {
      const unshown = newAchievements.find(a => !shownAchievementIds.current.has(a.id));
      if (unshown) {
        shownAchievementIds.current.add(unshown.id);
        setShowingAchievement(unshown);
      } else {
        // All have been shown, clear
        clearNewAchievements();
      }
    }
  }, [newAchievements, showingAchievement, clearNewAchievements]);

  const handleAchievementClose = () => {
    setShowingAchievement(null);
  };

  // Refresh daily challenge
  useEffect(() => {
    const interval = setInterval(() => {
      setDailyChallenge(getDailyChallengeProgress());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const localStats = useMemo(() => {
    const totalAyahs = 6236;
    // True mastery = level 10 (consistent with the 10-tier system in Stats tab and Hafiz badges).
    const mastered = progress.filter(p => p.level >= 10).length;
    // Anything started but not yet fully mastered.
    const learning = progress.filter(p => p.level >= 1 && p.level < 10).length;
    const totalLearning = progress.filter(p => p.level >= 1).length;
    const percentMastered = Math.round((mastered / totalAyahs) * 100);
    const percentLearning = Math.round((totalLearning / totalAyahs) * 100);

    // Streak: consecutive active days (reviews OR new ayahs learned), based on daily-stats.
    // Single source of truth shared with the Stats tab so both numbers always match.
    const streak = computeCurrentStreak();

    // Count surahs with any progress
    const surahsInProgress = new Set(
      progress.filter(p => p.level >= 1).map(p => p.surahNumber)
    ).size;

    // Count due reviews
    const now = new Date();
    const dueForReview = progress.filter(p => p.level >= 1 && new Date(p.nextReview) <= now).length;

    return {
      totalAyahs,
      mastered,
      learning,
      totalLearning,
      percentMastered,
      percentLearning,
      streak,
      surahsInProgress,
      dueForReview,
    };
  }, [progress]);
    // Streak: consecutive active days (reviews OR new ayahs learned), based on daily-stats.
    // Single source of truth shared with the Stats tab so both numbers always match.
    const streak = computeCurrentStreak();

    // Count surahs with any progress
    const surahsInProgress = new Set(
      progress.filter(p => p.level >= 1).map(p => p.surahNumber)
    ).size;

    // Count due reviews
    const now = new Date();
    const dueForReview = progress.filter(p => p.level >= 1 && new Date(p.nextReview) <= now).length;

    return {
      totalAyahs,
      memorized,
      learning,
      totalLearning,
      percentComplete,
      percentLearning,
      streak,
      surahsInProgress,
      dueForReview,
    };
  }, [progress]);

  const topSurahs = useMemo(() => {
    const surahProgress: Record<number, { memorized: number; learning: number; total: number }> = {};
    
    surahList.forEach(surah => {
      surahProgress[surah.number] = { memorized: 0, learning: 0, total: surah.numberOfAyahs };
    });

    progress.forEach(p => {
      if (surahProgress[p.surahNumber]) {
      if (p.level >= 5) {
          surahProgress[p.surahNumber].memorized++;
        } else if (p.level >= 1) {
          surahProgress[p.surahNumber].learning++;
        }
      }
    });

    return Object.entries(surahProgress)
      .map(([num, data]) => ({
        surah: surahMap.get(Number(num))!,
        ...data,
        percent: Math.round(((data.memorized + data.learning) / data.total) * 100),
      }))
      .filter(s => s.memorized > 0 || s.learning > 0)
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 8);
  }, [progress]);

  // Compute Hafiz badges: surahs where ALL ayahs are at level 10 AND have passed hafiz test
  const hafizSurahs = useMemo(() => {
    const surahMastery: Record<number, { mastered: number; total: number }> = {};
    
    surahList.forEach(surah => {
      surahMastery[surah.number] = { mastered: 0, total: surah.numberOfAyahs };
    });

    progress.forEach(p => {
      if (surahMastery[p.surahNumber] && p.level >= 10) {
        surahMastery[p.surahNumber].mastered++;
      }
    });

    // Check which surahs have passed the hafiz test
    const passedTests: number[] = JSON.parse(localStorage.getItem('hafiz-passed-tests') || '[]');

    return surahList.map(surah => {
      const allLevel10 = surahMastery[surah.number]?.mastered === surahMastery[surah.number]?.total;
      return {
        surah,
        mastered: surahMastery[surah.number]?.mastered || 0,
        total: surahMastery[surah.number]?.total || surah.numberOfAyahs,
        isComplete: allLevel10 && passedTests.includes(surah.number),
        isReadyForTest: allLevel10 && !passedTests.includes(surah.number),
        progress: (surahMastery[surah.number]?.mastered || 0) / (surahMastery[surah.number]?.total || 1),
      };
    });
  }, [progress]);

  const completedHafizCount = hafizSurahs.filter(h => h.isComplete).length;

  // Group achievements by type
  const achievementsByType = useMemo(() => {
    return {
      xp: achievements.filter(a => a.type === 'xp'),
      streak: achievements.filter(a => a.type === 'streak'),
      surah: achievements.filter(a => a.type === 'surah'),
      ayah: achievements.filter(a => a.type === 'ayah'),
      daily: achievements.filter(a => a.type === 'daily'),
      level: achievements.filter(a => a.type === 'level'),
    };
  }, []);

  const unlockedCount = userAchievements.length;
  const totalCount = achievements.length;

  // Next achievement to unlock
  const nextAchievement = useMemo(() => {
    return achievements.find(a => !isUnlocked(a.id) && getAchievementProgress(a) > 0);
  }, [isUnlocked, getAchievementProgress]);

  // Chart data for Stats tab
  const reviewStats = useMemo(() => {
    const saved = localStorage.getItem('ayah-review-stats');
    const base = saved
      ? JSON.parse(saved)
      : { totalReviews: 0, correctReviews: 0, currentStreak: 0, bestStreak: 0, lastReviewDate: null };
    // Always derive streak from daily activity so the Overview and Stats tabs agree
    // and skipped days correctly break the streak.
    const currentStreak = computeCurrentStreak();
    const bestStreak = Math.max(base.bestStreak || 0, computeBestStreak(), currentStreak);
    return { ...base, currentStreak, bestStreak };
  }, [progress]);

  const retentionRate = reviewStats.totalReviews > 0
    ? Math.round((reviewStats.correctReviews / reviewStats.totalReviews) * 100)
    : 0;

  const dailyChartData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const days: { day: string; reviews: number; correct: number; retention: number }[] = [];
    
    for (let i = 13; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const dayStats = dailyStats.find(s => s.date === dateStr);
      const reviews = dayStats?.reviews || 0;
      const correct = dayStats?.correct || 0;
      const retention = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
      
      days.push({
        day: date.toLocaleDateString('en', { weekday: 'short' }),
        reviews,
        correct,
        retention,
      });
    }
    return days;
  }, []);

  const weeklyChartData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const weeks: { week: string; reviews: number; ayahsLearned: number; retention: number }[] = [];
    
    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      const weekStats = dailyStats.filter(s => {
        const date = new Date(s.date);
        return date >= weekStart && date <= weekEnd;
      });
      
      const reviews = weekStats.reduce((sum, s) => sum + s.reviews, 0);
      const correct = weekStats.reduce((sum, s) => sum + s.correct, 0);
      const ayahsLearned = weekStats.reduce((sum, s) => sum + s.ayahsLearned, 0);
      const retention = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
      
      weeks.push({ week: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`, reviews, ayahsLearned, retention });
    }
    return weeks;
  }, []);

  const tooltipStyle = {
    backgroundColor: 'hsl(var(--card))',
    border: '1px solid hsl(var(--border))',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <>
      {/* Fixed background image layer */}
      <div 
        className="fixed inset-0 bg-center -z-10"
        style={{ 
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      <div 
        className="fixed inset-0 -z-10"
        style={{ 
          backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`
        }}
      />
      
      <div className="min-h-screen pb-20">
      <Header title="Progress" subtitle="Track your journey" />

      <main className="max-w-lg mx-auto px-4 py-4">
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="achievements">Badges</TabsTrigger>
            <TabsTrigger value="leaderboard">Ranks</TabsTrigger>
            <TabsTrigger value="stats">Stats</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {/* Daily Challenge */}
            <DailyChallengeCard
              challenge={dailyChallenge.challenge}
              progress={dailyChallenge.progress}
              completed={dailyChallenge.completed}
              onClick={() => navigate('/learn')}
            />

            {/* Quick Stats - 4 cards */}
            <div className="grid grid-cols-4 gap-2">
              <div className="bg-card rounded-xl p-3 border border-border text-center">
                <div className="w-8 h-8 bg-gold/20 rounded-full flex items-center justify-center mx-auto mb-1">
                  <Trophy className="w-4 h-4 text-gold" />
                </div>
                <p className="text-xl font-bold text-foreground">{localStats.memorized}</p>
                <p className="text-[10px] text-muted-foreground">Mastered</p>
              </div>
              <div className="bg-card rounded-xl p-3 border border-border text-center">
                <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-1">
                  <BookOpen className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-bold text-foreground">{localStats.learning}</p>
                <p className="text-[10px] text-muted-foreground">Learning</p>
              </div>
              <div className="bg-card rounded-xl p-3 border border-border text-center">
                <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-1">
                  <Zap className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-bold text-foreground">{stats.totalXp}</p>
                <p className="text-[10px] text-muted-foreground">XP</p>
              </div>
              <div className="bg-card rounded-xl p-3 border border-border text-center">
                <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center mx-auto mb-1">
                  <Flame className="w-4 h-4 text-orange-500" />
                </div>
                <p className="text-xl font-bold text-foreground">{localStats.streak}</p>
                <p className="text-[10px] text-muted-foreground">Streak</p>
              </div>
            </div>

            {/* Today's Session */}
            <TodaySessionCard />

            {/* Weekly Activity Heatmap */}
            <WeeklyActivityHeatmap />

            {/* Review Alert */}
            {localStats.dueForReview > 0 && (
              <div 
                className="bg-card rounded-2xl p-4 border border-orange-500/30 cursor-pointer hover:border-orange-500/50 transition-colors"
                onClick={() => navigate('/learn')}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
                    <Clock className="w-5 h-5 text-orange-500" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">{localStats.dueForReview} ayahs due for review</p>
                    <p className="text-sm text-muted-foreground">Tap to practice</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </div>
            )}

            {/* Overall Progress */}
            <div className="bg-islamic rounded-2xl p-6 text-primary-foreground">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-semibold">Quran Progress</h2>
                <span className="text-3xl font-bold">{localStats.percentLearning}%</span>
              </div>
              
              {/* Stacked progress bar */}
              <div className="h-3 bg-primary-foreground/20 rounded-full overflow-hidden mb-2">
                <div className="h-full flex">
                  <div 
                    className="bg-gold h-full transition-all duration-500"
                    style={{ width: `${localStats.percentComplete}%` }}
                  />
                  <div 
                    className="bg-primary-foreground/50 h-full transition-all duration-500"
                    style={{ width: `${localStats.percentLearning - localStats.percentComplete}%` }}
                  />
                </div>
              </div>
              
              <div className="flex items-center justify-between text-sm text-primary-foreground/80">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-gold rounded-full inline-block" /> {localStats.memorized} mastered
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-primary-foreground/50 rounded-full inline-block" /> {localStats.learning} learning
                  </span>
                </div>
              </div>
              <p className="text-xs text-primary-foreground/60 mt-2">
                {localStats.surahsInProgress} surahs in progress • {localStats.totalAyahs - localStats.totalLearning} remaining
              </p>
            </div>

            {/* Next Achievement */}
            {nextAchievement && (
              <div className="bg-card rounded-2xl p-4 border border-border">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{nextAchievement.icon}</span>
                  <div className="flex-1">
                    <p className="font-medium text-sm text-foreground">Next: {nextAchievement.name}</p>
                    <p className="text-xs text-muted-foreground">{nextAchievement.description}</p>
                    <Progress 
                      value={getAchievementProgress(nextAchievement) * 100} 
                      className="h-1.5 mt-2" 
                    />
                  </div>
                  <span className="text-sm font-medium text-primary">
                    {Math.round(getAchievementProgress(nextAchievement) * 100)}%
                  </span>
                </div>
              </div>
            )}

            {/* Recent Achievements */}
            <div className="bg-card rounded-2xl p-5 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Award className="w-5 h-5 text-gold" />
                  Achievements
                </h3>
                <span className="text-sm text-muted-foreground">{unlockedCount}/{totalCount}</span>
              </div>
              
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {achievements.slice(0, 6).map((achievement) => (
                  <AchievementBadge
                    key={achievement.id}
                    achievement={achievement}
                    unlocked={isUnlocked(achievement.id)}
                    progress={getAchievementProgress(achievement)}
                    size="sm"
                    showProgress={false}
                  />
                ))}
              </div>
            </div>

            {/* Top Surahs */}
            <div className="bg-card rounded-2xl p-5 border border-border">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                Surahs In Progress
              </h3>
              
              {topSurahs.length > 0 ? (
                <div className="space-y-3">
                  {topSurahs.map((item, index) => (
                    <div key={item.surah.number} className="flex items-center gap-3">
                      <span className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0",
                        index === 0 ? "bg-gold text-secondary-foreground" : "bg-muted text-muted-foreground"
                      )}>
                        {index + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm truncate">{item.surah.englishName}</span>
                          <span className="text-xs text-muted-foreground shrink-0 ml-2">
                            {item.memorized + item.learning}/{item.total}
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full flex">
                            <div 
                              className="bg-gold h-full"
                              style={{ width: `${(item.memorized / item.total) * 100}%` }}
                            />
                            <div 
                              className="bg-primary/50 h-full"
                              style={{ width: `${(item.learning / item.total) * 100}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>Start memorizing to see your progress here!</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Achievements Tab */}
          <TabsContent value="achievements" className="space-y-6">
            {/* Achievement Progress */}
            <div className="bg-gold-gradient rounded-2xl p-6 text-secondary-foreground">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-secondary-foreground/80 text-sm">Achievements Unlocked</p>
                  <p className="text-3xl font-bold">{unlockedCount} / {totalCount}</p>
                </div>
                <Award className="w-12 h-12 text-secondary-foreground/80" />
              </div>
              <Progress 
                value={(unlockedCount / totalCount) * 100} 
                className="h-2 mt-4 bg-secondary-foreground/20" 
              />
            </div>

            {/* Achievement Categories */}
            {Object.entries(achievementsByType).map(([type, typeAchievements]) => (
              <div key={type} className="bg-card rounded-2xl p-5 border border-border">
                <h3 className="font-semibold mb-4 capitalize">{type} Achievements</h3>
                <div className="grid grid-cols-4 gap-4">
                  {typeAchievements.map((achievement) => (
                    <AchievementBadge
                      key={achievement.id}
                      achievement={achievement}
                      unlocked={isUnlocked(achievement.id)}
                      progress={getAchievementProgress(achievement)}
                      size="sm"
                    />
                  ))}
                </div>
              </div>
            ))}

            {/* Hafiz Badges */}
            <div className="bg-card rounded-2xl p-5 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <span className="text-lg">🎓</span>
                  Hafiz Badges
                </h3>
                <span className="text-sm text-muted-foreground">{completedHafizCount}/114 mastered</span>
              </div>
              
              <div className="grid grid-cols-5 gap-3">
                {hafizSurahs.map(({ surah, isComplete, isReadyForTest, progress: prog, mastered, total }) => (
                  <div key={surah.number} className="flex flex-col items-center gap-1">
                    <div 
                      className={cn(
                        "relative w-12 h-12 rounded-full flex items-center justify-center text-xs font-bold transition-all",
                        isComplete
                          ? "bg-gradient-to-br from-yellow-400 to-yellow-600 text-secondary-foreground shadow-lg"
                          : isReadyForTest
                            ? "bg-primary/20 text-primary ring-2 ring-primary/50 cursor-pointer"
                            : "bg-muted/50 text-muted-foreground"
                      )}
                      onClick={isReadyForTest ? () => setHafizTestSurah(surah.number) : undefined}
                    >
                      {isComplete ? (
                        <span className="text-base">🏅</span>
                      ) : isReadyForTest ? (
                        <span className="text-[9px]">TEST</span>
                      ) : (
                        <span>{surah.number}</span>
                      )}
                      {/* Progress ring */}
                      {!isComplete && !isReadyForTest && prog > 0 && (
                        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted" />
                          <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray={`${prog * 283} 283`} className="text-primary" />
                        </svg>
                      )}
                    </div>
                    <p className={cn(
                      "text-[10px] text-center leading-tight truncate w-full",
                      isComplete ? "font-medium text-foreground" : isReadyForTest ? "font-medium text-primary" : "text-muted-foreground"
                    )}>
                      {surah.englishName}
                    </p>
                    {isReadyForTest && (
                      <p className="text-[9px] text-primary font-medium">Take Test</p>
                    )}
                    {prog > 0 && !isComplete && !isReadyForTest && (
                      <p className="text-[9px] text-muted-foreground">{mastered}/{total}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Leaderboard Tab - Friends Only */}
          <TabsContent value="leaderboard" className="space-y-4">
            <FriendsRankings />
          </TabsContent>

          {/* Stats Tab - Now has inline charts and insights */}
          <TabsContent value="stats" className="space-y-4">
            {/* Hero Stats */}
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4 bg-gradient-to-br from-orange-500/10 to-orange-500/5 border-orange-500/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
                    <Flame className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-3xl font-bold text-orange-500">{reviewStats.currentStreak}</p>
                    <p className="text-xs text-muted-foreground">Day Streak</p>
                  </div>
                </div>
              </Card>

              <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center">
                    <Brain className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-3xl font-bold text-primary">{retentionRate}%</p>
                    <p className="text-xs text-muted-foreground">Retention</p>
                  </div>
                </div>
                <Progress value={retentionRate} className="h-1.5 mt-2" />
              </Card>
            </div>

            {/* Memorization Insights */}
            <MemorizationInsights progress={progress} />

            {/* Review Schedule */}
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-sm">Review Schedule</h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(() => {
                  const now = new Date();
                  const memorized = progress.filter(p => p.level >= 1);
                  const dueNow = memorized.filter(p => new Date(p.nextReview) <= now).length;
                  const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);
                  const dueToday = memorized.filter(p => { const nr = new Date(p.nextReview); return nr > now && nr <= endOfDay; }).length;
                  const startTomorrow = new Date(now); startTomorrow.setDate(startTomorrow.getDate() + 1); startTomorrow.setHours(0,0,0,0);
                  const endTomorrow = new Date(startTomorrow); endTomorrow.setHours(23,59,59,999);
                  const dueTomorrow = memorized.filter(p => { const nr = new Date(p.nextReview); return nr >= startTomorrow && nr <= endTomorrow; }).length;
                  const endWeek = new Date(now); endWeek.setDate(endWeek.getDate() + 7);
                  const dueThisWeek = memorized.filter(p => { const nr = new Date(p.nextReview); return nr > now && nr <= endWeek; }).length;

                  return [
                    { label: 'Due Now', value: dueNow, color: 'text-destructive', bg: 'bg-destructive/10' },
                    { label: 'Later Today', value: dueToday, color: 'text-orange-500', bg: 'bg-orange-500/10' },
                    { label: 'Tomorrow', value: dueTomorrow, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
                    { label: 'This Week', value: dueThisWeek, color: 'text-muted-foreground', bg: 'bg-muted' },
                  ].map(item => (
                    <div key={item.label} className={cn('p-3 rounded-xl text-center', item.bg)}>
                      <p className={cn('text-xl font-bold', item.color)}>{item.value}</p>
                      <p className="text-[10px] text-muted-foreground">{item.label}</p>
                    </div>
                  ));
                })()}
              </div>
            </Card>

            {/* Inline Charts */}
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-sm">Learning Trends</h3>
              </div>

              <Tabs defaultValue="daily" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="daily" className="text-xs">Daily (14d)</TabsTrigger>
                  <TabsTrigger value="weekly" className="text-xs">Weekly (8w)</TabsTrigger>
                </TabsList>

                <TabsContent value="daily" className="space-y-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Reviews</p>
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailyChartData}>
                          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                          <XAxis dataKey="day" tick={{ fontSize: 9 }} />
                          <YAxis tick={{ fontSize: 9 }} width={25} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="reviews" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Retention %</p>
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={dailyChartData}>
                          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                          <XAxis dataKey="day" tick={{ fontSize: 9 }} />
                          <YAxis tick={{ fontSize: 9 }} width={25} domain={[0, 100]} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Line type="monotone" dataKey="retention" stroke="hsl(142, 76%, 36%)" strokeWidth={2} dot={{ fill: 'hsl(142, 76%, 36%)', strokeWidth: 0, r: 2 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="weekly" className="space-y-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Reviews</p>
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={weeklyChartData}>
                          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                          <XAxis dataKey="week" tick={{ fontSize: 9 }} />
                          <YAxis tick={{ fontSize: 9 }} width={25} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Area type="monotone" dataKey="reviews" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Ayahs Learned</p>
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={weeklyChartData}>
                          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                          <XAxis dataKey="week" tick={{ fontSize: 9 }} />
                          <YAxis tick={{ fontSize: 9 }} width={25} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="ayahsLearned" fill="hsl(45, 93%, 47%)" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </Card>

            {/* Review History Summary */}
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-sm">Lifetime Stats</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted/30 rounded-xl text-center">
                  <p className="text-xl font-bold text-foreground">{reviewStats.totalReviews}</p>
                  <p className="text-[10px] text-muted-foreground">Total Reviews</p>
                </div>
                <div className="p-3 bg-muted/30 rounded-xl text-center">
                  <p className="text-xl font-bold text-primary">{reviewStats.correctReviews}</p>
                  <p className="text-[10px] text-muted-foreground">Correct</p>
                </div>
                <div className="p-3 bg-muted/30 rounded-xl text-center">
                  <p className="text-xl font-bold text-gold">{stats.totalXp.toLocaleString()}</p>
                  <p className="text-[10px] text-muted-foreground">Total XP</p>
                </div>
                <div className="p-3 bg-muted/30 rounded-xl text-center">
                  <p className="text-xl font-bold text-orange-500">{reviewStats.bestStreak}</p>
                  <p className="text-[10px] text-muted-foreground">Best Streak</p>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Achievement Unlocked Modal */}
      {showingAchievement && (
        <AchievementUnlocked
          achievement={showingAchievement}
          onClose={handleAchievementClose}
        />
      )}

      {/* Hafiz Test Modal */}
      {hafizTestSurah !== null && (
        <HafizTestCourse
          surahNumber={hafizTestSurah}
          onClose={() => setHafizTestSurah(null)}
          onPass={() => setHafizTestSurah(null)}
          onFail={() => setHafizTestSurah(null)}
        />
      )}

      <BottomNav />
      </div>
    </>
  );
};

export default ProgressPage;
