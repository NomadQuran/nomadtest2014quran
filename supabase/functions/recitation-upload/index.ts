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

    const params = new URL(req.url).searchParams;

    // Sidecar: ayah timings + marks JSON stored next to an uploaded recording.
    const timingsFor = params.get("timings_for");
    if (timingsFor) {
      const audioKey = timingsFor.startsWith(R2_PREFIX) ? timingsFor.slice(R2_PREFIX.length) : timingsFor;
      if (!audioKey.startsWith(`recitations/${uid}/`) || !audioKey.endsWith(".wav") || audioKey.includes("..")) {
        return json({ error: "Invalid recording path" }, 400);
      }
      const text = await req.text();
      if (text.length > 512 * 1024) return json({ error: "Timings too large" }, 413);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") return json({ error: "Invalid timings" }, 400);
      const jsonKey = audioKey.replace(/\.wav$/, ".json");
      await r2Put(jsonKey, new TextEncoder().encode(JSON.stringify(parsed)), "application/json");
      return json({ path: `${R2_PREFIX}${jsonKey}` });
    }

    const surah = Number(params.get("surah"));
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
