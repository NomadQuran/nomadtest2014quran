/**
 * Offline audio caching for full-Quran reciter downloads.
 *
 * Strategy:
 *  - The service worker (`public/tajweed-sw.js`) intercepts all requests
 *    to `cdn.islamic.network/quran/audio/...` with a cache-first policy.
 *  - To "download" a reciter, we just `fetch()` every ayah URL in sequence;
 *    the SW transparently stores each response in the `quran-audio-v1` Cache.
 *  - We track per-surah completion in localStorage so the UI can show
 *    progress and a "downloaded" state without inspecting the Cache API
 *    (which is async and slower for 6,236 entries).
 */

import { getAudioUrl, getGlobalAyahNumber } from '@/data/reciters';

const TOTAL_SURAHS = 114;

// Source of truth: ayahs per surah (matches reciters.ts)
export const AYAH_COUNT_BY_SURAH = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
  89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
  12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
  30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

export const TOTAL_AYAHS = AYAH_COUNT_BY_SURAH.reduce((a, b) => a + b, 0); // 6236

const MANIFEST_KEY = 'audio_offline_manifest';

interface AudioManifest {
  /** reciterId → array of surah numbers fully downloaded */
  reciters: Record<string, number[]>;
}

function loadManifest(): AudioManifest {
  try {
    const raw = localStorage.getItem(MANIFEST_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { reciters: {} };
}

function saveManifest(m: AudioManifest): void {
  try {
    localStorage.setItem(MANIFEST_KEY, JSON.stringify(m));
  } catch {}
}

export function getDownloadedSurahs(reciterId: string): Set<number> {
  const m = loadManifest();
  return new Set(m.reciters[reciterId] || []);
}

export function getDownloadedSurahCount(reciterId: string): number {
  return getDownloadedSurahs(reciterId).size;
}

function markSurahDownloaded(reciterId: string, surahNumber: number): void {
  const m = loadManifest();
  if (!m.reciters[reciterId]) m.reciters[reciterId] = [];
  if (!m.reciters[reciterId].includes(surahNumber)) {
    m.reciters[reciterId].push(surahNumber);
    saveManifest(m);
  }
}

export function clearReciterManifest(reciterId: string): void {
  const m = loadManifest();
  delete m.reciters[reciterId];
  saveManifest(m);
}

/**
 * Estimate of average MP3 size at 128 kbps (~150 KB/ayah).
 * Used purely for UI size estimates.
 */
export const AVG_AYAH_BYTES_128KBPS = 150 * 1024;

export function estimateReciterTotalBytes(): number {
  return TOTAL_AYAHS * AVG_AYAH_BYTES_128KBPS;
}

export function estimateSurahBytes(surahNumber: number): number {
  const ayahs = AYAH_COUNT_BY_SURAH[surahNumber - 1] || 0;
  return ayahs * AVG_AYAH_BYTES_128KBPS;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/**
 * Detect iOS Safari — has a ~1 GB Cache Storage cap per origin
 * unless the site is added to Home Screen. Worth warning users.
 */
export function isIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS reports as Mac
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIOS && isSafari;
}

export interface DownloadProgress {
  currentSurah: number;
  surahsCompleted: number;
  totalSurahs: number;
  ayahsCompleted: number;
  totalAyahs: number;
  failedAyahs: number;
}

/**
 * Fetch a single audio URL through the service worker.
 *
 * `cdn.islamic.network` does not send CORS headers, so a normal `fetch()`
 * yields an opaque response with `status: 0` and `ok: false` — even though
 * the SW *does* successfully cache it. We use `mode: 'no-cors'` and treat
 * any non-throwing response as success.
 */
async function fetchAudio(url: string, signal?: AbortSignal): Promise<boolean> {
  try {
    const r = await fetch(url, { signal, mode: 'no-cors' });
    if (r.type === 'opaque') return true;
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Download every ayah audio file for a reciter. The service worker
 * caches each response transparently. We just need to `fetch()` them.
 *
 * Pass an `AbortSignal` to cancel mid-flight (e.g. user navigates away).
 */
export async function downloadReciterAudio(
  reciterId: string,
  onProgress: (p: DownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ success: boolean; failed: number }> {
  const downloaded = getDownloadedSurahs(reciterId);
  let totalAyahsCompleted = 0;
  let failedAyahs = 0;

  // Pre-count how many ayahs are already done (for accurate progress)
  for (const surah of downloaded) {
    totalAyahsCompleted += AYAH_COUNT_BY_SURAH[surah - 1] || 0;
  }

  const CONCURRENCY = 6; // gentle on the CDN, fast enough

  for (let surah = 1; surah <= TOTAL_SURAHS; surah++) {
    if (signal?.aborted) return { success: false, failed: failedAyahs };
    if (downloaded.has(surah)) {
      onProgress({
        currentSurah: surah,
        surahsCompleted: downloaded.size,
        totalSurahs: TOTAL_SURAHS,
        ayahsCompleted: totalAyahsCompleted,
        totalAyahs: TOTAL_AYAHS,
        failedAyahs,
      });
      continue;
    }

    const ayahCount = AYAH_COUNT_BY_SURAH[surah - 1] || 0;
    let surahFailed = 0;

    // Download this surah's ayahs in small concurrent batches
    for (let start = 1; start <= ayahCount; start += CONCURRENCY) {
      if (signal?.aborted) return { success: false, failed: failedAyahs };

      const batch: Promise<boolean>[] = [];
      for (let a = start; a < Math.min(start + CONCURRENCY, ayahCount + 1); a++) {
        const url = getAudioUrl(reciterId, surah, a);
        batch.push(fetchAudio(url, signal));
      }
      const results = await Promise.all(batch);
      for (const ok of results) {
        if (ok) totalAyahsCompleted++;
        else { surahFailed++; failedAyahs++; }
      }

      onProgress({
        currentSurah: surah,
        surahsCompleted: downloaded.size,
        totalSurahs: TOTAL_SURAHS,
        ayahsCompleted: totalAyahsCompleted,
        totalAyahs: TOTAL_AYAHS,
        failedAyahs,
      });
    }

    // Mark surah complete only if every ayah succeeded
    if (surahFailed === 0) {
      markSurahDownloaded(reciterId, surah);
      downloaded.add(surah);
    }

    // Small breather every 10 surahs
    if (surah % 10 === 0) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  return { success: failedAyahs === 0, failed: failedAyahs };
}

/**
 * Ask the service worker how many audio entries are in the Cache Storage.
 * Returns 0 if no SW or it doesn't respond within 1s.
 */
export async function getCachedAudioFileCount(): Promise<number> {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return 0;
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) { resolved = true; resolve(0); }
    }, 1500);

    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'AUDIO_CACHE_COUNT_RESULT') {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          navigator.serviceWorker.removeEventListener('message', handler);
          resolve(event.data.count || 0);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    sw.postMessage({ type: 'AUDIO_CACHE_COUNT' }, [channel.port2]);
  });
}

/**
 * Tell the service worker to clear its audio cache, then drop the manifest.
 */
export async function clearAllAudioCache(): Promise<void> {
  // Wipe manifest first so UI updates immediately
  try {
    const m = loadManifest();
    m.reciters = {};
    saveManifest(m);
  } catch {}

  // Ask SW to drop its Cache Storage
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => resolve(), 2000);
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'AUDIO_CACHE_CLEAR_DONE') {
        clearTimeout(timer);
        navigator.serviceWorker.removeEventListener('message', handler);
        resolve();
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    sw.postMessage({ type: 'AUDIO_CACHE_CLEAR' });
  });
}

