/**
 * Offline audio caching for Quran.com per-ayah recitations.
 *
 * Strategy:
 *  - The vite-plugin-pwa service worker (auto-generated `sw.js`) intercepts
 *    every request to `verses.quran.com/*.mp3`, `mirrors.quranicaudio.com/*.mp3`
 *    and `download.quranicaudio.com/*.mp3` with a cache-first runtime caching
 *    rule (see `vite.config.ts`). Cache name: `quran-audio-v1`.
 *  - To "download" a reciter's surah, we just `fetch()` every ayah URL;
 *    the SW transparently stores each response in the Cache.
 *  - We track per-reciter / per-surah completion in localStorage so the UI
 *    can show progress without inspecting the Cache API (which is async and
 *    slower for thousands of entries).
 *  - Background reconciliation polls Cache Storage every 5s while visible
 *    so any surah the user listens to fully flips to "downloaded".
 */

import { getAudioUrl, getGlobalAyahNumber } from '@/data/reciters';
import {
  reciterIdFromQuranComUrl,
  parseQuranComAyahUrl,
  fetchChapterAudio,
  isQuranComSupported,
} from '@/lib/quranComTimings';

/**
 * Pre-cache the resources the range player needs for a given surah:
 *   1. Chapter timings JSON (api.quran.com → cached by SW + localStorage)
 *   2. Full-surah MP3 (download.quranicaudio.com → cached by SW)
 *
 * Without this, a surah whose per-ayah MP3s are all cached will still
 * fail offline range playback because the timings + full-surah file
 * have never been requested.
 *
 * Best-effort: failures here don't block per-ayah caching.
 */
async function prefetchRangeResources(
  reciterId: string,
  surahNumber: number,
  signal?: AbortSignal,
): Promise<void> {
  if (!isQuranComSupported(reciterId)) return;
  try {
    const chapter = await fetchChapterAudio(reciterId, surahNumber);
    if (signal?.aborted || !chapter?.audioUrl) return;
    // Fetch the full-surah MP3 AND explicitly persist it to the audio
    // cache. The SW now uses NetworkOnly for audio, so without this
    // explicit `cache.put`, the file would not be available offline
    // for range playback after a download.
    try {
      const r = await fetch(chapter.audioUrl, { signal });
      if (r.ok) {
        const cache = await openAudioCache();
        if (cache) await cache.put(chapter.audioUrl, r.clone());
      }
    } catch {
      /* best-effort */
    }
  } catch {
    /* best-effort */
  }
}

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

/**
 * @deprecated No longer used. We previously marked a surah as "downloaded"
 * the moment the user played it via the range/stream engine, but that gave
 * users surprising offline state they never opted into. Surahs now only
 * flip to downloaded via the explicit Settings → Audio download flow
 * (`downloadSurahAudio` / `downloadReciterAudio`). Kept exported as a no-op
 * to avoid breaking older callers.
 */
