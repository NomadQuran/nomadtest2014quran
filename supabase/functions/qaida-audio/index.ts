/**
 * Serves the self-hosted Qa'idah lesson recordings from the private
 * `qaida-audio` bucket over a stable, cacheable URL.
 *
 * Stable URLs matter: the app stores each track in Cache Storage keyed by URL so
 * a downloaded lesson keeps playing with no network at all. Signed URLs would
 * change on every visit and defeat that. Range requests are passed through so
 * seeking inside long lesson tapes still works.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "qaida-audio";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, range",
  "Access-Control-Expose-Headers": "content-length, content-range, accept-ranges",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const path = new URL(req.url).pathname.split("/qaida-audio/")[1];
  if (!path || path.includes("..")) {
    return new Response("Not found", { status: 404, headers: cors });
  }

  const upstream = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`;
  const headers: HeadersInit = {
    Authorization: `Bearer ${SERVICE_KEY}`,
    apikey: SERVICE_KEY,
  };
  const range = req.headers.get("range");
  if (range) (headers as Record<string, string>).Range = range;

  const res = await fetch(upstream, { method: req.method === "HEAD" ? "HEAD" : "GET", headers });
  if (!res.ok && res.status !== 206) {
    return new Response("Recording not available", { status: res.status, headers: cors });
  }

  const out = new Headers(cors);
  for (const key of ["content-length", "content-range", "accept-ranges", "etag"]) {
    const value = res.headers.get(key);
    if (value) out.set(key, value);
  }
  out.set("cache-control", "public, max-age=31536000, immutable");
  const upstreamType = res.headers.get("content-type");
  out.set(
    "content-type",
    upstreamType && upstreamType !== "application/octet-stream" ? upstreamType : "audio/mpeg",
  );
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");


  return new Response(req.method === "HEAD" ? null : res.body, { status: res.status, headers: out });
});
