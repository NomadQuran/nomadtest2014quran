// Schemas and pure helpers for the phone app's lesson plan sync. Imports no server module.
import { z } from "zod/v4";

import { surahMap } from "@/data/surahs";

const ISODate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const LessonPlanSchema = z.object({
  surahNumber: z.number().int().min(1).max(114),
  ayahsPerDay: z.number().int().min(1).max(286),
  startDate: ISODate,
  completedDays: z.array(z.number().int().min(1).max(286)).max(286),
});
export type LessonPlanPayload = z.infer<typeof LessonPlanSchema>;

export const LessonPlansOutput = z.object({
  plans: z.array(LessonPlanSchema),
});

export const LessonPlanUpsertInput = LessonPlanSchema.extend({
  replaceDays: z.boolean().optional(),
});

export const LessonPlanDeleteInput = z.object({
  surahNumber: z.number().int().min(1).max(114),
});

export const LessonPlanDeleteOutput = z.object({
  deleted: z.boolean(),
  surahNumber: z.number().int().min(1).max(114),
});

/** Sanitizes and sorts completed day numbers within the derived day count for a surah and pace. */
export function normalizeCompletedDays(
  surahNumber: number,
  ayahsPerDay: number,
  days: readonly number[],
): number[] {
  const totalAyahs = surahMap.get(surahNumber)?.numberOfAyahs ?? 0;
  const maxDays =
    totalAyahs > 0 ? Math.ceil(totalAyahs / Math.max(1, ayahsPerDay)) : 0;
  const set = new Set<number>();
  for (const d of days) {
    if (Number.isInteger(d) && d >= 1 && d <= maxDays) set.add(d);
  }
  return Array.from(set).sort((a, b) => a - b);
}

/** Merges server and client completed days when both share the same pace so offline ticks are preserved. */
export function mergeCompletedDays(
  serverPace: number,
  serverDays: readonly number[],
  incomingPace: number,
  incomingDays: readonly number[],
  surahNumber: number,
): number[] {
  const combined =
    serverPace === incomingPace
      ? [...serverDays, ...incomingDays]
      : [...incomingDays];
  return normalizeCompletedDays(surahNumber, incomingPace, combined);
}
