import { createFileRoute } from "@tanstack/react-router";

import type { Database } from "@/integrations/supabase/types";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import {
  normalizeThemeMode,
  ReadingPrefs,
  ReadingPrefsUpdate,
  readTranslationEdition,
  type ReadingPrefsOutput,
} from "@/lib/api-schemas/reading-prefs";

type ProfilePrefsRow = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  | "theme_mode"
  | "show_translation"
  | "show_transliteration"
  | "word_by_word_mode"
  | "use_tajweed"
  | "tajweed_color_mode"
  | "translation_edition"
  | "reciter_id"
  | "arabic_font_size"
>;

const PREFS_SELECT =
  "theme_mode, show_translation, show_transliteration, word_by_word_mode, use_tajweed, tajweed_color_mode, translation_edition, reciter_id, arabic_font_size";

function toOutput(row: ProfilePrefsRow | null): ReadingPrefsOutput {
  if (!row) {
    return {
      themeMode: null,
      showTranslation: null,
      showTransliteration: null,
      wordByWordMode: null,
      useTajweed: null,
      tajweedColorMode: null,
      translationEdition: null,
      reciterId: null,
      arabicFontSize: null,
    };
  }
  const fontSize =
    typeof row.arabic_font_size === "number" &&
    row.arabic_font_size >= 14 &&
    row.arabic_font_size <= 72
      ? row.arabic_font_size
      : null;
  return {
    themeMode: normalizeThemeMode(row.theme_mode),
    showTranslation:
      typeof row.show_translation === "boolean" ? row.show_translation : null,
    showTransliteration:
      typeof row.show_transliteration === "boolean"
        ? row.show_transliteration
        : null,
    wordByWordMode:
      typeof row.word_by_word_mode === "boolean" ? row.word_by_word_mode : null,
    useTajweed: typeof row.use_tajweed === "boolean" ? row.use_tajweed : null,
    tajweedColorMode: row.tajweed_color_mode || null,
    translationEdition: readTranslationEdition(row.translation_edition),
    reciterId: row.reciter_id || null,
    arabicFontSize: fontSize,
  };
}

export const Route = createFileRoute("/api/public/reading-prefs")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getReadingPrefs",
        summary:
          "Returns the signed-in reader's synced display and audio preferences.",
        output: ReadingPrefs,
        handler: async ({ supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const profile = await supabase
            .from("profiles")
            .select(PREFS_SELECT)
            .eq("id", userId)
            .maybeSingle();
          if (profile.error) throw profile.error;
          return toOutput(profile.data as ProfilePrefsRow | null);
        },
      }),
      apiPost({
        name: "updateReadingPrefs",
        summary:
          "Updates reading display and audio preferences on the reader's profile.",
        input: ReadingPrefsUpdate,
        output: ReadingPrefs,
        handler: async ({ input, supabase, userId }) => {
          const ban = await supabase
            .from("banned_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const patch: Database["public"]["Tables"]["profiles"]["Update"] = {};
          if (input.themeMode !== undefined) patch.theme_mode = input.themeMode;
          if (input.showTranslation !== undefined)
            patch.show_translation = input.showTranslation;
          if (input.showTransliteration !== undefined)
            patch.show_transliteration = input.showTransliteration;
          if (input.wordByWordMode !== undefined)
            patch.word_by_word_mode = input.wordByWordMode;
          if (input.useTajweed !== undefined)
            patch.use_tajweed = input.useTajweed;
          if (input.tajweedColorMode !== undefined)
            patch.tajweed_color_mode = input.tajweedColorMode;
          if (input.translationEdition !== undefined)
            patch.translation_edition = input.translationEdition;
          if (input.reciterId !== undefined) patch.reciter_id = input.reciterId;
          if (input.arabicFontSize !== undefined)
            patch.arabic_font_size = input.arabicFontSize;

          const existing = await supabase
            .from("profiles")
            .select("id")
            .eq("id", userId)
            .maybeSingle();
          if (existing.error) throw existing.error;

          if (Object.keys(patch).length > 0) {
            const write = existing.data
              ? await supabase.from("profiles").update(patch).eq("id", userId)
              : await supabase
                  .from("profiles")
                  .insert({ id: userId, ...patch });
            if (write.error) throw write.error;
          }

          const latest = await supabase
            .from("profiles")
            .select(PREFS_SELECT)
            .eq("id", userId)
            .maybeSingle();
          if (latest.error) throw latest.error;
          return toOutput(latest.data as ProfilePrefsRow | null);
        },
      }),
    ),
  },
});
