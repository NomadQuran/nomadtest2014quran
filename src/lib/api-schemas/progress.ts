// Schemas and pure helpers for the phone app's progress & streak sync. Imports no server module.
import { z } from "zod/v4";

const ISODate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const DailyStatSchema = z.object({
  date: ISODate,
  reviews: z.number().int().min(0).max(100_000),
  correct: z.number().int().min(0).max(100_000),
  ayahsLearned: z.number().int().min(0).max(100_000),
});
export type DailyStatPayload = z.infer<typeof DailyStatSchema>;

export const ReviewStatsSchema = z.object({
  totalReviews: z.number().int().min(0).max(10_000_000),
  correctReviews: z.number().int().min(0).max(10_000_000),
  currentStreak: z.number().int().min(0).max(100_000),
  bestStreak: z.number().int().min(0).max(100_000),
  lastReviewDate: z.string().nullable(),
});
export type ReviewStatsPayload = z.infer<typeof ReviewStatsSchema>;

export const ProgressOutput = z.object({
  dailyStats: z.array(DailyStatSchema),
  reviewStats: ReviewStatsSchema,
  xp: z.number().int().min(0),
  level: z.number().int().min(1),
});
export type ProgressPayload = z.infer<typeof ProgressOutput>;

export const ProgressSyncInput = z.object({
  dailyStats: z.array(DailyStatSchema).max(1000),
  bestStreak: z.number().int().min(0).max(100_000).optional(),
  lastReviewDate: z.string().nullable().optional(),
});

export function isActiveDailyStat(stat: DailyStatPayload | undefined): boolean {
  return !!stat && (stat.reviews > 0 || stat.ayahsLearned > 0);
}

/** Merge two daily_stats arrays per calendar day using max values so offline activity never regresses. */
export function mergeDailyStats(
  server: readonly DailyStatPayload[],
  incoming: readonly DailyStatPayload[],
): DailyStatPayload[] {
  const byDate = new Map<string, DailyStatPayload>();
  const ingest = (list: readonly DailyStatPayload[]) => {
    for (const row of list) {
      if (!row || typeof row.date !== "string") continue;
      const reviews = Math.max(0, Math.round(row.reviews || 0));
      const correct = Math.min(reviews, Math.max(0, Math.round(row.correct || 0)));
      const ayahsLearned = Math.max(0, Math.round(row.ayahsLearned || 0));
      const prev = byDate.get(row.date);
      if (!prev) {
        byDate.set(row.date, { date: row.date, reviews, correct, ayahsLearned });
      } else {
        const mergedReviews = Math.max(prev.reviews, reviews);
        byDate.set(row.date, {
          date: row.date,
          reviews: mergedReviews,
          correct: Math.min(mergedReviews, Math.max(prev.correct, correct)),
          ayahsLearned: Math.max(prev.ayahsLearned, ayahsLearned),
        });
      }
    }
  };
  ingest(server);
  ingest(incoming);
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function addDaysUtc(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Compute consecutive-day streak ending today (or yesterday if today has no activity yet). */
export function computeCurrentStreakFromStats(
  stats: readonly DailyStatPayload[],
  todayIso: string = new Date().toISOString().slice(0, 10),
): number {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  let cursor = todayIso;
  if (!isActiveDailyStat(byDate.get(cursor))) {
    cursor = addDaysUtc(todayIso, -1);
    if (!isActiveDailyStat(byDate.get(cursor))) return 0;
  }
  let streak = 0;
  while (isActiveDailyStat(byDate.get(cursor))) {
    streak++;
    cursor = addDaysUtc(cursor, -1);
  }
  return streak;
}

/** Compute longest consecutive active day run in sorted history. */
export function computeBestStreakFromStats(stats: readonly DailyStatPayload[]): number {
  const activeDates = Array.from(
    new Set(stats.filter(isActiveDailyStat).map((s) => s.date)),
  ).sort();
  if (activeDates.length === 0) return 0;
  let best = 1;
  let current = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const prev = new Date(`${activeDates[i - 1]!}T00:00:00Z`).getTime();
    const curr = new Date(`${activeDates[i]!}T00:00:00Z`).getTime();
    const diff = Math.round((curr - prev) / 86_400_000);
    if (diff === 1) {
      current++;
      if (current > best) best = current;
    } else if (diff > 1) {
      current = 1;
    }
  }
  return best;
}
