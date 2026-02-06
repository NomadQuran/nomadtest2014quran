import React, { useMemo, useState, useEffect } from 'react';
import { BarChart3, Trophy, Flame, Target, Award, Zap, ChevronRight, TrendingUp } from 'lucide-react';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { achievements } from '@/data/achievements';
import { getDailyChallengeProgress } from '@/data/dailyChallenges';
import { useAchievements } from '@/hooks/useAchievements';
import AchievementBadge from '@/components/achievements/AchievementBadge';
import AchievementUnlocked from '@/components/achievements/AchievementUnlocked';
import DailyChallengeCard from '@/components/challenges/DailyChallengeCard';
import AyahReviewStatsDashboard from '@/components/learn/AyahReviewStats';
import LeaderboardCard from '@/components/leaderboard/LeaderboardCard';
import LeaderboardList from '@/components/leaderboard/LeaderboardList';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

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
  const [showMemorizationStats, setShowMemorizationStats] = useState(false);

  // Show new achievements one by one
  useEffect(() => {
    if (newAchievements.length > 0 && !showingAchievement) {
      setShowingAchievement(newAchievements[0]);
    }
  }, [newAchievements, showingAchievement]);

  const handleAchievementClose = () => {
    setShowingAchievement(null);
    if (newAchievements.length <= 1) {
      clearNewAchievements();
    }
  };

  // Refresh daily challenge
  useEffect(() => {
    const interval = setInterval(() => {
      setDailyChallenge(getDailyChallengeProgress());
    }, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  const localStats = useMemo(() => {
    const totalAyahs = 6236;
    const memorized = progress.filter(p => p.level >= 3).length;
    const learning = progress.filter(p => p.level > 0 && p.level < 3).length;
    const percentComplete = Math.round((memorized / totalAyahs) * 100);

    // Calculate streak (days with at least one review)
    const today = new Date();
    let streak = 0;
    const daysSorted = [...new Set(
      progress.map(p => new Date(p.lastReviewed).toDateString())
    )].sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    for (let i = 0; i < daysSorted.length; i++) {
      const expectedDate = new Date(today);
      expectedDate.setDate(today.getDate() - i);
      if (daysSorted[i] === expectedDate.toDateString()) {
        streak++;
      } else {
        break;
      }
    }

    return {
      totalAyahs,
      memorized,
      learning,
      percentComplete,
      streak,
    };
  }, [progress]);

  const topSurahs = useMemo(() => {
    const surahProgress: Record<number, { memorized: number; total: number }> = {};
    
    surahList.forEach(surah => {
      surahProgress[surah.number] = { memorized: 0, total: surah.numberOfAyahs };
    });

    progress.forEach(p => {
      if (p.level >= 3 && surahProgress[p.surahNumber]) {
        surahProgress[p.surahNumber].memorized++;
      }
    });

    return Object.entries(surahProgress)
      .map(([num, data]) => ({
        surah: surahList.find(s => s.number === Number(num))!,
        ...data,
        percent: Math.round((data.memorized / data.total) * 100),
      }))
      .filter(s => s.memorized > 0)
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 5);
  }, [progress]);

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

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-card rounded-xl p-4 border border-border text-center">
                <div className="w-10 h-10 bg-gold/20 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Trophy className="w-5 h-5 text-gold" />
                </div>
                <p className="text-2xl font-bold text-foreground">{localStats.memorized}</p>
                <p className="text-xs text-muted-foreground">Memorized</p>
              </div>
              <div className="bg-card rounded-xl p-4 border border-border text-center">
                <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Zap className="w-5 h-5 text-primary" />
                </div>
                <p className="text-2xl font-bold text-foreground">{stats.totalXp}</p>
                <p className="text-xs text-muted-foreground">Total XP</p>
              </div>
              <div className="bg-card rounded-xl p-4 border border-border text-center">
                <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Flame className="w-5 h-5 text-orange-500" />
                </div>
                <p className="text-2xl font-bold text-foreground">{localStats.streak}</p>
                <p className="text-xs text-muted-foreground">Day Streak</p>
              </div>
            </div>

            {/* Overall Progress */}
            <div className="bg-islamic rounded-2xl p-6 text-primary-foreground">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Quran Progress</h2>
                <span className="text-3xl font-bold">{localStats.percentComplete}%</span>
              </div>
              <Progress value={localStats.percentComplete} className="h-3 bg-primary-foreground/20" />
              <p className="text-sm text-primary-foreground/80 mt-2">
                {localStats.memorized} of {localStats.totalAyahs} ayahs memorized
              </p>
            </div>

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
                Top Surahs
              </h3>
              
              {topSurahs.length > 0 ? (
                <div className="space-y-4">
                  {topSurahs.map((item, index) => (
                    <div key={item.surah.number} className="flex items-center gap-3">
                      <span className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                        index === 0 ? "bg-gold text-secondary-foreground" : "bg-muted text-muted-foreground"
                      )}>
                        {index + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm truncate">{item.surah.englishName}</span>
                          <span className="text-xs text-muted-foreground">{item.percent}%</span>
                        </div>
                        <Progress value={item.percent} className="h-2" />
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
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard" className="space-y-4">
            <div className="bg-card rounded-2xl p-5 border border-border">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-gold" />
                Global Leaderboard
              </h3>
              <LeaderboardList />
            </div>
          </TabsContent>

          {/* Stats Tab */}
          <TabsContent value="stats" className="space-y-4">
            <LeaderboardCard stats={stats} rank={1} />
            
            {/* Memorization Stats Button */}
            <button
              onClick={() => setShowMemorizationStats(true)}
              className="w-full bg-card rounded-2xl p-5 border border-border text-left hover:border-primary/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-foreground">Memorization Stats</p>
                  <p className="text-sm text-muted-foreground">Charts, streaks & review data</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </div>
            </button>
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

      {/* Memorization Stats Overlay */}
      {showMemorizationStats && (
        <AyahReviewStatsDashboard onClose={() => setShowMemorizationStats(false)} />
      )}

      <BottomNav />
      </div>
    </>
  );
};

export default ProgressPage;
