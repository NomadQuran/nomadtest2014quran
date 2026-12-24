/**
 * Surah Timeline Builder — provides accurate per-ayah timing for the
 * Surah-File Stream player.
 *
 * The full-surah MP3 we stream from islamic.network has no embedded
 * per-ayah markers, so to highlight the correct ayah we need to know
 * each ayah's duration. We obtain durations by loading each ayah's
 * individual MP3 with `preload="metadata"` (a tiny ~few-KB request
 * per file, often already in the SW cache from prior playback or
 * offline downloads).
 *
 * Timelines are immutable per (reciter, surah) pair, so we cache them
 * in localStorage indefinitely. After the first surah play, ayah
 * highlighting is instant and accurate.
 */
import { getAudioUrl } from '@/data/reciters';

const CACHE_PREFIX = 'surah-timeline-v1:';
const CONCURRENCY = 4;

export interface SurahTimeline {
  /** Cumulative offsets in seconds. offsets[i] = start time of ayah (i+1). Length = numberOfAyahs + 1 (last = total duration). */
  offsets: number[];
  /** True once every ayah's duration has been measured. */
  complete: boolean;
}

const memCache = new Map<string, SurahTimeline>();

const cacheKey = (reciterId: string, surahNumber: number) =>
  `${CACHE_PREFIX}${reciterId}:${surahNumber}`;

const loadFromStorage = (reciterId: string, surahNumber: number): SurahTimeline | null => {
  try {
    const raw = localStorage.getItem(cacheKey(reciterId, surahNumber));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.offsets) && parsed.complete) {
      return { offsets: parsed.offsets, complete: true };
    }
  } catch {}
  return null;
};

const saveToStorage = (reciterId: string, surahNumber: number, timeline: SurahTimeline): void => {
  try {
    localStorage.setItem(
      cacheKey(reciterId, surahNumber),
      JSON.stringify({ offsets: timeline.offsets, complete: timeline.complete })
    );
  } catch {}
};

const probeDuration = (url: string): Promise<number> =>
  new Promise((resolve) => {
    const a = new Audio();
    a.preload = 'metadata';
    let done = false;
    const finish = (val: number) => {
      if (done) return;
      done = true;
      a.removeAttribute('src');
      try { a.load(); } catch {}
      resolve(val);
    };
    a.addEventListener('loadedmetadata', () => {
      finish(Number.isFinite(a.duration) ? a.duration : 0);
    });
    a.addEventListener('error', () => finish(0));
    // Safety timeout — 10s max per ayah probe
    setTimeout(() => finish(0), 10_000);
    a.src = url;
  });

/**
 * Get a (possibly partial) timeline for a surah. Returns immediately
 * with cached data if available; otherwise begins building one in the
 * background and resolves when complete.
 *
 * The `onProgress` callback fires after each ayah's duration is known,
 * so the caller can refine its current-ayah estimate in real time.
 */
export async function buildSurahTimeline(
  reciterId: string,
  surahNumber: number,
  numberOfAyahs: number,
  onProgress?: (timeline: SurahTimeline) => void
): Promise<SurahTimeline> {
  const key = cacheKey(reciterId, surahNumber);

  // 1. Memory cache
  if (memCache.has(key)) {
    const cached = memCache.get(key)!;
    onProgress?.(cached);
    return cached;
  }

  // 2. localStorage cache
  const stored = loadFromStorage(reciterId, surahNumber);
  if (stored && stored.offsets.length === numberOfAyahs + 1) {
    memCache.set(key, stored);
    onProgress?.(stored);
    return stored;
  }

  // 3. Build fresh
  const durations = new Array<number>(numberOfAyahs).fill(0);
  let nextIndex = 0;
  let inFlight = 0;

  const buildPartial = (): SurahTimeline => {
    const offsets = [0];
    let cum = 0;
    for (let i = 0; i < numberOfAyahs; i++) {
      cum += durations[i]!;
      offsets.push(cum);
    }
    return { offsets, complete: durations.every((d) => d > 0) };
  };

  return new Promise((resolve) => {
    const launchNext = () => {
      while (inFlight < CONCURRENCY && nextIndex < numberOfAyahs) {
        const idx = nextIndex++;
        inFlight++;
        const url = getAudioUrl(reciterId, surahNumber, idx + 1);
        probeDuration(url).then((d) => {
          durations[idx] = d || 0;
          inFlight--;
          const partial = buildPartial();
          memCache.set(key, partial);
          onProgress?.(partial);
          if (nextIndex >= numberOfAyahs && inFlight === 0) {
            const final = buildPartial();
            // Only persist if every ayah got a real duration
            if (final.complete) saveToStorage(reciterId, surahNumber, final);
            resolve(final);
          } else {
            launchNext();
          }
        });
      }
    };
    launchNext();
  });
}

/**
 * Map currentTime to ayah number using a built (or partial) timeline.
 * Returns 1-based ayah index, clamped to [1, numberOfAyahs].
 */
export function ayahFromTimeline(
  timeline: SurahTimeline,
  currentTime: number,
  numberOfAyahs: number
): number {
  const offsets = timeline.offsets;
  if (!offsets || offsets.length < 2) return 1;
  // Binary search for the largest offset <= currentTime
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid]! <= currentTime) lo = mid;
    else hi = mid - 1;
  }
  // lo is the index whose offset <= currentTime → ayah number is lo + 1
  return Math.min(Math.max(1, lo + 1), numberOfAyahs);
}

/**
 * Inverse — map an ayah number to its start time in seconds.
 */
export function timeFromAyah(
  timeline: SurahTimeline,
  ayahNumber: number
): number {
  const offsets = timeline.offsets;
  if (!offsets || offsets.length < 2) return 0;
  const idx = Math.max(0, Math.min(ayahNumber - 1, offsets.length - 2));
  return offsets[idx]!;
}
