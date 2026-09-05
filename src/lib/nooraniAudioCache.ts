/**
 * Offline cache for the Noorani course recitation clips and verified Qa'idah
 * page tracks. All recordings share one cache so a downloaded lesson is
 * available to the cell player without a network round trip.
 */

import { NOORANI_AUDIO_CACHE } from "@/lib/nooraniAudio";
import { allCellAudioUrls } from "@/lib/nooraniCellAudio";
import { QAIDA_LESSON_AUDIO, allQaidaLessonAudioUrls } from "@/data/nooraniQaidaAudioCatalog";
import { hostedUrl, releasePlayableUrls } from "@/lib/qaidaAudioHost";

/** Word clips are tiny (~15 KB); ayah clips are larger, so average generously. */
const AVG_CLIP_BYTES = 40 * 1024;

export interface NooraniAudioProgress {
  completed: number;
  total: number;
}

const cacheAvailable = () => typeof caches !== "undefined";

const allAudioUrls = () => [
  ...new Set([...allCellAudioUrls(), ...allQaidaLessonAudioUrls()].map(hostedUrl)),
];


export const totalNooraniClips = () => allAudioUrls().length;

export function estimateNooraniAudioBytes(): number {
  // Lesson tapes are ~40 kbps, so seconds × 5 KB is close to the real size.
  const lessonBytes = QAIDA_LESSON_AUDIO.reduce(
    (sum, track) => sum + track.durationSeconds * 5 * 1024,
    0,
  );
  const otherClips = Math.max(0, totalNooraniClips() - QAIDA_LESSON_AUDIO.length);
  return lessonBytes + otherClips * AVG_CLIP_BYTES;
}


export async function getCachedNooraniClipCount(): Promise<number> {
  if (!cacheAvailable()) return 0;
  try {
    const cache = await caches.open(NOORANI_AUDIO_CACHE);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

export async function downloadNooraniAudio(
  onProgress?: (p: NooraniAudioProgress) => void,
  signal?: AbortSignal,
): Promise<{ cached: number; failed: number }> {
  if (!cacheAvailable()) throw new Error("Offline storage is not available in this browser.");

  const cache = await caches.open(NOORANI_AUDIO_CACHE);
  const urls = allAudioUrls();
  let completed = 0;
  let failed = 0;
  const CONCURRENCY = 6;

  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      if (signal?.aborted) return;
      const url = queue.shift()!;
      try {
        const existing = await cache.match(url);
        if (!existing) {
          const res = await fetch(url, { mode: "cors" });
          if (res.ok) await cache.put(url, res.clone());
          else failed++;
        }
      } catch {
        failed++;
      }
      completed++;
      onProgress?.({ completed, total: urls.length });
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { cached: completed - failed, failed };
}

export async function clearNooraniAudioCache(): Promise<void> {
  releasePlayableUrls();
  if (!cacheAvailable()) return;
  try {
    await caches.delete(NOORANI_AUDIO_CACHE);
  } catch {
    /* ignore */
  }
}
