export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  requirement: number;
  type: 'xp' | 'streak' | 'surah' | 'ayah' | 'daily' | 'level';
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

export interface UserAchievement {
  achievementId: string;
  unlockedAt: Date;
  progress: number;
}

export interface DailyChallenge {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'practice' | 'memorize' | 'review' | 'streak';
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
  totalSurahsCompleted: number;
  totalPracticeSessions: number;
  dailyChallengesCompleted: number;
  lastActiveDate: string;
  joinedDate: string;
}

export const achievements: Achievement[] = [
  // XP Achievements
  { id: 'xp_100', name: 'First Steps', description: 'Earn 100 XP', icon: '⭐', requirement: 100, type: 'xp', tier: 'bronze' },
  { id: 'xp_500', name: 'Rising Star', description: 'Earn 500 XP', icon: '🌟', requirement: 500, type: 'xp', tier: 'silver' },
  { id: 'xp_1000', name: 'Dedicated Learner', description: 'Earn 1,000 XP', icon: '💫', requirement: 1000, type: 'xp', tier: 'gold' },
  { id: 'xp_5000', name: 'Master Scholar', description: 'Earn 5,000 XP', icon: '🏆', requirement: 5000, type: 'xp', tier: 'platinum' },
  
  // Streak Achievements
  { id: 'streak_3', name: 'Getting Started', description: '3 correct answers in a row', icon: '🔥', requirement: 3, type: 'streak', tier: 'bronze' },
  { id: 'streak_5', name: 'On Fire', description: '5 correct answers in a row', icon: '🔥', requirement: 5, type: 'streak', tier: 'silver' },
  { id: 'streak_10', name: 'Unstoppable', description: '10 correct answers in a row', icon: '💥', requirement: 10, type: 'streak', tier: 'gold' },
  { id: 'streak_20', name: 'Legendary Streak', description: '20 correct answers in a row', icon: '⚡', requirement: 20, type: 'streak', tier: 'platinum' },
  
  // Surah Achievements
  { id: 'surah_1', name: 'First Surah', description: 'Complete 1 surah', icon: '📖', requirement: 1, type: 'surah', tier: 'bronze' },
  { id: 'surah_5', name: 'Surah Collector', description: 'Complete 5 surahs', icon: '📚', requirement: 5, type: 'surah', tier: 'silver' },
  { id: 'surah_10', name: 'Hafiz in Training', description: 'Complete 10 surahs', icon: '🎓', requirement: 10, type: 'surah', tier: 'gold' },
  { id: 'surah_30', name: 'Juz Amma Master', description: 'Complete 30 surahs', icon: '👑', requirement: 30, type: 'surah', tier: 'platinum' },
  
  // Ayah Achievements
  { id: 'ayah_10', name: 'Beginner', description: 'Memorize 10 ayahs', icon: '🌱', requirement: 10, type: 'ayah', tier: 'bronze' },
  { id: 'ayah_50', name: 'Growing Knowledge', description: 'Memorize 50 ayahs', icon: '🌿', requirement: 50, type: 'ayah', tier: 'silver' },
  { id: 'ayah_100', name: 'Century', description: 'Memorize 100 ayahs', icon: '🌳', requirement: 100, type: 'ayah', tier: 'gold' },
  { id: 'ayah_500', name: 'Ayah Master', description: 'Memorize 500 ayahs', icon: '🏛️', requirement: 500, type: 'ayah', tier: 'platinum' },
  
  // Daily Challenge Achievements
  { id: 'daily_1', name: 'First Challenge', description: 'Complete 1 daily challenge', icon: '✅', requirement: 1, type: 'daily', tier: 'bronze' },
  { id: 'daily_7', name: 'Week Warrior', description: 'Complete 7 daily challenges', icon: '📅', requirement: 7, type: 'daily', tier: 'silver' },
  { id: 'daily_30', name: 'Monthly Dedication', description: 'Complete 30 daily challenges', icon: '🗓️', requirement: 30, type: 'daily', tier: 'gold' },
  { id: 'daily_100', name: 'Challenge Champion', description: 'Complete 100 daily challenges', icon: '🎯', requirement: 100, type: 'daily', tier: 'platinum' },
  
  // Level Achievements
  { id: 'level_5', name: 'Apprentice', description: 'Reach level 5', icon: '🔰', requirement: 5, type: 'level', tier: 'bronze' },
  { id: 'level_10', name: 'Journeyman', description: 'Reach level 10', icon: '⚔️', requirement: 10, type: 'level', tier: 'silver' },
  { id: 'level_25', name: 'Expert', description: 'Reach level 25', icon: '🛡️', requirement: 25, type: 'level', tier: 'gold' },
  { id: 'level_50', name: 'Grand Master', description: 'Reach level 50', icon: '👑', requirement: 50, type: 'level', tier: 'platinum' },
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
