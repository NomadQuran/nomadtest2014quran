import { createFileRoute } from "@tanstack/react-router";

import type { Json } from "@/integrations/supabase/types";
import { applySavedChanges, SavedVerses, SavedVersesChange } from "@/lib/api-schemas/account";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/saved-verses")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "updateSavedVerses",
        summary: "Applies verses saved or removed on the phone and returns the account's full saved list.",
        input: SavedVersesChange,
        output: SavedVerses,
        handler: async ({ input, supabase, userId }) => {
          const ban = await supabase.from("banned_users").select("user_id").eq("user_id", userId).maybeSingle();
          if (ban.error) throw ban.error;
          if (ban.data) throw apiError(403, "This account is suspended");

          const profile = await supabase
            .from("profiles")
            .select("ayah_bookmarks, pinned_ayahs")
            .eq("id", userId)
            .maybeSingle();
          if (profile.error) throw profile.error;

          const next = applySavedChanges(
            { bookmarks: profile.data?.ayah_bookmarks ?? null, pins: profile.data?.pinned_ayahs ?? null },
            input,
            Date.now(),
          );
          if (next.changed) {
            const values = { ayah_bookmarks: next.bookmarks as Json, pinned_ayahs: next.pins as Json };
            const write = profile.data
              ? await supabase.from("profiles").update(values).eq("id", userId)
              : await supabase.from("profiles").insert({ id: userId, ...values });
            if (write.error) throw write.error;
          }
          return { saved: next.saved };
        },
      }),
    ),
  },
});
