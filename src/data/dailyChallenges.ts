import { DailyChallenge } from './achievements';

// Generate a consistent daily challenge based on the date
export const generateDailyChallenge = (date: Date): DailyChallenge => {
  const dateStr = date.toISOString().split('T')[0];
  const dayOfYear = Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000);
  
  const challenges = [
    { type: 'practice' as const, target: 10, xpReward: 50, description: 'Complete 10 practice questions' },
    { type: 'practice' as const, target: 20, xpReward: 100, description: 'Complete 20 practice questions' },
    { type: 'memorize' as const, target: 3, xpReward: 75, description: 'Mark 3 ayahs as learned' },
    { type: 'memorize' as const, target: 5, xpReward: 100, description: 'Mark 5 ayahs as learned' },
    { type: 'review' as const, target: 15, xpReward: 60, description: 'Review 15 memorized ayahs' },
    { type: 'streak' as const, target: 5, xpReward: 80, description: 'Get a 5 answer streak' },
    { type: 'streak' as const, target: 10, xpReward: 150, description: 'Get a 10 answer streak' },
  ];
  
  const challengeIndex = dayOfYear % challenges.length;
  const challenge = challenges[challengeIndex];
  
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
    const data = JSON.parse(stored);
    if (data.date === challenge.date) {
      return {
        challenge,
        progress: data.progress,
        completed: data.completed,
      };
    }
  }
  
  // New day, reset progress
  return {
    challenge,
    progress: 0,
    completed: false,
  };
};

export const updateDailyChallengeProgress = (progress: number): boolean => {
  const challenge = getTodaysChallenge();
  const current = getDailyChallengeProgress();
  
  const newProgress = Math.max(current.progress, progress);
  const completed = newProgress >= challenge.target;
  
  localStorage.setItem('daily-challenge-progress', JSON.stringify({
    date: challenge.date,
    progress: newProgress,
    completed,
  }));
  
  // If just completed, award XP
  if (completed && !current.completed) {
    const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
    localStorage.setItem('quran-xp', String(currentXp + challenge.xpReward));
    
    // Update daily challenges completed count
    const stats = JSON.parse(localStorage.getItem('user-stats') || '{}');
    stats.dailyChallengesCompleted = (stats.dailyChallengesCompleted || 0) + 1;
    localStorage.setItem('user-stats', JSON.stringify(stats));
    
    return true; // Just completed
  }
  
  return false;
};
