// Centralized streak calculation based on daily activity (reviews + new ayahs learned).
// A "day streak" = consecutive calendar days (ending today or yesterday) with at least one
// review OR one new ayah learned. If the user did nothing yesterday and nothing today, the
// streak is 0.

interface DailyStat {
  date: string; // YYYY-MM-DD
  reviews: number;
  correct: number;
  ayahsLearned: number;
}

const DAILY_STATS_KEY = 'ayah-daily-stats';

const dateKey = (d: Date) => d.toISOString().split('T')[0];

const loadStats = (): DailyStat[] => {
  try {
    const raw = localStorage.getItem(DAILY_STATS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

/** Days where the user reviewed something OR learned a new ayah. */
const isActiveDay = (s: DailyStat | undefined) =>
  !!s && ((s.reviews || 0) > 0 || (s.ayahsLearned || 0) > 0);

/**
 * Current consecutive-day streak ending today (or yesterday if today is empty
 * but yesterday was active — the streak doesn't break until a full day with
 * no activity has passed AFTER yesterday).
 */
export const computeCurrentStreak = (stats: DailyStat[] = loadStats()): number => {
  const byDate = new Map(stats.map(s => [s.date, s]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayActive = isActiveDay(byDate.get(dateKey(today)!));
  const cursor = new Date(today);
  if (!todayActive) {
    // Allow today to be empty so users don't lose their streak before bedtime,
    // but only if yesterday was active.
    cursor.setDate(cursor.getDate() - 1);
    if (!isActiveDay(byDate.get(dateKey(cursor)!))) return 0;
  }

  let streak = 0;
  while (isActiveDay(byDate.get(dateKey(cursor)!))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

/** Longest consecutive run of active days in the recorded history. */
export const computeBestStreak = (stats: DailyStat[] = loadStats()): number => {
  if (stats.length === 0) return 0;
  const sorted = [...stats]
    .filter(isActiveDay)
    .map(s => s.date)
    .sort();
  if (sorted.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]!);
    const curr = new Date(sorted[i]!);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86_400_000);
    if (diffDays === 1) {
      current++;
      best = Math.max(best, current);
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return best;
};
