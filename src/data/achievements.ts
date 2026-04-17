export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  requirement: number;
  type: 'xp' | 'streak' | 'surah' | 'ayah' | 'daily' | 'level' | 'daystreak';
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
  // ===== XP Achievements - 12 tiers, scaling toward full Quran mastery =====
  { id: 'xp_10', name: 'First Light', description: 'Earn 10 XP', icon: '✨', requirement: 10, type: 'xp', tier: 'bronze' },
  { id: 'xp_50', name: 'First Steps', description: 'Earn 50 XP', icon: '⭐', requirement: 50, type: 'xp', tier: 'bronze' },
  { id: 'xp_150', name: 'Rising Star', description: 'Earn 150 XP', icon: '🌟', requirement: 150, type: 'xp', tier: 'bronze' },
  { id: 'xp_500', name: 'Dedicated Learner', description: 'Earn 500 XP', icon: '💫', requirement: 500, type: 'xp', tier: 'silver' },
  { id: 'xp_1500', name: 'Knowledge Seeker', description: 'Earn 1,500 XP', icon: '📘', requirement: 1500, type: 'xp', tier: 'silver' },
  { id: 'xp_3000', name: 'Steadfast Student', description: 'Earn 3,000 XP', icon: '📗', requirement: 3000, type: 'xp', tier: 'gold' },
  { id: 'xp_7500', name: 'Devoted Scholar', description: 'Earn 7,500 XP', icon: '📙', requirement: 7500, type: 'xp', tier: 'gold' },
  { id: 'xp_15000', name: 'Master Scholar', description: 'Earn 15,000 XP', icon: '🏆', requirement: 15000, type: 'xp', tier: 'platinum' },
  { id: 'xp_30000', name: 'Quran Companion', description: 'Earn 30,000 XP', icon: '📜', requirement: 30000, type: 'xp', tier: 'platinum' },
  { id: 'xp_60000', name: 'Illuminated', description: 'Earn 60,000 XP', icon: '🕌', requirement: 60000, type: 'xp', tier: 'platinum' },
  { id: 'xp_100000', name: 'Hafiz Path', description: 'Earn 100,000 XP', icon: '👑', requirement: 100000, type: 'xp', tier: 'diamond' },
  { id: 'xp_250000', name: 'Quran Luminary', description: 'Earn 250,000 XP', icon: '💎', requirement: 250000, type: 'xp', tier: 'diamond' },

  // ===== Streak Achievements (longest correct-answer streak) - more tiers =====
  { id: 'streak_2', name: 'Double Up', description: '2 correct in a row', icon: '🔥', requirement: 2, type: 'streak', tier: 'bronze' },
  { id: 'streak_5', name: 'On Fire', description: '5 correct in a row', icon: '🔥', requirement: 5, type: 'streak', tier: 'bronze' },
  { id: 'streak_10', name: 'Unstoppable', description: '10 correct in a row', icon: '💥', requirement: 10, type: 'streak', tier: 'silver' },
  { id: 'streak_20', name: 'Sharp Mind', description: '20 correct in a row', icon: '⚡', requirement: 20, type: 'streak', tier: 'silver' },
  { id: 'streak_35', name: 'Laser Focus', description: '35 correct in a row', icon: '🎯', requirement: 35, type: 'streak', tier: 'gold' },
  { id: 'streak_50', name: 'Flawless Run', description: '50 correct in a row', icon: '🌠', requirement: 50, type: 'streak', tier: 'gold' },
  { id: 'streak_75', name: 'Legendary Streak', description: '75 correct in a row', icon: '⚔️', requirement: 75, type: 'streak', tier: 'platinum' },
  { id: 'streak_100', name: 'Centurion', description: '100 correct in a row', icon: '🏛️', requirement: 100, type: 'streak', tier: 'platinum' },
  { id: 'streak_200', name: 'Untouchable', description: '200 correct in a row', icon: '💎', requirement: 200, type: 'streak', tier: 'diamond' },

  // ===== Day-Streak (consecutive days active) - up to 1 year =====
  { id: 'daystreak_3', name: 'Three Day Habit', description: '3 day streak', icon: '📆', requirement: 3, type: 'daystreak', tier: 'bronze' },
  { id: 'daystreak_7', name: 'Week Warrior', description: '7 day streak', icon: '🗓️', requirement: 7, type: 'daystreak', tier: 'bronze' },
  { id: 'daystreak_14', name: 'Two Weeks Strong', description: '14 day streak', icon: '📅', requirement: 14, type: 'daystreak', tier: 'silver' },
  { id: 'daystreak_30', name: 'Monthly Devotee', description: '30 day streak', icon: '🌙', requirement: 30, type: 'daystreak', tier: 'silver' },
  { id: 'daystreak_60', name: 'Two Month Mastery', description: '60 day streak', icon: '🌗', requirement: 60, type: 'daystreak', tier: 'gold' },
  { id: 'daystreak_100', name: 'Century Days', description: '100 day streak', icon: '💯', requirement: 100, type: 'daystreak', tier: 'gold' },
  { id: 'daystreak_180', name: 'Half Year Hero', description: '180 day streak', icon: '🏅', requirement: 180, type: 'daystreak', tier: 'platinum' },
  { id: 'daystreak_270', name: 'Nine Months Strong', description: '270 day streak', icon: '🥇', requirement: 270, type: 'daystreak', tier: 'platinum' },
  { id: 'daystreak_365', name: 'One Year Devoted', description: '365 day streak — full year!', icon: '👑', requirement: 365, type: 'daystreak', tier: 'diamond' },

  // ===== Daily Challenges Completed - more tiers throughout the journey =====
  { id: 'daily_1', name: 'First Challenge', description: 'Complete 1 daily challenge', icon: '✅', requirement: 1, type: 'daily', tier: 'bronze' },
  { id: 'daily_5', name: 'Five Done', description: 'Complete 5 daily challenges', icon: '🎯', requirement: 5, type: 'daily', tier: 'bronze' },
  { id: 'daily_15', name: 'Challenge Regular', description: 'Complete 15 daily challenges', icon: '🏁', requirement: 15, type: 'daily', tier: 'silver' },
  { id: 'daily_30', name: 'Monthly Challenger', description: 'Complete 30 daily challenges', icon: '🏵️', requirement: 30, type: 'daily', tier: 'silver' },
  { id: 'daily_60', name: 'Challenge Veteran', description: 'Complete 60 daily challenges', icon: '🏅', requirement: 60, type: 'daily', tier: 'gold' },
  { id: 'daily_100', name: 'Challenge Champion', description: 'Complete 100 daily challenges', icon: '🥇', requirement: 100, type: 'daily', tier: 'gold' },
  { id: 'daily_180', name: 'Half Year Challenger', description: 'Complete 180 daily challenges', icon: '🏆', requirement: 180, type: 'daily', tier: 'platinum' },
  { id: 'daily_365', name: 'Year of Challenges', description: 'Complete 365 daily challenges', icon: '👑', requirement: 365, type: 'daily', tier: 'diamond' },

  // ===== Surah Achievements - aligned to 114 total surahs =====
  { id: 'surah_1', name: 'First Surah', description: 'Start learning a surah', icon: '📖', requirement: 1, type: 'surah', tier: 'bronze' },
  { id: 'surah_3', name: 'Surah Explorer', description: 'Progress in 3 surahs', icon: '📚', requirement: 3, type: 'surah', tier: 'bronze' },
  { id: 'surah_7', name: 'Seven Lights', description: 'Progress in 7 surahs', icon: '🕯️', requirement: 7, type: 'surah', tier: 'bronze' },
  { id: 'surah_15', name: 'Surah Student', description: 'Progress in 15 surahs', icon: '📓', requirement: 15, type: 'surah', tier: 'silver' },
  { id: 'surah_30', name: 'One Juz Worth', description: 'Progress in 30 surahs', icon: '📔', requirement: 30, type: 'surah', tier: 'silver' },
  { id: 'surah_50', name: 'Hafiz in Training', description: 'Progress in 50 surahs', icon: '🎓', requirement: 50, type: 'surah', tier: 'gold' },
  { id: 'surah_75', name: 'Surah Veteran', description: 'Progress in 75 surahs', icon: '🏵️', requirement: 75, type: 'surah', tier: 'gold' },
  { id: 'surah_100', name: 'Century of Surahs', description: 'Progress in 100 surahs', icon: '🏆', requirement: 100, type: 'surah', tier: 'platinum' },
  { id: 'surah_114', name: 'Complete Quran', description: 'Touch all 114 surahs', icon: '👑', requirement: 114, type: 'surah', tier: 'diamond' },

  // ===== Ayah Achievements - aligned to 6,236 total ayahs =====
  { id: 'ayah_1', name: 'First Ayah', description: 'Start learning 1 ayah', icon: '🌱', requirement: 1, type: 'ayah', tier: 'bronze' },
  { id: 'ayah_10', name: 'Sapling', description: 'Learn 10 ayahs', icon: '🌿', requirement: 10, type: 'ayah', tier: 'bronze' },
  { id: 'ayah_25', name: 'Growing Knowledge', description: 'Learn 25 ayahs', icon: '🌳', requirement: 25, type: 'ayah', tier: 'bronze' },
  { id: 'ayah_50', name: 'Half Hundred', description: 'Learn 50 ayahs', icon: '🍃', requirement: 50, type: 'ayah', tier: 'silver' },
  { id: 'ayah_100', name: 'Centurion of Ayahs', description: 'Learn 100 ayahs', icon: '🏛️', requirement: 100, type: 'ayah', tier: 'silver' },
  { id: 'ayah_250', name: 'Quarter Path', description: 'Learn 250 ayahs', icon: '📜', requirement: 250, type: 'ayah', tier: 'gold' },
  { id: 'ayah_500', name: 'Devoted Memorizer', description: 'Learn 500 ayahs', icon: '✍️', requirement: 500, type: 'ayah', tier: 'gold' },
  { id: 'ayah_1000', name: 'One Thousand', description: 'Learn 1,000 ayahs', icon: '🌟', requirement: 1000, type: 'ayah', tier: 'platinum' },
  { id: 'ayah_2000', name: 'Quran Devotee', description: 'Learn 2,000 ayahs', icon: '📿', requirement: 2000, type: 'ayah', tier: 'platinum' },
  { id: 'ayah_3500', name: 'More Than Half', description: 'Learn 3,500 ayahs', icon: '🕋', requirement: 3500, type: 'ayah', tier: 'platinum' },
  { id: 'ayah_5000', name: 'Near Hafiz', description: 'Learn 5,000 ayahs', icon: '🌌', requirement: 5000, type: 'ayah', tier: 'diamond' },
  { id: 'ayah_6236', name: 'Hafiz of the Quran', description: 'Learn all 6,236 ayahs', icon: '👑', requirement: 6236, type: 'ayah', tier: 'diamond' },

  // ===== Level Achievements - many milestones throughout learning =====
  { id: 'level_2', name: 'Level Up!', description: 'Reach level 2', icon: '🔰', requirement: 2, type: 'level', tier: 'bronze' },
  { id: 'level_5', name: 'Apprentice', description: 'Reach level 5', icon: '⚔️', requirement: 5, type: 'level', tier: 'bronze' },
  { id: 'level_10', name: 'Skilled', description: 'Reach level 10', icon: '🛡️', requirement: 10, type: 'level', tier: 'silver' },
  { id: 'level_20', name: 'Expert', description: 'Reach level 20', icon: '🗡️', requirement: 20, type: 'level', tier: 'silver' },
  { id: 'level_35', name: 'Master', description: 'Reach level 35', icon: '🏹', requirement: 35, type: 'level', tier: 'gold' },
  { id: 'level_50', name: 'Grand Master', description: 'Reach level 50', icon: '👑', requirement: 50, type: 'level', tier: 'gold' },
  { id: 'level_75', name: 'Sage', description: 'Reach level 75', icon: '🧙', requirement: 75, type: 'level', tier: 'platinum' },
  { id: 'level_100', name: 'Centennial', description: 'Reach level 100', icon: '🌠', requirement: 100, type: 'level', tier: 'platinum' },
  { id: 'level_150', name: 'Enlightened', description: 'Reach level 150', icon: '💎', requirement: 150, type: 'level', tier: 'diamond' },
  { id: 'level_250', name: 'Legendary', description: 'Reach level 250', icon: '🏆', requirement: 250, type: 'level', tier: 'diamond' },
];

export const getTierColor = (tier: Achievement['tier']): string => {
  switch (tier) {
    case 'bronze': return 'from-amber-600 to-amber-800';
    case 'silver': return 'from-slate-300 to-slate-500';
    case 'gold': return 'from-yellow-400 to-yellow-600';
    case 'platinum': return 'from-cyan-300 to-blue-500';
    case 'diamond': return 'from-fuchsia-400 via-violet-500 to-indigo-600';
  }
};

export const getTierBgColor = (tier: Achievement['tier']): string => {
  switch (tier) {
    case 'bronze': return 'bg-amber-100 text-amber-800';
    case 'silver': return 'bg-slate-100 text-slate-700';
    case 'gold': return 'bg-yellow-100 text-yellow-800';
    case 'platinum': return 'bg-cyan-100 text-cyan-800';
    case 'diamond': return 'bg-fuchsia-100 text-fuchsia-800';
  }
};