export const MISHARY_RECITER_ID = 'mishary';

/**
 * Helper used by the audio player path: returns true if the SW is
 * controlling the page (so cached responses can be served).
 */
export function isServiceWorkerActive(): boolean {
  return Boolean(navigator.serviceWorker?.controller);
}

export interface SurahDownloadProgress {
  surahNumber: number;
  ayahsCompleted: number;
  totalAyahs: number;
  failedAyahs: number;
}

/**
 * Download audio for a single surah. The service worker caches each
 * response transparently. Returns success when every ayah was fetched.
 */
export async function downloadSurahAudio(
  reciterId: string,
  surahNumber: number,
  onProgress: (p: SurahDownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ success: boolean; failed: number }> {
  const ayahCount = AYAH_COUNT_BY_SURAH[surahNumber - 1] || 0;
  if (ayahCount === 0) return { success: false, failed: 0 };

  const CONCURRENCY = 6;
  let ayahsCompleted = 0;
  let failedAyahs = 0;

  for (let start = 1; start <= ayahCount; start += CONCURRENCY) {
    if (signal?.aborted) return { success: false, failed: failedAyahs };

    const batch: Promise<boolean>[] = [];
    for (let a = start; a < Math.min(start + CONCURRENCY, ayahCount + 1); a++) {
      const url = getAudioUrl(reciterId, surahNumber, a);
      batch.push(fetchAudio(url, signal));
    }
    const results = await Promise.all(batch);
    for (const ok of results) {
      if (ok) ayahsCompleted++;
      else failedAyahs++;
    }

    onProgress({
      surahNumber,
      ayahsCompleted,
      totalAyahs: ayahCount,
      failedAyahs,
    });
  }

  if (failedAyahs === 0) {
    const m = loadManifest();
    if (!m.reciters[reciterId]) m.reciters[reciterId] = [];
    if (!m.reciters[reciterId].includes(surahNumber)) {
      m.reciters[reciterId].push(surahNumber);
      saveManifest(m);
    }
  }

  return { success: failedAyahs === 0, failed: failedAyahs };
}

/**
 * Remove a single surah from the manifest. Note: the underlying Cache
 * Storage entries persist (browser evicts on quota pressure), but the
 * UI will show this surah as not downloaded so it can be re-fetched.
 */
export function unmarkSurahDownloaded(reciterId: string, surahNumber: number): void {
  const m = loadManifest();
  if (!m.reciters[reciterId]) return;
  m.reciters[reciterId] = m.reciters[reciterId].filter((n) => n !== surahNumber);
  saveManifest(m);
}

// ─────────────────────────────────────────────────────────────────────────
// Auto-cache reconciliation
//
// The service worker caches every ayah audio request automatically (cache-
// first). To make manually-played surahs appear as "downloaded" in the UI,
// we reconcile the SW's cache with our localStorage manifest:
//
//   1. On startup, ask the SW for the full list of cached audio URLs and
//      mark any surah whose ayahs are all present.
//   2. While the page is open, listen for AUDIO_CACHED messages and run
//      a debounced reconcile so newly-streamed surahs flip to downloaded
//      as soon as the last ayah is cached.
// ─────────────────────────────────────────────────────────────────────────

/** Cumulative ayah offsets for fast (surah → globalRange) lookup. */
const SURAH_OFFSETS = (() => {
  const offs: number[] = [0];
  for (let i = 0; i < AYAH_COUNT_BY_SURAH.length; i++) {
    offs.push(offs[i] + AYAH_COUNT_BY_SURAH[i]);
  }
  return offs;
})();

/** Reciter id → subfolder lookup (kept local to avoid circular imports). */
const RECITER_SUBFOLDERS: Record<string, string> = {
  mishary: 'ar.alafasy',
};

/** Build subfolder → Set<globalAyahNumber> from cached URL list. */
function indexCachedUrls(urls: string[]): Map<string, Set<number>> {
  const bySubfolder = new Map<string, Set<number>>();
  for (const url of urls) {
    const m = url.match(/\/quran\/audio\/\d+\/([^/]+)\/(\d+)\.mp3/);
    if (!m) continue;
    const globalAyah = parseInt(m[2], 10);
    if (!Number.isFinite(globalAyah)) continue;
    let s = bySubfolder.get(m[1]);
    if (!s) { s = new Set(); bySubfolder.set(m[1], s); }
    s.add(globalAyah);
  }
  return bySubfolder;
}

/** Surahs whose every ayah appears in `cached`. */
function fullySplitSurahs(cached: Set<number>): number[] {
  const result: number[] = [];
  for (let surah = 1; surah <= 114; surah++) {
    const start = SURAH_OFFSETS[surah - 1] + 1;
    const end = SURAH_OFFSETS[surah];
    let complete = true;
    for (let g = start; g <= end; g++) {
      if (!cached.has(g)) { complete = false; break; }
    }
    if (complete) result.push(surah);
  }
  return result;
}

/** Fetch the raw cached audio URL list from the service worker. */
async function fetchCachedAudioUrls(): Promise<string[]> {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return [];
  return new Promise<string[]>((resolve) => {
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) { resolved = true; resolve([]); }
    }, 2000);
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'AUDIO_CACHE_LIST_RESULT') {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          navigator.serviceWorker.removeEventListener('message', handler);
          resolve(event.data.urls || []);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    sw.postMessage({ type: 'AUDIO_CACHE_LIST' });
  });
}

