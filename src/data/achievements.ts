export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  requirement: number;
  type: 'xp' | 'streak' | 'surah' | 'ayah' | 'daily' | 'level';
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
}

export interface UserAchievement {
  achievementId: string;
  unlockedAt: Date;
  progress: number;
}

export interface DailyChallenge {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'practice' | 'memorize' | 'review' | 'streak' | 'audio' | 'fillblank' | 'flashcard' | 'choice' | 'recitation';
  target: number;
  xpReward: number;
  description: string;
}

export interface UserStats {
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  totalAyahsMemorized: number;
  totalAyahsLearning: number;
  totalSurahsCompleted: number;
  totalSurahsInProgress: number;
  totalPracticeSessions: number;
  dailyChallengesCompleted: number;
  lastActiveDate: string;
  joinedDate: string;
  todayReviews: number;
  todayXp: number;
}

export const achievements: Achievement[] = [
  // XP Achievements - much lower thresholds
  { id: 'xp_10', name: 'First Light', description: 'Earn 10 XP', icon: '✨', requirement: 10, type: 'xp', tier: 'bronze' },
  { id: 'xp_50', name: 'First Steps', description: 'Earn 50 XP', icon: '⭐', requirement: 50, type: 'xp', tier: 'bronze' },
  { id: 'xp_150', name: 'Rising Star', description: 'Earn 150 XP', icon: '🌟', requirement: 150, type: 'xp', tier: 'silver' },
  { id: 'xp_500', name: 'Dedicated Learner', description: 'Earn 500 XP', icon: '💫', requirement: 500, type: 'xp', tier: 'gold' },
  { id: 'xp_2000', name: 'Master Scholar', description: 'Earn 2,000 XP', icon: '🏆', requirement: 2000, type: 'xp', tier: 'platinum' },
  
  // Streak Achievements - easier first tiers
  { id: 'streak_2', name: 'Double Up', description: '2 correct in a row', icon: '🔥', requirement: 2, type: 'streak', tier: 'bronze' },
  { id: 'streak_5', name: 'On Fire', description: '5 correct in a row', icon: '🔥', requirement: 5, type: 'streak', tier: 'silver' },
  { id: 'streak_10', name: 'Unstoppable', description: '10 correct in a row', icon: '💥', requirement: 10, type: 'streak', tier: 'gold' },
  { id: 'streak_15', name: 'Legendary Streak', description: '15 correct in a row', icon: '⚡', requirement: 15, type: 'streak', tier: 'platinum' },
  
  // Surah Achievements - count surahs with ANY progress
  { id: 'surah_1', name: 'First Surah', description: 'Start learning a surah', icon: '📖', requirement: 1, type: 'surah', tier: 'bronze' },
  { id: 'surah_3', name: 'Surah Explorer', description: 'Progress in 3 surahs', icon: '📚', requirement: 3, type: 'surah', tier: 'silver' },
  { id: 'surah_5', name: 'Hafiz in Training', description: 'Progress in 5 surahs', icon: '🎓', requirement: 5, type: 'surah', tier: 'gold' },
  { id: 'surah_10', name: 'Surah Master', description: 'Progress in 10 surahs', icon: '👑', requirement: 10, type: 'surah', tier: 'platinum' },
  
  // Ayah Achievements - count level >= 1 (learning), not just mastered
  { id: 'ayah_1', name: 'First Ayah', description: 'Start learning 1 ayah', icon: '🌱', requirement: 1, type: 'ayah', tier: 'bronze' },
  { id: 'ayah_5', name: 'Growing Knowledge', description: 'Learn 5 ayahs', icon: '🌿', requirement: 5, type: 'ayah', tier: 'silver' },
  { id: 'ayah_20', name: 'Blossoming', description: 'Learn 20 ayahs', icon: '🌳', requirement: 20, type: 'ayah', tier: 'gold' },
  { id: 'ayah_100', name: 'Ayah Master', description: 'Learn 100 ayahs', icon: '🏛️', requirement: 100, type: 'ayah', tier: 'platinum' },
  
  // Daily Challenge Achievements
  { id: 'daily_1', name: 'First Challenge', description: 'Complete 1 daily challenge', icon: '✅', requirement: 1, type: 'daily', tier: 'bronze' },
  { id: 'daily_3', name: 'Three Day Run', description: 'Complete 3 daily challenges', icon: '📅', requirement: 3, type: 'daily', tier: 'silver' },
  { id: 'daily_7', name: 'Week Warrior', description: 'Complete 7 daily challenges', icon: '🗓️', requirement: 7, type: 'daily', tier: 'gold' },
  { id: 'daily_30', name: 'Challenge Champion', description: 'Complete 30 daily challenges', icon: '🎯', requirement: 30, type: 'daily', tier: 'platinum' },
  
  // Level Achievements - easier milestones
  { id: 'level_2', name: 'Level Up!', description: 'Reach level 2', icon: '🔰', requirement: 2, type: 'level', tier: 'bronze' },
  { id: 'level_5', name: 'Apprentice', description: 'Reach level 5', icon: '⚔️', requirement: 5, type: 'level', tier: 'silver' },
  { id: 'level_10', name: 'Expert', description: 'Reach level 10', icon: '🛡️', requirement: 10, type: 'level', tier: 'gold' },
  { id: 'level_25', name: 'Grand Master', description: 'Reach level 25', icon: '👑', requirement: 25, type: 'level', tier: 'platinum' },
];

export const getTierColor = (tier: Achievement['tier']): string => {
  switch (tier) {
    case 'bronze': return 'from-amber-600 to-amber-800';
    case 'silver': return 'from-slate-300 to-slate-500';
    case 'gold': return 'from-yellow-400 to-yellow-600';
    case 'platinum': return 'from-cyan-300 to-blue-500';
  }
};

export const getTierBgColor = (tier: Achievement['tier']): string => {
  switch (tier) {
    case 'bronze': return 'bg-amber-100 text-amber-800';
    case 'silver': return 'bg-slate-100 text-slate-700';
    case 'gold': return 'bg-yellow-100 text-yellow-800';
    case 'platinum': return 'bg-cyan-100 text-cyan-800';
  }
};
