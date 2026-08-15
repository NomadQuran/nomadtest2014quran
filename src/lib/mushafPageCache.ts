/**
 * Offline cache for the HiIAmMoot tajweed mushaf page images (604 PNGs).
 *
 * Pages are written directly into the Cache Storage bucket `mushaf-pages-v1`,
 * which the service worker also serves from (CacheFirst), so a downloaded
 * mushaf renders instantly — even when swiping rapidly between pages — and
 * works fully offline.
 */

export const MUSHAF_PAGES_CACHE = 'mushaf-pages-v1';
export const TOTAL_MUSHAF_PAGES = 604;

/** Average ~180 KB per page → roughly 110 MB for the full mushaf. */
const AVG_PAGE_BYTES = 180 * 1024;

export const mushafPageUrl = (n: number) =>
  `https://raw.githubusercontent.com/HiIAmMoot/quran-android-tajweed-page-provider/main/images/${String(n).padStart(3, '0')}.png`;

export interface MushafDownloadProgress {
  completed: number;
  total: number;
  currentPage: number;
}

const cacheAvailable = () => typeof caches !== 'undefined';

export async function getCachedMushafPageCount(): Promise<number> {
  if (!cacheAvailable()) return 0;
  try {
    const cache = await caches.open(MUSHAF_PAGES_CACHE);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

export async function isMushafPageCached(page: number): Promise<boolean> {
  if (!cacheAvailable()) return false;
  try {
    const cache = await caches.open(MUSHAF_PAGES_CACHE);
    return !!(await cache.match(mushafPageUrl(page)));
  } catch {
    return false;
  }
}

export function estimateMushafTotalBytes(): number {
  return TOTAL_MUSHAF_PAGES * AVG_PAGE_BYTES;
}

export function formatMushafBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Downloads every mushaf page into Cache Storage. Already-cached pages are
 * skipped, so an interrupted download resumes where it left off.
 * Runs a small parallel window to stay fast without hammering the CDN.
 */
export async function downloadMushafPages(
  onProgress?: (p: MushafDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<{ cached: number; failed: number }> {
  if (!cacheAvailable()) throw new Error('Offline storage is not available in this browser.');

  const cache = await caches.open(MUSHAF_PAGES_CACHE);
  const pages = Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => i + 1);

  let completed = 0;
  let failed = 0;
  const CONCURRENCY = 6;
  let cursor = 0;

  const worker = async () => {
    while (cursor < pages.length) {
      if (signal?.aborted) return;
      const page = pages[cursor++];
      const url = mushafPageUrl(page);
      try {
        const existing = await cache.match(url);
        if (!existing) {
          const res = await fetch(url, { signal, cache: 'default' });
          if (res.ok || res.type === 'opaque') {
            await cache.put(url, res.clone());
          } else {
            failed++;
          }
        }
      } catch (err) {
        if (signal?.aborted) return;
        failed++;
      }
      completed++;
      onProgress?.({ completed, total: pages.length, currentPage: page });
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const cached = await getCachedMushafPageCount();
  return { cached, failed };
}

export async function clearMushafPageCache(): Promise<void> {
  if (!cacheAvailable()) return;
  try {
    await caches.delete(MUSHAF_PAGES_CACHE);
  } catch {
    /* ignore */
  }
}

/**
 * Warms a window of pages around the current one into Cache Storage so rapid
 * swiping never shows a blank page. Cheap and idempotent.
 */
export async function prefetchMushafPages(pages: number[]): Promise<void> {
  if (!cacheAvailable()) return;
  try {
    const cache = await caches.open(MUSHAF_PAGES_CACHE);
    await Promise.all(
      pages
        .filter((p) => p >= 1 && p <= TOTAL_MUSHAF_PAGES)
        .map(async (p) => {
          const url = mushafPageUrl(p);
          if (await cache.match(url)) return;
          try {
            const res = await fetch(url, { cache: 'default' });
            if (res.ok) await cache.put(url, res.clone());
          } catch {
            /* offline / network error — ignore */
          }
        }),
    );
  } catch {
    /* ignore */
  }
}
