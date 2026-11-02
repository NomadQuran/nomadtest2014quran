/** Cloud copy of the learner's own Surah List playlists (stored on Cloudflare). */
import { supabase } from '@/integrations/supabase/client';

const URL_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/user-playlists`;

async function authHeader(): Promise<Record<string, string> | null> {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  return t ? { Authorization: `Bearer ${t}` } : null;
}

export async function loadCloudPlaylists<T>(): Promise<T[] | null | undefined> {
  const h = await authHeader();
  if (!h) return undefined; // signed out
  const res = await fetch(URL_BASE, { headers: h });
  if (!res.ok) throw new Error(`Load failed (${res.status})`);
  return (await res.json()).playlists ?? null;
}

export async function saveCloudPlaylists(playlists: unknown[]): Promise<void> {
  const h = await authHeader();
  if (!h) return;
  await fetch(URL_BASE, { method: 'PUT', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ playlists }) });
}