export function markSurahStreamCached(_reciterId: string, _surahNumber: number): void {
  /* intentionally no-op — see deprecation note */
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
 * Fetch a single audio URL and write the response into the
 * `quran-audio-v1` Cache Storage bucket so it's available offline.
 *
 * The service worker uses a `NetworkOnly` rule for these URLs
 * (intentionally — see vite.config.ts), so playback never silently
 * persists audio. This helper is the *only* path that writes audio
 * to the cache, and it is called exclusively from the explicit
 * Settings download flows.
 */
async function fetchAudio(url: string, signal?: AbortSignal): Promise<boolean> {
  try {
    const r = await fetch(url, { signal });
    if (!r.ok) return false;
    // Persist into the offline cache so playback can serve it later.
    try {
      const cache = await openAudioCache();
      if (cache) await cache.put(url, r.clone());
    } catch {
      /* best-effort — quota errors etc. */
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Look up an audio URL in the offline cache. Returns a blob object URL
 * the caller can assign to an `<audio>` element when present, or `null`
 * if the file has not been explicitly downloaded.
 *
 * The caller owns the blob URL and MUST `URL.revokeObjectURL()` it once
 * playback moves to a different source to avoid memory leaks.
 */
export async function getCachedAudioBlob(url: string): Promise<Blob | null> {
  try {
    const cache = await openAudioCache();
    if (!cache) return null;
    const cached = await cache.match(url);
    if (!cached) return null;
    return await cached.blob();
  } catch {
    return null;
  }
}

export async function getCachedAudioObjectUrl(url: string): Promise<string | null> {
  const blob = await getCachedAudioBlob(url);
  return blob ? URL.createObjectURL(blob) : null;
}

/**
 * One ayah inside a merged-range blob with its time window in seconds.
 */
export interface MergedRangeSegment {
  surahNumber: number;
  ayahNumber: number;
  from: number;
  to: number;
}

export interface MergedRangeBlob {
  blob: Blob;
  segments: MergedRangeSegment[];
  totalDuration: number;
}

/**
 * Probe an MP3 blob's duration via a hidden <audio> element's
 * `loadedmetadata` event. Cheaper than decodeAudioData and parallelizable.
 */
function probeBlobDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('audio');
    a.preload = 'metadata';
    a.src = url;
    const cleanup = () => { try { URL.revokeObjectURL(url); } catch {} };
    a.onloadedmetadata = () => { const d = a.duration; cleanup(); resolve(Number.isFinite(d) ? d : NaN); };
    a.onerror = () => { cleanup(); resolve(NaN); };
  });
}

/**
 * Build ONE continuous MP3 Blob from cached per-ayah audio for the
 * selected range, plus a segment table mapping each ayah to its time
 * window in the merged blob.
 *
 * Returns null if any ayah in the range is missing from cache so
 * callers can fall back to chained-surah playback.
 *
 * The motivation: when bound as a single <audio> source, iOS hands the
 * entire file to the OS audio decoder — playback continues to the end
 * with the screen off without any JS event handoff (the chained
 * approach hits the OS's ~2-surah background JS quota).
 */
export async function buildMergedRangeBlob(
  reciterId: string,
  surahStart: number,
  ayahStart: number,
  surahEnd: number,
  ayahEnd: number,
): Promise<MergedRangeBlob | null> {
  try {
    const cache = await openAudioCache();
    if (!cache) return null;

    // 1. Pull every ayah blob from cache. Bail early if any is missing.
    // `isBismillah` pieces are the standalone "Bismillah ir-rahman ir-rahim"
    // recitation (sourced from Al-Fatiha ayah 1's audio file) prepended at
    // the start of each surah that opens with a Bismillah — surahs 2–114
    // except surah 9 (At-Tawbah). They add no segment entry so ayah
    // highlights and range boundaries remain accurate to the surah's own
    // ayah timings.
    type Piece = { surahNumber: number; ayahNumber: number; blob: Blob; isBismillah?: boolean };
    const pieces: Piece[] = [];

    // Pre-load Bismillah blob once (reused across surahs). If missing
    // from cache, fetch it on demand from the network so surahs 2–114
    // never end up stitched without Bismillah just because the user
    // hadn't downloaded Al-Fatiha.
    let bismillahBlob: Blob | null = null;
    const bismillahUrl = getAudioUrl(reciterId, 1, 1);
    if (bismillahUrl) {
      const cachedBismillah = await cache.match(bismillahUrl);
      if (cachedBismillah) {
        bismillahBlob = await cachedBismillah.blob();
      } else {
        try {
          const r = await fetch(bismillahUrl);
          if (r.ok) {
            await cache.put(bismillahUrl, r.clone());
            bismillahBlob = await r.blob();
          }
        } catch { /* stay null — surah audio still plays, just no Bismillah */ }
      }
    }

    for (let s = surahStart; s <= surahEnd; s++) {
      const ayahCount = AYAH_COUNT_BY_SURAH[s - 1] || 0;
      const aFrom = s === surahStart ? Math.max(1, ayahStart) : 1;
      const aTo = s === surahEnd ? Math.min(ayahCount, ayahEnd) : ayahCount;

      // Prepend Bismillah when starting a surah from its first ayah
      // (excluding Al-Fatiha where Bismillah IS ayah 1, and At-Tawbah
      // which has no Bismillah).
      if (aFrom === 1 && s !== 1 && s !== 9 && bismillahBlob) {
        pieces.push({ surahNumber: s, ayahNumber: 0, blob: bismillahBlob, isBismillah: true });
      }

      for (let a = aFrom; a <= aTo; a++) {
        const url = getAudioUrl(reciterId, s, a);
        const cached = url ? await cache.match(url) : null;
        if (!cached) return null;
        pieces.push({ surahNumber: s, ayahNumber: a, blob: await cached.blob() });
      }
    }
    if (pieces.length === 0) return null;

    // 2. Probe durations in parallel batches (avoid creating 1000+
    // <audio> elements at once on weaker devices).
    const BATCH = 16;
    const durations = new Array<number>(pieces.length);
    for (let i = 0; i < pieces.length; i += BATCH) {
      const slice = pieces.slice(i, i + BATCH);
      const ds = await Promise.all(slice.map((p) => probeBlobDuration(p.blob)));
      for (let j = 0; j < ds.length; j++) {
        if (!Number.isFinite(ds[j]) || ds[j] <= 0) return null;
        durations[i + j] = ds[j];
      }
    }

    // 3. Build the segment table + final concatenated blob. Bismillah
    // pieces advance the cursor (so ayah 1 starts at the correct time)
    // but do not emit a segment entry — the highlight simply stays on
    // the upcoming ayah until the recitation reaches it.
    const segments: MergedRangeSegment[] = [];
    let cursor = 0;
    const blobParts: Blob[] = [];
    for (let i = 0; i < pieces.length; i++) {
      const dur = durations[i];
      if (!pieces[i].isBismillah) {
        segments.push({
          surahNumber: pieces[i].surahNumber,
          ayahNumber: pieces[i].ayahNumber,
          from: cursor,
          to: cursor + dur,
        });
      }
      cursor += dur;
      blobParts.push(pieces[i].blob);
    }

    return {
      blob: new Blob(blobParts, { type: 'audio/mpeg' }),
      segments,
      totalDuration: cursor,
    };
  } catch {
    return null;
  }
}

export async function getCachedSurahAudioBlob(
  reciterId: string,
  surahNumber: number
): Promise<Blob | null> {
  try {
    const cache = await openAudioCache();
    const ayahCount = AYAH_COUNT_BY_SURAH[surahNumber - 1] || 0;
    if (!cache || ayahCount <= 0) return null;

    const parts: Blob[] = [];

    // Prepend Bismillah recitation (sourced from Al-Fatiha ayah 1) for
    // every surah that opens with it — surahs 2–114 except At-Tawbah.
    // Mirrors how Quran.com's chapter files bake Bismillah into the
    // opening seconds of every surah's full recording. Fetches on demand
    // if not yet cached, so users who never downloaded Al-Fatiha still
    // hear Bismillah when playing another surah offline.
    if (surahNumber !== 1 && surahNumber !== 9) {
      const bismillahUrl = getAudioUrl(reciterId, 1, 1);
      if (bismillahUrl) {
        let bismillahResp = await cache.match(bismillahUrl);
        if (!bismillahResp) {
          try {
            const r = await fetch(bismillahUrl);
            if (r.ok) {
              await cache.put(bismillahUrl, r.clone());
              bismillahResp = r;
            }
          } catch { /* best-effort */ }
        }
        if (bismillahResp) parts.push(await bismillahResp.blob());
      }
    }

    for (let ayah = 1; ayah <= ayahCount; ayah++) {
      const url = getAudioUrl(reciterId, surahNumber, ayah);
      const cached = url ? await cache.match(url) : null;
      if (!cached) return null;
      parts.push(await cached.blob());
    }
    return new Blob(parts, { type: 'audio/mpeg' });
  } catch {
    return null;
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
      // Pre-cache range-player resources (timings JSON + full-surah MP3).
      await prefetchRangeResources(reciterId, surah, signal);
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
 * Cache name used by the runtime caching rule in vite.config.ts for
 * cdn.islamic.network audio. Workbox prefixes runtime caches by default,
 * but our config uses the explicit name without prefix-stripping; we
 * search both forms to be safe across plugin versions.
 */
const AUDIO_CACHE_NAMES = ['quran-audio-v1', 'workbox-runtime-quran-audio-v1'];

async function openAudioCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const keys = await caches.keys();
    const match = keys.find(
      (k) => AUDIO_CACHE_NAMES.includes(k) || k.includes('quran-audio')
    );
    if (match) return caches.open(match);
  } catch {}
  // Fall back to creating/opening the canonical name
  try {
    return await caches.open('quran-audio-v1');
  } catch {
    return null;
  }
}

/**
 * Count cached audio entries by reading Cache Storage directly from the page.
 */
export async function getCachedAudioFileCount(): Promise<number> {
  const cache = await openAudioCache();
  if (!cache) return 0;
  try {
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

/**
 * Drop cached audio (Cache Storage) and the manifest.
 */
export async function clearAllAudioCache(): Promise<void> {
  // Wipe manifest first so UI updates immediately
  try {
    const m = loadManifest();
    m.reciters = {};
    saveManifest(m);
  } catch {}

  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => AUDIO_CACHE_NAMES.includes(k) || k.includes('quran-audio'))
        .map((k) => caches.delete(k))
    );
  } catch {}
}

