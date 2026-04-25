import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const serve = (handler: (req: Request) => Response | Promise<Response>) => Deno.serve(handler);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Thresholds for cheat detection
const MIN_ANSWER_TIME_MS = 800; // Less than 800ms per answer is suspicious
const FAST_ANSWER_RATIO_THRESHOLD = 0.7; // 70% of answers being too fast
const MIN_ANSWERS_TO_FLAG = 5; // Need at least 5 answers to analyze

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Get the user from the auth header
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No auth header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if user is already banned
    const { data: banRecord } = await supabase
      .from("banned_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (banRecord) {
      return new Response(
        JSON.stringify({ banned: true, message: "Account suspended" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { answerTimestamps, sessionXP, sessionDuration, correctCount, totalCount } = await req.json();

    // Analyze answer speed patterns
    if (!answerTimestamps || answerTimestamps.length < MIN_ANSWERS_TO_FLAG) {
      return new Response(
        JSON.stringify({ flagged: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate intervals between answers
    const intervals: number[] = [];
    for (let i = 1; i < answerTimestamps.length; i++) {
      intervals.push(answerTimestamps[i] - answerTimestamps[i - 1]);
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

    if (isSuspicious) {
      // Get user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, xp, level")
        .eq("id", user.id)
        .single();

      // Flag the user
      await supabase.from("flagged_users").insert({
        user_id: user.id,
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
          user_id: user.id,
          reason: `Auto-banned: avg ${Math.round(avgInterval)}ms/answer, ${totalCount}/${totalCount} correct`,
        });

        // Also remove from leaderboard
        await supabase.from("weekly_xp").delete().eq("user_id", user.id);

        return new Response(
          JSON.stringify({ flagged: true, banned: true, message: "Account suspended for suspicious activity" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ flagged: true, banned: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ flagged: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error in cheat detection:", err);
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
