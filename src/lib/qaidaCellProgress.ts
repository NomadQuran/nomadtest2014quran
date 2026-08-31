/**
 * Per-cell progress for the printed Qa'idah pages.
 *
 * The Qa'idah teaching apps track the book cell by cell: a learner reads a cell
 * with the teacher, then it is ticked off. This mirrors that — a flat set of
 * "read" cell keys plus a resume bookmark (last lesson and page opened), stored
 * locally so it survives reloads and works offline.
 */

const LEARNED_KEY = "qaida-cells-learned-v1";
const RESUME_KEY = "qaida-resume-v1";

export const QAIDA_PROGRESS_EVENT = "qaida-progress-changed";

type LearnedMap = Record<string, string>; // cell key -> ISO timestamp

const readLearned = (): LearnedMap => {
  try {
    return JSON.parse(localStorage.getItem(LEARNED_KEY) || "{}") as LearnedMap;
  } catch {
    return {};
  }
};

const writeLearned = (map: LearnedMap) => {
  try {
    localStorage.setItem(LEARNED_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(QAIDA_PROGRESS_EVENT));
};

export const isCellLearned = (key: string): boolean => !!readLearned()[key];

/** Marks or unmarks a cell as read; returns the new state. */
export function toggleCellLearned(key: string): boolean {
  const map = readLearned();
  const next = !map[key];
  if (next) map[key] = new Date().toISOString();
  else delete map[key];
  writeLearned(map);
  return next;
}

export function markCellsLearned(keys: string[]): void {
  const map = readLearned();
  const stamp = new Date().toISOString();
  for (const key of keys) map[key] = stamp;
  writeLearned(map);
}

export function learnedCount(keys: string[]): number {
  const map = readLearned();
  return keys.filter((k) => !!map[k]).length;
}

export function clearPageLearned(page: number): void {
  const map = readLearned();
  const prefix = `cell:${page}:`;
  for (const k of Object.keys(map)) if (k.startsWith(prefix)) delete map[k];
  writeLearned(map);
}

export function totalLearned(): number {
  return Object.keys(readLearned()).length;
}

// ── Resume bookmark ─────────────────────────────────────────────────────────

export interface QaidaResume {
  lessonId: number;
  page: number;
}

export function getResume(): QaidaResume | null {
  try {
    const raw = localStorage.getItem(RESUME_KEY);
    return raw ? (JSON.parse(raw) as QaidaResume) : null;
  } catch {
    return null;
  }
}

export function setResume(lessonId: number, page: number): void {
  try {
    localStorage.setItem(RESUME_KEY, JSON.stringify({ lessonId, page }));
  } catch {
    /* ignore */
  }
}
