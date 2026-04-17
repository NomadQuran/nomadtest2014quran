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

// Tier helper: maps a value's position in a list to a tier (denser at the start).
const tierFor = (index: number, total: number): Achievement['tier'] => {
  const pct = index / Math.max(total - 1, 1);
  if (pct < 0.25) return 'bronze';
  if (pct < 0.5) return 'silver';
  if (pct < 0.75) return 'gold';
  if (pct < 0.95) return 'platinum';
  return 'diamond';
};

const fmt = (n: number) => n.toLocaleString();

// ----- XP: 40 badges, 10 → 250,000 -----
const XP_TIERS = [
  10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500,
  2000, 2750, 3500, 4500, 6000, 7500, 9000, 11000, 13500, 16000,
  19000, 22500, 26500, 31000, 36000, 42000, 49000, 57000, 66000, 76000,
  88000, 100000, 120000, 140000, 165000, 190000, 215000, 240000, 275000, 320000,
];
const XP_ICONS = ['✨','⭐','🌟','💫','📘','📗','📙','📕','📚','🏅','🎖️','🏆','📜','🕌','💎','👑','🌠','🔆','🌅','🌄'];

// ----- Per-question correct streak: 30 badges, 2 → 500 -----
const STREAK_TIERS = [
  2, 3, 5, 7, 10, 13, 16, 20, 25, 30,
  35, 40, 50, 60, 75, 90, 100, 120, 140, 160,
  180, 200, 225, 250, 280, 315, 350, 400, 450, 500,
];
const STREAK_ICONS = ['🔥','💥','⚡','🎯','🌠','⚔️','🏛️','💎','👑','✨'];

// ----- Day streak (consecutive days active): 30 badges, 2 → 730 (2 years) -----
const DAYSTREAK_TIERS = [
  2, 3, 5, 7, 10, 14, 21, 30, 45, 60,
  75, 90, 100, 120, 150, 180, 210, 240, 270, 300,
  330, 365, 400, 450, 500, 550, 600, 650, 700, 730,
];
const DAYSTREAK_ICONS = ['📆','🗓️','📅','🌙','🌗','🌖','💯','🏅','🥇','🏆','👑','💎'];

// ----- Daily challenges completed: 25 badges, 1 → 730 -----
const DAILY_TIERS = [
  1, 3, 5, 10, 15, 20, 30, 45, 60, 80,
  100, 125, 150, 180, 210, 250, 300, 365, 425, 500,
  575, 650, 730, 800, 1000,
];
const DAILY_ICONS = ['✅','🎯','🏁','🏵️','🏅','🥇','🏆','👑','💎'];

// ----- Surahs touched: 30 badges, 1 → 114 -----
const SURAH_TIERS = [
  1, 2, 3, 5, 7, 10, 13, 17, 21, 25,
  30, 36, 42, 48, 54, 60, 66, 72, 78, 84,
  90, 95, 100, 104, 107, 110, 112, 113, 114, 114,
].filter((v, i, arr) => i === 0 || v !== arr[i - 1]); // dedupe trailing 114
const SURAH_ICONS = ['📖','📚','🕯️','📓','📔','🎓','🏵️','🏆','👑','💎'];

// ----- Ayahs learned: 40 badges, 1 → 6,236 -----
const AYAH_TIERS = [
  1, 5, 10, 15, 25, 40, 60, 85, 115, 150,
  200, 260, 330, 410, 500, 600, 720, 850, 1000, 1200,
  1400, 1650, 1900, 2200, 2500, 2850, 3200, 3550, 3900, 4250,
  4600, 4950, 5300, 5600, 5800, 5950, 6050, 6150, 6200, 6236,
];
const AYAH_ICONS = ['🌱','🌿','🌳','🍃','🏛️','📜','✍️','🌟','📿','🕋','🌌','👑','💎','🌅','🕌'];

// ----- Levels: 30 badges, 2 → 300 -----
const LEVEL_TIERS = [
  2, 3, 5, 7, 10, 13, 17, 22, 28, 35,
  42, 50, 60, 70, 80, 90, 100, 115, 130, 150,
  170, 190, 210, 230, 250, 270, 290, 300, 320, 350,
];
const LEVEL_ICONS = ['🔰','⚔️','🛡️','🗡️','🏹','👑','🧙','🌠','💎','🏆'];

const buildSet = (
  prefix: string,
  type: Achievement['type'],
  tiers: number[],
  icons: string[],
  nameFn: (req: number, idx: number) => string,
  descFn: (req: number) => string,
): Achievement[] =>
  tiers.map((req, i) => ({
    id: `${prefix}_${req}_${i}`,
    name: nameFn(req, i),
    description: descFn(req),
    icon: icons[Math.min(Math.floor((i / Math.max(tiers.length - 1, 1)) * icons.length), icons.length - 1)],
    requirement: req,
    type,
    tier: tierFor(i, tiers.length),
  }));

export const achievements: Achievement[] = [
  ...buildSet('xp', 'xp', XP_TIERS, XP_ICONS,
    (req) => `${fmt(req)} XP`,
    (req) => `Earn ${fmt(req)} XP`),
  ...buildSet('streak', 'streak', STREAK_TIERS, STREAK_ICONS,
    (req) => `${req} in a Row`,
    (req) => `Get ${req} correct answers in a row`),
  ...buildSet('daystreak', 'daystreak', DAYSTREAK_TIERS, DAYSTREAK_ICONS,
    (req) => `${req}-Day Streak`,
    (req) => `Practice ${req} days in a row`),
  ...buildSet('daily', 'daily', DAILY_TIERS, DAILY_ICONS,
    (req) => `${req} Daily Challenge${req === 1 ? '' : 's'}`,
    (req) => `Complete ${fmt(req)} daily challenge${req === 1 ? '' : 's'}`),
  ...buildSet('surah', 'surah', SURAH_TIERS, SURAH_ICONS,
    (req) => req >= 114 ? 'All 114 Surahs' : `${req} Surah${req === 1 ? '' : 's'}`,
    (req) => req >= 114 ? 'Touch all 114 surahs of the Quran' : `Make progress in ${req} surah${req === 1 ? '' : 's'}`),
  ...buildSet('ayah', 'ayah', AYAH_TIERS, AYAH_ICONS,
    (req) => req >= 6236 ? 'Hafiz of the Quran' : `${fmt(req)} Ayah${req === 1 ? '' : 's'}`,
    (req) => req >= 6236 ? 'Learn all 6,236 ayahs of the Quran' : `Learn ${fmt(req)} ayah${req === 1 ? '' : 's'}`),
  ...buildSet('level', 'level', LEVEL_TIERS, LEVEL_ICONS,
    (req) => `Level ${req}`,
    (req) => `Reach level ${req}`),
];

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
