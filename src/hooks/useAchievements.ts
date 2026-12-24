import { useState, useEffect, useCallback, useRef } from 'react';
import { Achievement, UserAchievement, achievements, UserStats } from '@/data/achievements';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';

const ACHIEVEMENTS_KEY = 'user-achievements';
const STATS_KEY = 'user-stats';

const syncToCloud = (field: 'achievements' | 'user_stats', value: unknown) => {
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, field, value);
    }
  });
};

const getDailyStatsFromStorage = () => {
  const today = new Date().toISOString().split('T')[0];
  const dailyStats = JSON.parse(localStorage.getItem('ayah-daily-stats') || '[]');
  const todayStats = dailyStats.find((s: { date: string }) => s.date === today);
  return {
    todayReviews: todayStats?.reviews || 0,
    todayXp: 0,
  };
};

const getProgressStats = () => {
  const progress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
  const memorizedCount = progress.filter((p: { level: number }) => p.level >= 5).length;
  const learningCount = progress.filter((p: { level: number }) => p.level >= 1).length;
  
  const surahsWithProgress = new Set(
    progress.filter((p: { level: number }) => p.level >= 1).map((p: { surahNumber: number }) => p.surahNumber)
  );
  const surahProgress: Record<number, { memorized: number; total: number }> = {};
  progress.forEach((p: { surahNumber: number; level: number }) => {
    if (!surahProgress[p.surahNumber]) {
      surahProgress[p.surahNumber] = { memorized: 0, total: 0 };
    }
    surahProgress[p.surahNumber]!.total++;
    if (p.level >= 5) surahProgress[p.surahNumber]!.memorized++;
  });
  
  return {
    memorizedCount,
    learningCount,
    surahsInProgress: surahsWithProgress.size,
    surahsCompleted: Object.values(surahProgress).filter(s => s.total > 0 && s.memorized === s.total).length,
  };
};