// MISHARY_RECITER_ID removed: the offline UI now derives the active
// reciter from QuranContext, and downloads work for all 9 catalog reciters.

/**
 * Helper used by the audio player path: returns true if the SW is
 * controlling the page (so cached responses can be served).
 */
export function isServiceWorkerActive(): boolean {
  return Boolean(navigator.serviceWorker?.controller);
}

/**
 * Wait up to `timeoutMs` for the service worker to control the page.
 * On first install the SW registers and activates but doesn't control
 * the already-loaded page until `clientsClaim` runs (set in vite.config.ts)
 * or the user reloads. This helper bridges that small gap so download
 * actions don't immediately fail with a "reload the live site" toast.
 */
export async function waitForServiceWorker(timeoutMs = 4000): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  if (navigator.serviceWorker.controller) return true;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      resolve(ok);
    };
    const onChange = () => {
      if (navigator.serviceWorker.controller) finish(true);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    navigator.serviceWorker.ready
      .then(() => {
        if (navigator.serviceWorker.controller) finish(true);
      })
      .catch(() => {});
    setTimeout(() => finish(Boolean(navigator.serviceWorker.controller)), timeoutMs);
  });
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

  // Pre-cache range-player resources (timings + full-surah MP3) so this
  // surah is fully usable offline in BOTH tap and range modes.
  await prefetchRangeResources(reciterId, surahNumber, signal);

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

