import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { attachAuth } from "@/lib/server-auth";
import { adminClient, callerId } from "@/lib/backend.server";

// Thresholds for cheat detection
const MIN_ANSWER_TIME_MS = 800; // Less than 800ms per answer is suspicious
const FAST_ANSWER_RATIO_THRESHOLD = 0.7; // 70% of answers being too fast
const MIN_ANSWERS_TO_FLAG = 5; // Need at least 5 answers to analyze

const Input = z.object({
  answerTimestamps: z.array(z.number()).max(5000).optional(),
  sessionXP: z.number().optional(),
  sessionDuration: z.number().optional(),
  correctCount: z.number(),
  totalCount: z.number(),
});

export type SuspiciousActivityResult = {
  flagged?: boolean | undefined;
  banned?: boolean | undefined;
  message?: string | undefined;
  error?: string | undefined;
};

export const checkSuspiciousActivity = createServerFn({ method: "POST" })
  .middleware([attachAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<SuspiciousActivityResult> => {
    try {
      const supabase = adminClient();
      const userId = await callerId(supabase);
      if (!userId) return { error: "Unauthorized" };

      // Check if user is already banned
      const { data: banRecord } = await supabase
        .from("banned_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (banRecord) return { banned: true, message: "Account suspended" };

      const { answerTimestamps, sessionXP, sessionDuration, correctCount, totalCount } = data;

      // Analyze answer speed patterns
      if (!answerTimestamps || answerTimestamps.length < MIN_ANSWERS_TO_FLAG) {
        return { flagged: false };
      }

      // Calculate intervals between answers
      const intervals: number[] = [];
      for (let i = 1; i < answerTimestamps.length; i++) {
        intervals.push(answerTimestamps[i]! - answerTimestamps[i - 1]!);
      }

      const fastAnswers = intervals.filter((t) => t < MIN_ANSWER_TIME_MS).length;
      const fastRatio = fastAnswers / intervals.length;
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const allCorrect = correctCount === totalCount;
      const accuracy = totalCount > 0 ? correctCount / totalCount : 0;

      // Flag conditions:
      // 1. High ratio of abnormally fast answers AND high accuracy
      // 2. Average answer time under 1.5s with 100% accuracy
      const isSuspicious =
        (fastRatio >= FAST_ANSWER_RATIO_THRESHOLD && accuracy >= 0.9) ||
        (avgInterval < 1500 && allCorrect && totalCount >= 5);

      if (!isSuspicious) return { flagged: false };

      const { data: profile } = await supabase
        .from("profiles")
        .select("username, xp, level")
        .eq("id", userId)
        .single();

      await supabase.from("flagged_users").insert({
        user_id: userId,
        username: profile?.username || "unknown",
        reason: "Suspicious flashcard speed",
        details: {
          avgIntervalMs: Math.round(avgInterval),
          fastAnswerRatio: Math.round(fastRatio * 100),
          accuracy: Math.round(accuracy * 100),
          totalAnswers: totalCount,
          correctAnswers: correctCount,
          sessionXP,
          sessionDurationMs: sessionDuration,
          timestamps: answerTimestamps.slice(0, 20), // Keep first 20 for review
          currentXP: profile?.xp,
          currentLevel: profile?.level,
        },
        status: "flagged",
      });

      // Auto-ban if extremely egregious (sub 500ms avg with perfect score and 10+ answers)
      if (avgInterval < 500 && allCorrect && totalCount >= 10) {
        await supabase.from("banned_users").insert({
          user_id: userId,
          reason: `Auto-banned: avg ${Math.round(avgInterval)}ms/answer, ${totalCount}/${totalCount} correct`,
        });
        // Also remove from leaderboard
        await supabase.from("weekly_xp").delete().eq("user_id", userId);
        return { flagged: true, banned: true, message: "Account suspended for suspicious activity" };
      }

      return { flagged: true, banned: false };
    } catch (err) {
      console.error("Error in cheat detection:", err);
      return { error: "Internal error" };
    }
  });
