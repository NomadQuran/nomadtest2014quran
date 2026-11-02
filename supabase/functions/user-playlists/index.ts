/**
 * Stores a signed-in learner's own Surah List playlists in Cloudflare R2
 * (user-data/<uid>/surah-playlists.json). GET reads, PUT replaces.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { r2GetText, r2Put } from "../_shared/r2.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false },
});

const valid = (v: unknown) =>
  Array.isArray(v) && v.length <= 200 && v.every((p) =>
    p && typeof p === "object" && typeof p.id === "string" && p.id.length <= 64 &&
    typeof p.name === "string" && p.name.length <= 100 &&
    Array.isArray(p.surahs) && p.surahs.length <= 500 &&
    p.surahs.every((n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 114));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data } = await admin.auth.getUser(token);
    const uid = data?.user?.id;
    if (!uid) return json({ error: "Please sign in first." }, 401);
    const key = `user-data/${uid}/surah-playlists.json`;

    if (req.method === "GET") {
      const text = await r2GetText(key);
      return json({ playlists: text ? JSON.parse(text).playlists ?? null : null });
    }
    if (req.method === "PUT" || req.method === "POST") {
      const text = await req.text();
      if (text.length > 256 * 1024) return json({ error: "Too large" }, 413);
      const body = JSON.parse(text);
      if (!valid(body?.playlists)) return json({ error: "Invalid playlists" }, 400);
      await r2Put(key, new TextEncoder().encode(JSON.stringify({ playlists: body.playlists, updatedAt: Date.now() })).buffer as ArrayBuffer, "application/json");
      return json({ ok: true });
    }
    return json({ error: "Method not allowed" }, 405);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Failed" }, 500);
  }
});
