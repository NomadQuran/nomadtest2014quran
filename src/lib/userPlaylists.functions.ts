/**
 * Stores a signed-in learner's own Surah List playlists in Cloudflare R2
 * (user-data/<uid>/surah-playlists.json).
 */
import { createServerFn } from "@tanstack/react-start";
import { attachAuth } from "@/lib/server-auth";
import { adminClient, callerId } from "@/lib/backend.server";
import { r2GetText, r2Put } from "@/lib/r2.server";

type Playlist = { id: string; name: string; surahs: number[] };

const valid = (v: unknown): v is Playlist[] =>
  Array.isArray(v) &&
  v.length <= 200 &&
  v.every(
    (p) =>
      p &&
      typeof p === "object" &&
      typeof p.id === "string" &&
      p.id.length <= 64 &&
      typeof p.name === "string" &&
      p.name.length <= 100 &&
      Array.isArray(p.surahs) &&
      p.surahs.length <= 500 &&
      p.surahs.every((n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 114),
  );

export const loadUserPlaylists = createServerFn({ method: "GET" })
  .middleware([attachAuth])
  .handler(async (): Promise<{ signedIn: boolean; playlists: string | null }> => {
    const uid = await callerId(adminClient());
    if (!uid) return { signedIn: false, playlists: null };
    const text = await r2GetText(`user-data/${uid}/surah-playlists.json`);
    const playlists = text ? (JSON.parse(text).playlists ?? null) : null;
    // Returned as JSON text: the stored playlist rows are opaque to the server.
    return { signedIn: true, playlists: playlists ? JSON.stringify(playlists) : null };
  });

export const saveUserPlaylists = createServerFn({ method: "POST" })
  .middleware([attachAuth])
  .inputValidator((input: unknown) => {
    const raw = (input as { playlists?: unknown } | null)?.playlists;
    const text = typeof raw === "string" ? raw : "";
    if (text.length > 256 * 1024) throw new Error("Too large");
    const playlists: unknown = JSON.parse(text || "null");
    if (!valid(playlists)) throw new Error("Invalid playlists");
    return { text };
  })
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const uid = await callerId(adminClient());
    if (!uid) return { ok: false };
    const payload = JSON.stringify({ playlists: JSON.parse(data.text), updatedAt: Date.now() });
    await r2Put(
      `user-data/${uid}/surah-playlists.json`,
      new TextEncoder().encode(payload).buffer as ArrayBuffer,
      "application/json",
    );
    return { ok: true };
  });
