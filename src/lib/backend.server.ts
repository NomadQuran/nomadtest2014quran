/** Server-only helpers shared by the app's server functions. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value) return value;
  }
  throw new Error(`Missing server configuration: ${names[0]}`);
}

/** Bypasses row-level security; build one per request and never return it to the client. */
export function adminClient(): SupabaseClient {
  return createClient(
    env("SUPABASE_URL", "VITE_SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** The caller's user id from the request's bearer token, or null when signed out or invalid. */
export async function callerId(admin: SupabaseClient): Promise<string | null> {
  const token = (getRequestHeader("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data?.user?.id ?? null;
}
