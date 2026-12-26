import { createFileRoute } from "@tanstack/react-router";

import type { Database, Json } from "@/integrations/supabase/types";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import {
  computeBestStreakFromStats,
  computeCurrentStreakFromStats,
  mergeDailyStats,
  ProgressOutput,
  ProgressSyncInput,
  type DailyStatPayload,
  type ReviewStatsPayload,
} from "@/lib/api-schemas/progress";

type LearningRow = Pick<
  Database["public"]["Tables"]["user_learning_data"]["Row"],
  "daily_stats" | "ayah_review_stats"
>;

function parseDailyStats(raw: unknown): DailyStatPayload[] {
  if (!Array.isArray(raw)) return [];
  const out: DailyStatPayload[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (typeof r.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
    const reviews = Math.max(0, Math.round(Number(r.reviews) || 0));
    const correct = Math.min(reviews, Math.max(0, Math.round(Number(r.correct) || 0)));
    const ayahsLearned = Math.max(0, Math.round(Number(r.ayahsLearned) || 0));
    out.push({ date: r.date, reviews, correct, ayahsLearned });
  }
  return out;
}

function parseReviewStats(
  raw: unknown,
  dailyStats: readonly DailyStatPayload[],
): ReviewStatsPayload {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const totalFromDays = dailyStats.reduce((sum, s) => sum + s.reviews, 0);
  const correctFromDays = dailyStats.reduce((sum, s) => sum + s.correct, 0);
  const currentStreak = computeCurrentStreakFromStats(dailyStats);
  const storedBest = Math.max(0, Math.round(Number(obj.bestStreak) || 0));
  const bestStreak = Math.max(
    storedBest,
    computeBestStreakFromStats(dailyStats),
    currentStreak,
  );
  const lastActive = [...dailyStats]
    .filter((s) => s.reviews > 0 || s.ayahsLearned > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.date;
  const lastReviewDate =
    typeof obj.lastReviewDate === "string" && obj.lastReviewDate
      ? obj.lastReviewDate
      : lastActive ?? null;

  return {
    totalReviews: Math.max(Math.round(Number(obj.totalReviews) || 0), totalFromDays),
    correctReviews: Math.max(Math.round(Number(obj.correctReviews) || 0), correctFromDays),
    currentStreak,
    bestStreak,
    lastReviewDate,
  };
}

export const Route = createFileRoute("/api/public/progress")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProgress",
        summary:
          "Returns merged daily learning activity, streak stats, and XP/level for the signed-in reader.",
        output: ProgressOutput,
        handler: async ({ supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const [learningRes, profileRes] = await Promise.all([
            supabase
              .from("user_learning_data")
              .select("daily_stats, ayah_review_stats")
              .eq("user_id", userId)
              .maybeSingle(),
            supabase
              .from("profiles")
              .select("xp, level")
              .eq("id", userId)
              .maybeSingle(),
          ]);
          if (learningRes.error) throw learningRes.error;
          if (profileRes.error) throw profileRes.error;

          const row = learningRes.data as LearningRow | null;
          const dailyStats = parseDailyStats(row?.daily_stats);
          const reviewStats = parseReviewStats(row?.ayah_review_stats, dailyStats);
          return {
            dailyStats,
            reviewStats,
            xp: Math.max(0, Math.round(profileRes.data?.xp ?? 0)),
            level: Math.max(1, Math.round(profileRes.data?.level ?? 1)),
          };
        },
      }),
      apiPost({
        name: "syncProgress",
        summary:
          "Max-merges local daily activity into user_learning_data so phone and web streaks stay aligned.",
        input: ProgressSyncInput,
        output: ProgressOutput,
        handler: async ({ input, supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const [learningRes, profileRes] = await Promise.all([
            supabase
              .from("user_learning_data")
              .select("daily_stats, ayah_review_stats")
              .eq("user_id", userId)
              .maybeSingle(),
            supabase
              .from("profiles")
              .select("xp, level")
              .eq("id", userId)
              .maybeSingle(),
          ]);
          if (learningRes.error) throw learningRes.error;
          if (profileRes.error) throw profileRes.error;

          const existingRow = learningRes.data as LearningRow | null;
          const serverDaily = parseDailyStats(existingRow?.daily_stats);
          const mergedDaily = mergeDailyStats(serverDaily, input.dailyStats);

          const rawPrevReview =
            existingRow?.ayah_review_stats && typeof existingRow.ayah_review_stats === "object"
              ? (existingRow.ayah_review_stats as Record<string, unknown>)
              : {};
          const incomingBest = Math.max(0, Math.round(input.bestStreak ?? 0));
          const mergedReviewBase = {
            ...rawPrevReview,
            bestStreak: Math.max(Number(rawPrevReview.bestStreak) || 0, incomingBest),
            lastReviewDate: input.lastReviewDate ?? (rawPrevReview.lastReviewDate as string | null) ?? null,
          };
          const reviewStats = parseReviewStats(mergedReviewBase, mergedDaily);

          const saved = await supabase
            .from("user_learning_data")
            .upsert(
              {
                user_id: userId,
                daily_stats: mergedDaily as unknown as Json,
                ayah_review_stats: reviewStats as unknown as Json,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id" },
            )
            .select("daily_stats")
            .single();
          if (saved.error) throw saved.error;

          return {
            dailyStats: mergedDaily,
            reviewStats,
            xp: Math.max(0, Math.round(profileRes.data?.xp ?? 0)),
            level: Math.max(1, Math.round(profileRes.data?.level ?? 1)),
          };
        },
      }),
    ),
  },
});