// Read achievements directly from localStorage (not stale state)
const getStoredAchievements = (): UserAchievement[] => {
  try {
    const saved = localStorage.getItem(ACHIEVEMENTS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

// Check and unlock achievements using localStorage as source of truth
const checkAndUnlockAchievements = (currentStats: UserStats): Achievement[] => {
  const existing = getStoredAchievements();
  const existingIds = new Set(existing.map(a => a.achievementId));
  const unlocked: Achievement[] = [];

  achievements.forEach(achievement => {
    if (existingIds.has(achievement.id)) return;

    let progress = 0;
    switch (achievement.type) {
      case 'xp': progress = currentStats.totalXp; break;
      case 'streak': progress = currentStats.longestStreak; break;
      case 'surah': progress = currentStats.totalSurahsInProgress; break;
      case 'ayah': progress = currentStats.totalAyahsLearning; break;
      case 'daily': progress = currentStats.dailyChallengesCompleted; break;
      case 'level': progress = currentStats.level; break;
      case 'daystreak': progress = currentStats.currentStreak; break;
    }

    if (progress >= achievement.requirement) {
      unlocked.push(achievement);
    }
  });

  if (unlocked.length > 0) {
    const now = new Date();
    const newEntries = unlocked.map(a => ({
      achievementId: a.id,
      unlockedAt: now,
      progress: a.requirement,
    }));
    const updated = [...existing, ...newEntries];
    try {
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(updated));
    } catch {}
    syncToCloud('achievements', updated);
  }

  return unlocked;
};

export const useAchievements = () => {
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>(getStoredAchievements);
  const [stats, setStats] = useState<UserStats>(() => {
    const xp = parseInt(localStorage.getItem('quran-xp') || '0');
    const progressStats = getProgressStats();
    const dailyActivity = getDailyStatsFromStorage();
    const savedStats = localStorage.getItem(STATS_KEY);
    
    if (savedStats) {
      try {
        const parsed = JSON.parse(savedStats);
        return {
          ...parsed,
          totalXp: xp,
          level: Math.floor(xp / 100) + 1,
          totalAyahsMemorized: progressStats.memorizedCount,
          totalAyahsLearning: progressStats.learningCount,
          totalSurahsInProgress: progressStats.surahsInProgress,
          totalSurahsCompleted: progressStats.surahsCompleted,
          todayReviews: dailyActivity.todayReviews,
        };
      } catch {}
    }
    
    return {
      totalXp: xp,
      level: Math.floor(xp / 100) + 1,
      currentStreak: 0,
      longestStreak: 0,
      totalAyahsMemorized: progressStats.memorizedCount,
      totalAyahsLearning: progressStats.learningCount,
      totalSurahsCompleted: progressStats.surahsCompleted,
      totalSurahsInProgress: progressStats.surahsInProgress,
      totalPracticeSessions: 0,
      dailyChallengesCompleted: 0,
      lastActiveDate: new Date().toISOString().split('T')[0],
      joinedDate: new Date().toISOString().split('T')[0],
      todayReviews: dailyActivity.todayReviews,
      todayXp: 0,
    };
  });
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);
  const hasRunInitialCheck = useRef(false);

  // On mount: save stats and check achievements
  useEffect(() => {
    if (hasRunInitialCheck.current) return;
    hasRunInitialCheck.current = true;

    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {}
    syncToCloud('user_stats', stats);

    const unlocked = checkAndUnlockAchievements(stats);
    if (unlocked.length > 0) {
      setUserAchievements(getStoredAchievements());
      setNewAchievements(unlocked);
    }
  }, [stats]);

  // Update stats and check achievements
  const updateStats = useCallback((updates: Partial<UserStats>) => {
    setStats(prev => {
      const newStats = { ...prev, ...updates };
      
      const xp = parseInt(localStorage.getItem('quran-xp') || '0');
      newStats.totalXp = xp;
      newStats.level = Math.floor(xp / 100) + 1;
      
      const progressStats = getProgressStats();
      newStats.totalAyahsMemorized = progressStats.memorizedCount;
      newStats.totalAyahsLearning = progressStats.learningCount;
      newStats.totalSurahsInProgress = progressStats.surahsInProgress;
      newStats.totalSurahsCompleted = progressStats.surahsCompleted;
      
      if (updates.currentStreak && updates.currentStreak > newStats.longestStreak) {
        newStats.longestStreak = updates.currentStreak;
      }
      
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(newStats));
      } catch {}
      syncToCloud('user_stats', newStats);

      // Check achievements using localStorage directly (no stale closure)
      const unlocked = checkAndUnlockAchievements(newStats);
      if (unlocked.length > 0) {
        setUserAchievements(getStoredAchievements());
        setNewAchievements(unlocked);
      }

      return newStats;
    });
  }, []);

  const clearNewAchievements = useCallback(() => {
    setNewAchievements([]);
  }, []);

  const getAchievementProgress = useCallback((achievement: Achievement): number => {
    switch (achievement.type) {
      case 'xp':
        return Math.min(stats.totalXp / achievement.requirement, 1);
      case 'streak':
        return Math.min(stats.longestStreak / achievement.requirement, 1);
      case 'surah':
        return Math.min(stats.totalSurahsInProgress / achievement.requirement, 1);
      case 'ayah':
        return Math.min(stats.totalAyahsLearning / achievement.requirement, 1);
      case 'daily':
        return Math.min(stats.dailyChallengesCompleted / achievement.requirement, 1);
      case 'level':
        return Math.min(stats.level / achievement.requirement, 1);
      case 'daystreak':
        return Math.min(stats.currentStreak / achievement.requirement, 1);
    }
  }, [stats]);

  const isUnlocked = useCallback((achievementId: string): boolean => {
    return userAchievements.some(ua => ua.achievementId === achievementId);
  }, [userAchievements]);

  return {
    achievements,
    userAchievements,
    stats,
    newAchievements,
    updateStats,
    clearNewAchievements,
    getAchievementProgress,
    isUnlocked,
  };
};
