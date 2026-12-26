import { createFileRoute } from "@tanstack/react-router";

import type { Database, Json } from "@/integrations/supabase/types";
import {
  apiDelete,
  apiError,
  apiGet,
  apiHandlers,
  apiPost,
} from "@/lib/api-route";
import {
  LessonPlanDeleteInput,
  LessonPlanDeleteOutput,
  LessonPlansOutput,
  LessonPlanUpsertInput,
  mergeCompletedDays,
  normalizeCompletedDays,
  type LessonPlanPayload,
} from "@/lib/api-schemas/lesson-plans";

type LessonPlanRow = Pick<
  Database["public"]["Tables"]["lesson_plans"]["Row"],
  "surah_number" | "ayahs_per_day" | "start_date" | "completed_days"
>;

const SELECT_COLS = "surah_number, ayahs_per_day, start_date, completed_days";

function parseDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (d): d is number => typeof d === "number" && Number.isInteger(d),
  );
}

function toPayload(row: LessonPlanRow): LessonPlanPayload {
  return {
    surahNumber: row.surah_number,
    ayahsPerDay: row.ayahs_per_day,
    startDate: row.start_date,
    completedDays: normalizeCompletedDays(
      row.surah_number,
      row.ayahs_per_day,
      parseDays(row.completed_days),
    ),
  };
}

export const Route = createFileRoute("/api/public/lesson-plans")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLessonPlans",
        summary:
          "Returns all personal memorization lesson plans for the signed-in reader.",
        output: LessonPlansOutput,
        handler: async ({ supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const rows = await supabase
            .from("lesson_plans")
            .select(SELECT_COLS)
            .eq("user_id", userId)
            .order("surah_number", { ascending: true });
          if (rows.error) throw rows.error;
          return {
            plans: (rows.data ?? []).map((row) =>
              toPayload(row as LessonPlanRow),
            ),
          };
        },
      }),
      apiPost({
        name: "upsertLessonPlan",
        summary:
          "Creates or updates a personal lesson plan, preserving offline completed days when pace matches.",
        input: LessonPlanUpsertInput,
        output: LessonPlanUpsertInput,
        handler: async ({ input, supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const existing = await supabase
            .from("lesson_plans")
            .select(SELECT_COLS)
            .eq("user_id", userId)
            .eq("surah_number", input.surahNumber)
            .maybeSingle();
          if (existing.error) throw existing.error;

          const row = existing.data as LessonPlanRow | null;
          const completedDays =
            row && !input.replaceDays
              ? mergeCompletedDays(
                  row.ayahs_per_day,
                  parseDays(row.completed_days),
                  input.ayahsPerDay,
                  input.completedDays,
                  input.surahNumber,
                )
              : normalizeCompletedDays(
                  input.surahNumber,
                  input.ayahsPerDay,
                  input.completedDays,
                );

          const startDate =
            row && row.ayahs_per_day === input.ayahsPerDay
              ? row.start_date
              : input.startDate;

          const saved = await supabase
            .from("lesson_plans")
            .upsert(
              {
                user_id: userId,
                surah_number: input.surahNumber,
                ayahs_per_day: input.ayahsPerDay,
                start_date: startDate,
                completed_days: completedDays as Json,
              },
              { onConflict: "user_id,surah_number" },
            )
            .select(SELECT_COLS)
            .single();
          if (saved.error) throw saved.error;
          return toPayload(saved.data as LessonPlanRow);
        },
      }),
      apiDelete({
        name: "deleteLessonPlan",
        summary: "Deletes a personal lesson plan by surah number.",
        input: LessonPlanDeleteInput,
        output: LessonPlanDeleteOutput,
        handler: async ({ input, supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const removed = await supabase
            .from("lesson_plans")
            .delete()
            .eq("user_id", userId)
            .eq("surah_number", input.surahNumber);
          if (removed.error) throw removed.error;
          return { deleted: true, surahNumber: input.surahNumber };
        },
      }),
    ),
  },
});
