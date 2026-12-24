import { createFileRoute } from "@tanstack/react-router";

import { Account } from "@/lib/api-schemas/account";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAccount",
        summary: "The signed-in person's name and progress, as the website shows them.",
        output: Account,
        handler: async ({ supabase, userId }) => {
          const [profile, ban] = await Promise.all([
            supabase.from("profiles").select("username, level, xp").eq("id", userId).maybeSingle(),
            supabase.from("banned_users").select("user_id").eq("user_id", userId).maybeSingle(),
          ]);
          if (profile.error) throw profile.error;
          if (ban.error) throw ban.error;
          return {
            username: profile.data?.username ?? null,
            level: profile.data?.level ?? 1,
            xp: profile.data?.xp ?? 0,
            suspended: ban.data !== null,
          };
        },
      }),
    ),
  },
});
