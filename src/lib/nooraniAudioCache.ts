/**
 * Offline cache for the Noorani course recitation clips.
 *
 * Clips are written into the Cache Storage bucket `noorani-audio-v1`, mirroring
 * the mushaf page cache, so the whole Qa'idah works with no connection.
 */

import { NOORANI_AUDIO_CACHE, allNooraniAudioUrls } from "@/lib/nooraniAudio";

/** Word clips are tiny (~15 KB); ayah clips are larger, so average generously. */
const AVG_CLIP_BYTES = 40 * 1024;

export interface NooraniAudioProgress {
  completed: number;
  total: number;
}

const cacheAvailable = () => typeof caches !== "undefined";

export const totalNooraniClips = () => allNooraniAudioUrls().length;

export function estimateNooraniAudioBytes(): number {
  return totalNooraniClips() * AVG_CLIP_BYTES;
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
  const urls = allNooraniAudioUrls();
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
  if (!cacheAvailable()) return;
  try {
    await caches.delete(NOORANI_AUDIO_CACHE);
  } catch {
    /* ignore */
  }
}
