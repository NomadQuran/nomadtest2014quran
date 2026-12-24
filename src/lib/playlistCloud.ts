/** Cloud copy of the learner's own Surah List playlists (stored on Cloudflare). */
import { loadUserPlaylists, saveUserPlaylists } from '@/lib/userPlaylists.functions';

/** `undefined` when signed out, `null` when nothing is stored yet. */
export async function loadCloudPlaylists<T>(): Promise<T[] | null | undefined> {
  const result = await loadUserPlaylists();
  if (!result.signedIn) return undefined;
  return result.playlists ? (JSON.parse(result.playlists) as T[]) : null;
}

export async function saveCloudPlaylists(playlists: unknown[]): Promise<void> {
  await saveUserPlaylists({ data: { playlists: JSON.stringify(playlists) } });
}
