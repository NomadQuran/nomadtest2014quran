/**
 * Offline cache for the Qa'idah book page scans (39 WebP pages).
 *
 * Pages are written into the Cache Storage bucket `qaida-pages-v1` so the
 * course keeps rendering the real printed pages with no network — the same
 * approach used for the mushaf page cache.
 */

import { NOORANI_PAGES } from "@/data/nooraniPages.generated";

export const QAIDA_PAGES_CACHE = "qaida-pages-v1";

export const TOTAL_QAIDA_PAGES = NOORANI_PAGES.length;

/** Average ~250 KB per colour page → roughly 10 MB for the whole book. */
const AVG_PAGE_BYTES = 250 * 1024;

export const qaidaPageUrl = (page: number) =>
  NOORANI_PAGES[page - 1]?.imageUrl ?? "";

export interface QaidaDownloadProgress {
  completed: number;
  total: number;
  currentPage: number;
}

const cacheAvailable = () => typeof caches !== "undefined";

export function estimateQaidaTotalBytes(): number {
  return TOTAL_QAIDA_PAGES * AVG_PAGE_BYTES;
}

export async function getCachedQaidaPageCount(): Promise<number> {
  if (!cacheAvailable()) return 0;
  try {
    const cache = await caches.open(QAIDA_PAGES_CACHE);
    return (await cache.keys()).length;
  } catch {
    return 0;
  }
}

/** Downloads every page into Cache Storage; already-cached pages are skipped. */
export async function downloadQaidaPages(
  onProgress?: (p: QaidaDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<{ cached: number; failed: number }> {
  if (!cacheAvailable()) throw new Error("Offline storage is not available in this browser.");

  const cache = await caches.open(QAIDA_PAGES_CACHE);
  let completed = 0;
  let failed = 0;

  for (let page = 1; page <= TOTAL_QAIDA_PAGES; page++) {
    if (signal?.aborted) break;
    const url = qaidaPageUrl(page);
    try {
      if (url && !(await cache.match(url))) {
        const res = await fetch(url, { ...(signal ? { signal } : {}), cache: "default" });
        if (res.ok) await cache.put(url, res.clone());
        else failed++;
      }
    } catch {
      if (signal?.aborted) break;
      failed++;
    }
    completed++;
    onProgress?.({ completed, total: TOTAL_QAIDA_PAGES, currentPage: page });
  }

  return { cached: await getCachedQaidaPageCount(), failed };
}

export async function clearQaidaPageCache(): Promise<void> {
  if (!cacheAvailable()) return;
  try {
    await caches.delete(QAIDA_PAGES_CACHE);
  } catch {
    /* ignore */
  }
}

/** Warms a small window of pages so page turns never flash blank. */
export async function warmQaidaPages(around: number, radius = 2): Promise<void> {
  if (!cacheAvailable()) return;
  try {
    const cache = await caches.open(QAIDA_PAGES_CACHE);
    for (let p = around - radius; p <= around + radius; p++) {
      if (p < 1 || p > TOTAL_QAIDA_PAGES) continue;
      const url = qaidaPageUrl(p);
      if (!url || (await cache.match(url))) continue;
      const res = await fetch(url, { cache: "default" });
      if (res.ok) await cache.put(url, res.clone());
    }
  } catch {
    /* ignore */
  }
}
