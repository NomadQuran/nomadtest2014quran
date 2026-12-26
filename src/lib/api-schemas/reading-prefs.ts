// Schemas and pure helpers for the phone app's reading preference sync. Imports no server module.
import { z } from "zod/v4";

export const ThemeModeSchema = z.enum(["dark", "light", "system"]);
export const TajweedColorModeSchema = z.enum([
  "white",
  "sepia",
  "dark",
  "color",
  "mono",
]);

export const ReadingPrefs = z.object({
  themeMode: ThemeModeSchema.nullable(),
  showTranslation: z.boolean().nullable(),
  showTransliteration: z.boolean().nullable(),
  wordByWordMode: z.boolean().nullable(),
  useTajweed: z.boolean().nullable(),
  tajweedColorMode: z.string().nullable(),
  translationEdition: z.string().nullable(),
  reciterId: z.string().nullable(),
  arabicFontSize: z.number().min(14).max(72).nullable(),
});
export type ReadingPrefsOutput = z.infer<typeof ReadingPrefs>;

export const ReadingPrefsUpdate = z.object({
  themeMode: ThemeModeSchema.optional(),
  showTranslation: z.boolean().optional(),
  showTransliteration: z.boolean().optional(),
  wordByWordMode: z.boolean().optional(),
  useTajweed: z.boolean().optional(),
  tajweedColorMode: z.string().min(1).max(32).optional(),
  translationEdition: z.string().min(1).max(120).optional(),
  reciterId: z.string().min(1).max(64).optional(),
  arabicFontSize: z.number().min(14).max(72).optional(),
});
export type ReadingPrefsUpdateInput = z.infer<typeof ReadingPrefsUpdate>;

/** Extracts a translation edition identifier from the website's JSON column without breaking existing formats. */
export function readTranslationEdition(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    if (typeof record.id === "string" && record.id.trim())
      return record.id.trim();
    if (typeof record.name === "string" && record.name.trim())
      return record.name.trim();
  }
  return null;
}

export function normalizeThemeMode(
  value: unknown,
): "dark" | "light" | "system" | null {
  if (value === "dark" || value === "light" || value === "system") return value;
  return null;
}
