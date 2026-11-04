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
const FUNCTIONS_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/qaida-audio`;
/** Fast public Cloudflare R2 copy of every lesson tape. */
export const QAIDA_R2_BASE = "https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/qaida/audio";

/** Filename we store each lesson tape under. */
export const hostedLessonFile = (lesson: number) => `lesson-${String(lesson).padStart(2, "0")}.mp3`;

export const hostedLessonUrl = (lesson: number) => `${QAIDA_R2_BASE}/${hostedLessonFile(lesson)}`;

/**
 * Studio-quality copy (44.1 kHz stereo, 128 kbps) of the Markaz al-Furqan
 * lessons, mirrored from Internet Archive item `e2888565_rmqkr_001`.
 * The older tape rip under QAIDA_R2_BASE stays in place because cell timings
 * published earlier were marked against it.
 */
export const QAIDA_R2_HQ_BASE = "https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/qaida/audio-hq";
export const hqLessonUrl = (lesson: number) => `${QAIDA_R2_HQ_BASE}/${hostedLessonFile(lesson)}`;

/** Archive file name → lesson number, for rewriting already-published tracks. */
const ARCHIVE_LESSON_BY_FILE: Record<string, number> = {
  "02 - Tape # 1 - qnorania-2A - lesson 1.mp3": 1,
  "03 - Tape # 1 - qnorania-2A - lesson 2.mp3": 2,
  "04 - Tape # 1 - qnorania-2A - lesson 3.mp3": 3,
  "05 - Tape # 1 - qnorania-2A - lesson 4.mp3": 4,
  "06 - Tape # 1 - qnorania-2A - lesson 5.mp3": 5,
  "07 - Tape # 1 - qnorania-2A - lesson 6.mp3": 6,
  "08 - Tape # 1 - qnorania-2A - lesson 7.mp3": 7,
  "01 - Tape # 1 - qnorania-2B - lesson 8.mp3": 8,
  "02 - Tape # 1 - qnorania-2B - lesson 9.mp3": 9,
  "03 - Tape # 1 - qnorania-2B - lesson 10.mp3": 10,
  "02 - Tape # 2 - qnorania-1A - lesson 11.mp3": 11,
  "03 - Tape # 2 - qnorania-1A - lesson 12.mp3": 12,
  "04 - Tape # 2 - qnorania-1A - lesson 13.mp3": 13,
  "02 - Tape # 2 - qnorania-1B - lesson 14.mp3": 14,
  "03 - Tape # 2 - qnorania-1B - lesson 15.mp3": 15,
  "04 - Tape # 2 - qnorania-1B - lesson 16.mp3": 16,
  "05 - Tape # 2 - qnorania-1B - lesson 17 - last lesson.mp3": 17,
};

/** Points any known lesson URL at our own copy. Other URLs pass through. */
export function hostedUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith(QAIDA_R2_HQ_BASE) || url.startsWith(QAIDA_R2_BASE)) return url;
  if (url.startsWith(FUNCTIONS_BASE)) return `${QAIDA_R2_BASE}${url.slice(FUNCTIONS_BASE.length)}`;
  if (!url.includes("/NuraniQaida/")) return url;
  const file = decodeURIComponent(url.split("/NuraniQaida/")[1] ?? "");
  const lesson = ARCHIVE_LESSON_BY_FILE[file];
  return lesson ? hostedLessonUrl(lesson) : url;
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