/**
 * Returns a Map of surahNumber → cached ayah count for the given reciter.
 * Surahs not present in the map have zero cached ayahs.
 */
export async function getPartialCacheCounts(
  reciterId: string
): Promise<Map<number, number>> {
  const subfolder = RECITER_SUBFOLDERS[reciterId];
  const counts = new Map<number, number>();
  if (!subfolder) return counts;

  const urls = await fetchCachedAudioUrls();
  if (urls.length === 0) return counts;

  const bySubfolder = indexCachedUrls(urls);
  const cached = bySubfolder.get(subfolder);
  if (!cached) return counts;

  for (let surah = 1; surah <= 114; surah++) {
    const start = SURAH_OFFSETS[surah - 1] + 1;
    const end = SURAH_OFFSETS[surah];
    let n = 0;
    for (let g = start; g <= end; g++) if (cached.has(g)) n++;
    if (n > 0) counts.set(surah, n);
  }
  return counts;
}

/** Reconcile SW cache with manifest. Returns surah numbers newly marked. */
export async function reconcileAudioManifest(): Promise<number[]> {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return [];

  const urls = await fetchCachedAudioUrls();

  if (urls.length === 0) return [];

  const bySubfolder = indexCachedUrls(urls);
  const newlyAdded: number[] = [];

  for (const [reciterId, subfolder] of Object.entries(RECITER_SUBFOLDERS)) {
    const cached = bySubfolder.get(subfolder);
    if (!cached) continue;
    const complete = fullySplitSurahs(cached);
    const existing = getDownloadedSurahs(reciterId);
    for (const surah of complete) {
      if (!existing.has(surah)) {
        markSurahDownloaded(reciterId, surah);
        newlyAdded.push(surah);
      }
    }
  }

  return newlyAdded;
}

let reconcileTimer: number | null = null;
let listenerInstalled = false;
const updateCallbacks = new Set<() => void>();

/**
 * Install the global listener that reconciles after every AUDIO_CACHED
 * message (debounced) and runs an initial reconcile.
 *
 * Pass an `onUpdate` callback to be notified when new surahs become
 * marked as downloaded. Multiple subscribers are supported.
 */
export function startAutoCacheReconciliation(onUpdate?: () => void): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }
  if (onUpdate) updateCallbacks.add(onUpdate);

  if (!listenerInstalled) {
    listenerInstalled = true;

    const fireUpdate = () => updateCallbacks.forEach((cb) => cb());

    const schedule = () => {
      if (reconcileTimer) clearTimeout(reconcileTimer);
      reconcileTimer = window.setTimeout(async () => {
        const added = await reconcileAudioManifest();
        if (added.length > 0) fireUpdate();
      }, 1500);
    };

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'AUDIO_CACHED') schedule();
    });

    // Initial reconcile: catches any surahs streamed before this load
    reconcileAudioManifest().then((added) => {
      if (added.length > 0) fireUpdate();
    });
  }

  return () => {
    if (onUpdate) updateCallbacks.delete(onUpdate);
  };
}
