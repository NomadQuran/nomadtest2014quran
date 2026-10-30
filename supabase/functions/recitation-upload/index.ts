/**
 * Receives a signed-in learner's full-surah recording and stores it in
 * Cloudflare R2 under recitations/<userId>/. Returns the stored path
 * ("r2:<key>") that shared_recitations.audio_path keeps.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { R2_PREFIX, r2Put } from "../_shared/r2.ts";

const MAX_BYTES = 150 * 1024 * 1024;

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: userData } = await admin.auth.getUser(token);
    const uid = userData?.user?.id;
    if (!uid) return json({ error: "Please sign in first." }, 401);

    const surah = Number(new URL(req.url).searchParams.get("surah"));
    if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
      return json({ error: "Invalid surah" }, 400);
    }

    const body = await req.arrayBuffer();
    if (body.byteLength === 0) return json({ error: "Empty recording" }, 400);
    if (body.byteLength > MAX_BYTES) return json({ error: "Recording is too large" }, 413);

    const key = `recitations/${uid}/${surah}-${Date.now()}.wav`;
    await r2Put(key, body, "audio/wav");
    return json({ path: `${R2_PREFIX}${key}` });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Upload failed" }, 500);
  }
});