/** Build reciterId → Map<surah, Set<ayah>> from cached URL list. */
function indexCachedUrls(urls: string[]): Map<string, Map<number, Set<number>>> {
  const byReciter = new Map<string, Map<number, Set<number>>>();
  for (const url of urls) {
    const reciterId = reciterIdFromQuranComUrl(url);
    if (!reciterId) continue;
    const parsed = parseQuranComAyahUrl(url);
    if (!parsed) continue;
    let bySurah = byReciter.get(reciterId);
    if (!bySurah) { bySurah = new Map(); byReciter.set(reciterId, bySurah); }
    let ayahs = bySurah.get(parsed.surah);
    if (!ayahs) { ayahs = new Set(); bySurah.set(parsed.surah, ayahs); }
    ayahs.add(parsed.ayah);
  }
  return byReciter;
}

/** Surahs whose every ayah appears in `cachedBySurah`. */
function fullyCachedSurahs(cachedBySurah: Map<number, Set<number>>): number[] {
  const result: number[] = [];
  for (let surah = 1; surah <= 114; surah++) {
    const ayahs = cachedBySurah.get(surah);
    if (!ayahs) continue;
    const expected = AYAH_COUNT_BY_SURAH[surah - 1] || 0;
    if (ayahs.size >= expected) result.push(surah);
  }
  return result;
}

/** Fetch the raw cached audio URL list directly from Cache Storage. */
async function fetchCachedAudioUrls(): Promise<string[]> {
  const cache = await openAudioCache();
  if (!cache) return [];
  try {
    const keys = await cache.keys();
    return keys.map((k) => k.url);
  } catch {
    return [];
  }
}

/**
 * Returns a Map of surahNumber → cached ayah count for the given reciter.
 * Surahs not present in the map have zero cached ayahs.
 */
export async function getPartialCacheCounts(
  reciterId: string
): Promise<Map<number, number>> {
  const counts = new Map<number, number>();
  const urls = await fetchCachedAudioUrls();
  if (urls.length === 0) return counts;

  const byReciter = indexCachedUrls(urls);
  const bySurah = byReciter.get(reciterId);
  if (!bySurah) return counts;

  bySurah.forEach((ayahs, surah) => {
    if (ayahs.size > 0) counts.set(surah, ayahs.size);
  });
  return counts;
}

/**
 * Reconcile the SW cache with the manifest.
 *
 * NOTE: This used to auto-mark any surah whose ayahs all happened to be
 * cached by the SW (typically as a side effect of the user playing the
 * surah). That surprised users who never opted into offline downloads, so
 * automatic marking is now disabled. The function is kept as a no-op so
 * existing callers (`startAutoCacheReconciliation`) compile and behave
 * predictably.
 *
 * Surahs are only added to the manifest via the explicit Settings download
 * flow (`downloadSurahAudio` / `downloadReciterAudio`).
 */
export async function reconcileAudioManifest(): Promise<number[]> {
  return [];
}

const updateCallbacks = new Set<() => void>();

/**
 * Previously polled Cache Storage and auto-marked any surah whose ayahs
 * had been transparently cached by the SW. That auto-promotion has been
 * removed (see `reconcileAudioManifest`), so this function now just
 * registers the optional `onUpdate` callback for symmetry — no polling
 * happens, no automatic surah promotion occurs.
 *
 * Surahs only enter the manifest through explicit Settings downloads.
 */
export function startAutoCacheReconciliation(onUpdate?: () => void): () => void {
  if (typeof window === 'undefined' || typeof caches === 'undefined') {
    return () => {};
  }
  if (onUpdate) updateCallbacks.add(onUpdate);
  return () => {
    if (onUpdate) updateCallbacks.delete(onUpdate);
  };
}
