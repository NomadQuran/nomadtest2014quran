/**
 * Keeps shared recitations from living in the cloud forever.
 *
 * - `delivered`: a friend-to-friend recording the recipient has now downloaded
 *   to their own device — the cloud copy is deleted right away.
 * - every call also sweeps anything past its expiry (league posts last 3 days).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { R2_PREFIX, r2Delete } from "../_shared/r2.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

/** Removes the audio file and marks the row so the UI can say it expired. */
async function purge(row: { id: string; audio_path: string }) {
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
async function sweepExpired(): Promise<number> {
  const { data } = await admin
    .from("shared_recitations")
    .select("id, audio_path")
    .is("audio_deleted_at", null)
    .not("expires_at", "is", null)
    .lt("expires_at", new Date().toISOString())
    .limit(200);
  for (const row of data ?? []) await purge(row);
  return data?.length ?? 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const id = typeof body?.id === "string" ? body.id : null;

    let purged = false;

    if (id) {
      const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
      const { data: userData } = await admin.auth.getUser(token);
      const uid = userData?.user?.id ?? null;
      if (!uid) return json({ error: "Please sign in first." }, 401);

      const { data: row } = await admin
        .from("shared_recitations")
        .select("id, user_id, audio_path, target_type, target_id, audio_deleted_at")
        .eq("id", id)
        .maybeSingle();

      if (!row) return json({ error: "That recitation no longer exists." }, 404);

      const isSender = row.user_id === uid;
      const isFriendRecipient = row.target_type === "friend" && row.target_id === uid;
      if (!isSender && !isFriendRecipient) {
        return json({ error: "You cannot remove that recitation." }, 403);
      }

      // One-to-one recordings burn as soon as the recipient has a local copy.
      if (!row.audio_deleted_at && (isFriendRecipient || isSender)) {
        await admin
          .from("shared_recitations")
          .update({ downloaded_at: new Date().toISOString() })
          .eq("id", row.id);
        if (row.target_type === "friend") {
          await purge(row);
          purged = true;
        }
      }
    }

    const swept = await sweepExpired();
    return json({ ok: true, purged, swept });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Cleanup failed." }, 500);
  }
});
