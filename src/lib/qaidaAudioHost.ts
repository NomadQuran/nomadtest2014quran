/**
 * Self-hosted delivery for the Qa'idah lesson recordings.
 *
 * The recordings live in our own Cloud storage and are served through the
 * `qaida-audio` function on a stable URL, so a track downloaded once can be
 * replayed from Cache Storage with no network at all.
 *
 * Timings published earlier reference the original Archive.org URLs, so those
 * are rewritten to the hosted copy on the fly instead of being migrated.
 */

import { NOORANI_AUDIO_CACHE } from "@/lib/nooraniAudio";

/** Legacy function URL — still referenced by some published timings. */
const FUNCTIONS_BASE = import.meta.env.VITE_SUPABASE_URL
  ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/qaida-audio`
  : "";
/** Public Cloudflare R2 copy of the Markaz al-Furqan studio lessons (44.1 kHz, 128 kbps). */
export const QAIDA_R2_BASE = "https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/qaida/audio/v2";
/** Retired cassette-tape copies; any saved link to them is redirected to v2. */
const QAIDA_R2_LEGACY = "https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/qaida/audio";

/** Filename we store each lesson tape under. */
export const hostedLessonFile = (lesson: number) => `lesson-${String(lesson).padStart(2, "0")}.mp3`;

export const hostedLessonUrl = (lesson: number) => `${QAIDA_R2_BASE}/${hostedLessonFile(lesson)}`;

/** Studio recordings use the same stable URLs as the retired tape rip. */
export const hqLessonUrl = hostedLessonUrl;

/** Points any known lesson URL at our own copy. Other URLs pass through. */
export function hostedUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith(QAIDA_R2_BASE)) return url;
  const hq = `${QAIDA_R2_LEGACY}-hq`;
  if (url.startsWith(hq)) return `${QAIDA_R2_BASE}${url.slice(hq.length)}`;
  if (url.startsWith(`${QAIDA_R2_LEGACY}/`)) return `${QAIDA_R2_BASE}${url.slice(QAIDA_R2_LEGACY.length)}`;
  if (FUNCTIONS_BASE && url.startsWith(FUNCTIONS_BASE)) return `${QAIDA_R2_BASE}${url.slice(FUNCTIONS_BASE.length)}`;
  // Old Archive.org links (tape rip or studio item) → our studio copy on R2.
  if (url.includes("archive.org/download/NuraniQaida/")) {
    const m = decodeURIComponent(url).match(/lesson\s*(\d+)\.mp3/i);
    if (m) return hostedLessonUrl(Number(m[1]));
  }
  if (url.includes("archive.org/download/e2888565_rmqkr_001/")) {
    const m = url.match(/\/(\d{3})\.mp3/);
    if (m) return hostedLessonUrl(Number(m[1]));
  }
  return url;
}

// ── Offline playback ────────────────────────────────────────────────────────
// A downloaded track is stored in Cache Storage. Turning it into a blob URL
// keeps playback fully local, even when the device has no connection at all.

const blobUrls = new Map<string, string>();

/** Best URL to hand to an <audio> element: local blob when downloaded. */
export async function playableUrl(url: string): Promise<string> {
  const hosted = hostedUrl(url);
  const existing = blobUrls.get(hosted);
  if (existing) return existing;
  if (typeof caches === "undefined") return hosted;
  try {
    const cache = await caches.open(NOORANI_AUDIO_CACHE);
    const hit = await cache.match(hosted);
    if (!hit) return hosted;
    const blob = await hit.blob();
    const objectUrl = URL.createObjectURL(blob);
    blobUrls.set(hosted, objectUrl);
    return objectUrl;
  } catch {
    return hosted;
  }
}

/** Drops cached blob URLs, e.g. after the offline copies are deleted. */
export function releasePlayableUrls(): void {
  for (const url of blobUrls.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
  blobUrls.clear();
}
