import { DailyChallenge } from './achievements';

// Day-of-week challenges (0=Sunday, 1=Monday, ..., 6=Saturday)
const weekChallenges: Omit<DailyChallenge, 'id' | 'date'>[] = [
  // Sunday
  { type: 'memorize', target: 5, xpReward: 100, description: 'Mark 5 ayahs as learned' },
  // Monday
  { type: 'review', target: 5, xpReward: 80, description: 'Review 5 memorized ayahs' },
  // Tuesday
  { type: 'audio', target: 5, xpReward: 90, description: 'Use audio recitation for 5 ayahs' },
  // Wednesday
  { type: 'fillblank', target: 5, xpReward: 90, description: 'Complete 5 fill-in-the-blank questions' },
  // Thursday
  { type: 'memorize', target: 5, xpReward: 100, description: 'Mark 5 ayahs as learned' },
  // Friday
  { type: 'review', target: 5, xpReward: 80, description: 'Review 5 memorized ayahs' },
  // Saturday
  { type: 'audio', target: 5, xpReward: 90, description: 'Use audio recitation for 5 ayahs' },
];

export const generateDailyChallenge = (date: Date): DailyChallenge => {
  const dateStr = date.toISOString().split('T')[0];
  const dayOfWeek = date.getDay(); // 0-6
  const challenge = weekChallenges[dayOfWeek];
  
  return {
    id: `daily_${dateStr}`,
    date: dateStr,
    ...challenge,
  };
};

export const getTodaysChallenge = (): DailyChallenge => {
  return generateDailyChallenge(new Date());
};

export const getDailyChallengeProgress = (): {
  challenge: DailyChallenge;
  progress: number;
  completed: boolean;
} => {
  const challenge = getTodaysChallenge();
  const stored = localStorage.getItem('daily-challenge-progress');
  
  if (stored) {
    try {
      const data = JSON.parse(stored);
      if (data.date === challenge.date) {
        return {
          challenge,
          progress: data.progress,
          completed: data.completed,
        };
      }
    } catch {}
  }
  
  return {
    challenge,
    progress: 0,
    completed: false,
  };
};

/**
 * Increment the daily challenge progress by a given amount if the action type matches today's challenge.
 * Returns true if the challenge was just completed.
 */
export const incrementDailyChallengeProgress = (actionType: DailyChallenge['type'], amount: number = 1): boolean => {
  const challenge = getTodaysChallenge();
  if (challenge.type !== actionType) return false;

  const current = getDailyChallengeProgress();
  if (current.completed) return false;

  const newProgress = current.progress + amount;
  const completed = newProgress >= challenge.target;

  try {
    localStorage.setItem('daily-challenge-progress', JSON.stringify({
      date: challenge.date,
      progress: newProgress,
      completed,
    }));
  } catch {}

  if (completed) {
    try {
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXp + challenge.xpReward));

      const stats = JSON.parse(localStorage.getItem('user-stats') || '{}');
      stats.dailyChallengesCompleted = (stats.dailyChallengesCompleted || 0) + 1;
      localStorage.setItem('user-stats', JSON.stringify(stats));
    } catch {}
    return true;
  }

  return false;
};

// Keep backward compat
export const updateDailyChallengeProgress = (progress: number): boolean => {
  const challenge = getTodaysChallenge();
  const current = getDailyChallengeProgress();
  
  const newProgress = Math.max(current.progress, progress);
  const completed = newProgress >= challenge.target;
  
  try {
    localStorage.setItem('daily-challenge-progress', JSON.stringify({
      date: challenge.date,
      progress: newProgress,
      completed,
    }));
  } catch {}
  
  if (completed && !current.completed) {
    try {
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXp + challenge.xpReward));
      
      const stats = JSON.parse(localStorage.getItem('user-stats') || '{}');
      stats.dailyChallengesCompleted = (stats.dailyChallengesCompleted || 0) + 1;
      localStorage.setItem('user-stats', JSON.stringify(stats));
    } catch {}
    
    return true;
  }
  
  return false;
};
