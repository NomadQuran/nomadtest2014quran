import { useState, useEffect, useCallback } from 'react';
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
    todayXp: 0, // Will be calculated from XP gains
  };
};

const getProgressStats = () => {
  const progress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
  const memorizedCount = progress.filter((p: { level: number }) => p.level >= 3).length;
  const learningCount = progress.filter((p: { level: number }) => p.level >= 1).length;
  
  // Count unique surahs with any progress
  const surahsWithProgress = new Set(
    progress.filter((p: { level: number }) => p.level >= 1).map((p: { surahNumber: number }) => p.surahNumber)
  );
  // Count surahs fully completed (all ayahs at level >= 3) - simplified check
  const surahProgress: Record<number, { memorized: number; total: number }> = {};
  progress.forEach((p: { surahNumber: number; level: number }) => {
    if (!surahProgress[p.surahNumber]) {
      surahProgress[p.surahNumber] = { memorized: 0, total: 0 };
    }
    surahProgress[p.surahNumber].total++;
    if (p.level >= 3) surahProgress[p.surahNumber].memorized++;
  });
  
  return {
    memorizedCount,
    learningCount,
    surahsInProgress: surahsWithProgress.size,
    surahsCompleted: Object.values(surahProgress).filter(s => s.total > 0 && s.memorized === s.total).length,
  };
};

export const useAchievements = () => {
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([]);
  const [stats, setStats] = useState<UserStats>({
    totalXp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    totalAyahsMemorized: 0,
    totalAyahsLearning: 0,
    totalSurahsCompleted: 0,
    totalSurahsInProgress: 0,
    totalPracticeSessions: 0,
    dailyChallengesCompleted: 0,
    lastActiveDate: new Date().toISOString().split('T')[0],
    joinedDate: new Date().toISOString().split('T')[0],
    todayReviews: 0,
    todayXp: 0,
  });
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);

  // Load from localStorage and sync with source of truth
  useEffect(() => {
    const savedAchievements = localStorage.getItem(ACHIEVEMENTS_KEY);
    const savedStats = localStorage.getItem(STATS_KEY);
    
    if (savedAchievements) {
      setUserAchievements(JSON.parse(savedAchievements));
    }
    
    const xp = parseInt(localStorage.getItem('quran-xp') || '0');
    const progressStats = getProgressStats();
    const dailyActivity = getDailyStatsFromStorage();
    
    if (savedStats) {
      const parsed = JSON.parse(savedStats);
      const syncedStats: UserStats = {
        ...parsed,
        totalXp: xp,
        level: Math.floor(xp / 100) + 1,
        totalAyahsMemorized: progressStats.memorizedCount,
        totalAyahsLearning: progressStats.learningCount,
        totalSurahsInProgress: progressStats.surahsInProgress,
        totalSurahsCompleted: progressStats.surahsCompleted,
        todayReviews: dailyActivity.todayReviews,
      };
      setStats(syncedStats);
      localStorage.setItem(STATS_KEY, JSON.stringify(syncedStats));
      syncToCloud('user_stats', syncedStats);
    } else {
      const initialStats: UserStats = {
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
      setStats(initialStats);
      localStorage.setItem(STATS_KEY, JSON.stringify(initialStats));
      syncToCloud('user_stats', initialStats);
    }
  }, []);

  // Check for new achievements
  const checkAchievements = useCallback((currentStats: UserStats) => {
    const unlocked: Achievement[] = [];
    
    achievements.forEach(achievement => {
      if (userAchievements.find(ua => ua.achievementId === achievement.id)) return;
      
      let progress = 0;
      switch (achievement.type) {
        case 'xp':
          progress = currentStats.totalXp;
          break;
        case 'streak':
          progress = currentStats.longestStreak;
          break;
        case 'surah':
          // Use surahs in progress (any ayah learned) for easier attainment
          progress = currentStats.totalSurahsInProgress;
          break;
        case 'ayah':
          // Use learning count (level >= 1) not just mastered (level >= 3)
          progress = currentStats.totalAyahsLearning;
          break;
        case 'daily':
          progress = currentStats.dailyChallengesCompleted;
          break;
        case 'level':
          progress = currentStats.level;
          break;
      }
      
      if (progress >= achievement.requirement) {
        unlocked.push(achievement);
      }
    });
    
    if (unlocked.length > 0) {
      const now = new Date();
      const newUserAchievements = unlocked.map(a => ({
        achievementId: a.id,
        unlockedAt: now,
        progress: a.requirement,
      }));
      
      const updatedAchievements = [...userAchievements, ...newUserAchievements];
      setUserAchievements(updatedAchievements);
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(updatedAchievements));
      syncToCloud('achievements', updatedAchievements);
      setNewAchievements(unlocked);
    }
  }, [userAchievements]);

  // Update stats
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
      
      localStorage.setItem(STATS_KEY, JSON.stringify(newStats));
      syncToCloud('user_stats', newStats);
      checkAchievements(newStats);
      return newStats;
    });
  }, [checkAchievements]);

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
