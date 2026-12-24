/**
 * Keeps shared recitations from living in the cloud forever.
 *
 * - `delivered`: a friend-to-friend recording the recipient has now downloaded
 *   to their own device — the cloud copy is deleted right away.
 * - every call also sweeps anything past its expiry (league posts last 3 days).
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { attachAuth } from "@/lib/server-auth";
import { adminClient, callerId } from "@/lib/backend.server";
import { R2_PREFIX, r2Delete } from "@/lib/r2.server";

/** Removes the audio file and marks the row so the UI can say it expired. */
async function purge(admin: SupabaseClient, row: { id: string; audio_path: string }) {
  if (row.audio_path.startsWith(R2_PREFIX)) {
    const key = row.audio_path.slice(R2_PREFIX.length);
    await r2Delete(key).catch(() => {});
    if (key.endsWith(".wav")) await r2Delete(key.replace(/\.wav$/, ".json")).catch(() => {});
  } else {
    await admin.storage.from("recitations").remove([row.audio_path]);
  }
  await admin
    .from("shared_recitations")
    .update({ audio_deleted_at: new Date().toISOString() })
    .eq("id", row.id);
}

/** Deletes every shared recitation whose time is up. */
async function sweepExpired(admin: SupabaseClient): Promise<number> {
  const { data } = await admin
    .from("shared_recitations")
    .select("id, audio_path")
    .is("audio_deleted_at", null)
    .not("expires_at", "is", null)
    .lt("expires_at", new Date().toISOString())
    .limit(200);
  for (const row of data ?? []) await purge(admin, row);
  return data?.length ?? 0;
}

export const recitationCleanup = createServerFn({ method: "POST" })
  .middleware([attachAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().max(64).optional() }).parse(input ?? {}))
  .handler(async ({ data }): Promise<{ ok?: boolean | undefined; purged?: boolean | undefined; swept?: number | undefined; error?: string | undefined }> => {
    try {
      const admin = adminClient();
      let purged = false;

      if (data.id) {
        const uid = await callerId(admin);
        if (!uid) return { error: "Please sign in first." };

        const { data: row } = await admin
          .from("shared_recitations")
          .select("id, user_id, audio_path, target_type, target_id, audio_deleted_at")
          .eq("id", data.id)
          .maybeSingle();
        if (!row) return { error: "That recitation no longer exists." };

        const isSender = row.user_id === uid;
        const isFriendRecipient = row.target_type === "friend" && row.target_id === uid;
        if (!isSender && !isFriendRecipient) return { error: "You cannot remove that recitation." };

        // One-to-one recordings burn as soon as the recipient has a local copy.
        if (!row.audio_deleted_at) {
          await admin
            .from("shared_recitations")
            .update({ downloaded_at: new Date().toISOString() })
            .eq("id", row.id);
          if (row.target_type === "friend") {
            await purge(admin, row);
            purged = true;
          }
        }
      }

      const swept = await sweepExpired(admin);
      return { ok: true, purged, swept };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Cleanup failed." };
    }
  });
