/**
 * Saved results of a lesson plan's final review.
 *
 * Metadata (date, per-ayah marks) lives in localStorage so every screen can
 * read it instantly; the recording itself is a Blob in IndexedDB so it survives
 * reloads without touching the cloud (no upload, no extra storage cost).
 */

export type AyahMark = "pass" | "review";

/** Where an ayah sits inside the learner's own full-surah recording. */
export interface AyahTiming {
  start: number;
  end: number;
}

export interface FinalReviewResult {
  surahNumber: number;
  completedAt: string; // ISO timestamp
  durationSeconds: number;
  totalAyahs: number;
  marks: Record<number, AyahMark>;
  hasRecording: boolean;
  /** Captured while stepping through the recording; lets replay auto-advance. */
  ayahTimings?: Record<number, AyahTiming> | undefined;
}

/**
 * Which ayah is being recited at this point of the recording, or null.
 * Picks the latest ayah whose start is at or before this moment, so slightly
 * overlapping captures still resolve to the ayah the learner moved into.
 */
export const ayahAtTime = (
  timings: Record<number, AyahTiming> | undefined,
  seconds: number,
): number | null => {
  if (!timings) return null;
  let best: number | null = null;
  let bestStart = -Infinity;
  for (const [key, t] of Object.entries(timings)) {
    const n = Number(key);
    if (seconds < t.start) continue;
    if (t.start > bestStart || (t.start === bestStart && (best == null || n > best))) {
      best = n;
      bestStart = t.start;
    }
  }
  return best;
};

/** True when every ayah of the surah has a captured start/end. */
export const hasFullTimings = (result: FinalReviewResult | null | undefined): boolean => {
  if (!result?.ayahTimings) return false;
  for (let n = 1; n <= result.totalAyahs; n += 1) {
    if (!result.ayahTimings[n]) return false;
  }
  return result.totalAyahs > 0;
};

/**
 * After one ayah's audio was replaced by a take of a different length, keep the
 * map honest: the replaced ayah gets the new end, every later ayah shifts by the
 * difference, and earlier ayahs stay exactly where they were.
 */
export const retimeAfterReplace = (
  timings: Record<number, AyahTiming>,
  ayahNumber: number,
  newSegmentSeconds: number,
): Record<number, AyahTiming> => {
  const target = timings[ayahNumber];
  if (!target) return timings;
  const delta = newSegmentSeconds - (target.end - target.start);
  const out: Record<number, AyahTiming> = {};
  for (const [key, t] of Object.entries(timings)) {
    const n = Number(key);
    if (n < ayahNumber) {
      out[n] = t;
    } else if (n === ayahNumber) {
      out[n] = { start: t.start, end: t.start + newSegmentSeconds };
    } else {
      out[n] = { start: t.start + delta, end: t.end + delta };
    }
  }
  return out;
};


const META_KEY = "lesson-plan-reviews-v1";
const DB_NAME = "nomad-final-reviews";
const STORE = "recordings";

// ── metadata ────────────────────────────────────────────────────────────────

type MetaMap = Record<string, FinalReviewResult>;

const readMeta = (): MetaMap => {
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as MetaMap) : {};
  } catch {
    return {};
  }
};

const writeMeta = (map: MetaMap) => {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(map));
  } catch {
    /* storage full — the review still works, it just isn't remembered */
  }
};

/** Key is the surah number, or "surah:from-to" for a daily-plan range review. */
export type ReviewKey = number | string;

export const getReviewResult = (surahNumber: ReviewKey): FinalReviewResult | null =>
  readMeta()[String(surahNumber)] ?? null;

export const listReviewResults = (): FinalReviewResult[] =>
  Object.entries(readMeta())
    .filter(([k]) => !k.includes(":"))
    .map(([, v]) => v)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

// ── recording blob ──────────────────────────────────────────────────────────

const openDb = (): Promise<IDBDatabase | null> =>
  new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

const putBlob = async (surahNumber: ReviewKey, blob: Blob): Promise<boolean> => {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, String(surahNumber));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
};

export const loadReviewRecording = async (surahNumber: ReviewKey): Promise<Blob | null> => {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(String(surahNumber));
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => resolve(null);
  });
};

const deleteBlob = async (surahNumber: ReviewKey): Promise<void> => {
  const db = await openDb();
  if (!db) return;
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(String(surahNumber));
};

// ── saving / clearing ───────────────────────────────────────────────────────

export const saveReviewResult = async (
  result: Omit<FinalReviewResult, "hasRecording">,
  recording: Blob | null,
  key: ReviewKey = result.surahNumber,
): Promise<FinalReviewResult> => {
  let stored = false;
  if (recording) {
    void requestPersistentStorage();
    stored = await putBlob(key, recording);
  }
  const map = readMeta();
  const saved: FinalReviewResult = { ...result, hasRecording: stored };
  map[String(key)] = saved;
  writeMeta(map);
  return saved;
};

/**
 * Asks the browser to keep this app's saved recordings even when the phone runs
 * low on space. It cannot survive the user clearing browser data by hand — for
 * that the recording has to be exported to the phone's own files.
 */
export const requestPersistentStorage = async (): Promise<boolean> => {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
};


export const clearReviewResult = async (surahNumber: ReviewKey): Promise<void> => {
  const map = readMeta();
  delete map[String(surahNumber)];
  writeMeta(map);
  await deleteBlob(surahNumber);
};

/**
 * Keeps the full-surah recording but wipes every ayah mark and captured
 * timing, so the learner can re-mark the whole surah in one pass without
 * having to record again.
 */
export const resetReviewMarks = (surahNumber: ReviewKey): void => {
  const map = readMeta();
  const existing = map[String(surahNumber)];
  if (!existing) return;
  map[String(surahNumber)] = { ...existing, marks: {}, ayahTimings: undefined };
  writeMeta(map);
};

/** Counts for a saved review. */
export const reviewCounts = (result: FinalReviewResult) => {
  const values = Object.values(result.marks);
  const pass = values.filter((v) => v === "pass").length;
  const review = values.filter((v) => v === "review").length;
  return { pass, review, unmarked: Math.max(0, result.totalAyahs - pass - review) };
};
