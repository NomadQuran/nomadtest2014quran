import { useState, useEffect, useCallback } from 'react';
import { Achievement, UserAchievement, achievements, UserStats } from '@/data/achievements';

const ACHIEVEMENTS_KEY = 'user-achievements';
const STATS_KEY = 'user-stats';

export const useAchievements = () => {
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([]);
  const [stats, setStats] = useState<UserStats>({
    totalXp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    totalAyahsMemorized: 0,
    totalSurahsCompleted: 0,
    totalPracticeSessions: 0,
    dailyChallengesCompleted: 0,
    lastActiveDate: new Date().toISOString().split('T')[0],
    joinedDate: new Date().toISOString().split('T')[0],
  });
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);

  // Load from localStorage and sync with source of truth
  useEffect(() => {
    const savedAchievements = localStorage.getItem(ACHIEVEMENTS_KEY);
    const savedStats = localStorage.getItem(STATS_KEY);
    
    if (savedAchievements) {
      setUserAchievements(JSON.parse(savedAchievements));
    }
    
    // Always sync XP and progress from their source of truth
    const xp = parseInt(localStorage.getItem('quran-xp') || '0');
    const progress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
    const memorizedCount = progress.filter((p: { level: number }) => p.level >= 3).length;
    
    if (savedStats) {
      const parsed = JSON.parse(savedStats);
      // Merge saved stats with fresh XP and progress data
      const syncedStats: UserStats = {
        ...parsed,
        totalXp: xp,
        level: Math.floor(xp / 100) + 1,
        totalAyahsMemorized: memorizedCount,
      };
      setStats(syncedStats);
      localStorage.setItem(STATS_KEY, JSON.stringify(syncedStats));
    } else {
      // Initialize stats fresh
      const initialStats: UserStats = {
        totalXp: xp,
        level: Math.floor(xp / 100) + 1,
        currentStreak: 0,
        longestStreak: 0,
        totalAyahsMemorized: memorizedCount,
        totalSurahsCompleted: 0,
        totalPracticeSessions: 0,
        dailyChallengesCompleted: 0,
        lastActiveDate: new Date().toISOString().split('T')[0],
        joinedDate: new Date().toISOString().split('T')[0],
      };
      setStats(initialStats);
      localStorage.setItem(STATS_KEY, JSON.stringify(initialStats));
    }
  }, []);

  // Check for new achievements
  const checkAchievements = useCallback((currentStats: UserStats) => {
    const unlocked: Achievement[] = [];
    
    achievements.forEach(achievement => {
      // Skip if already unlocked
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
          progress = currentStats.totalSurahsCompleted;
          break;
        case 'ayah':
          progress = currentStats.totalAyahsMemorized;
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
      setNewAchievements(unlocked);
    }
  }, [userAchievements]);

  // Update stats
  const updateStats = useCallback((updates: Partial<UserStats>) => {
    setStats(prev => {
      const newStats = { ...prev, ...updates };
      
      // Sync XP and level
      const xp = parseInt(localStorage.getItem('quran-xp') || '0');
      newStats.totalXp = xp;
      newStats.level = Math.floor(xp / 100) + 1;
      
      // Sync memorized ayahs (level >= 3 counts as memorized)
      const progress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
      newStats.totalAyahsMemorized = progress.filter((p: { level: number }) => p.level >= 3).length;
      
      // Update longest streak
      if (updates.currentStreak && updates.currentStreak > newStats.longestStreak) {
        newStats.longestStreak = updates.currentStreak;
      }
      
      localStorage.setItem(STATS_KEY, JSON.stringify(newStats));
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
        return Math.min(stats.totalSurahsCompleted / achievement.requirement, 1);
      case 'ayah':
        return Math.min(stats.totalAyahsMemorized / achievement.requirement, 1);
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
