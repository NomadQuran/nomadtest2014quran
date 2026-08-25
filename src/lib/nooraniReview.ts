/**
 * Weak-item review queue for the Noorani course.
 *
 * Every drill answer is recorded per item (a letter, a mark, a tajweed rule).
 * Wrong answers drop the item's level, correct answers raise it, and the next
 * due time follows the same 10-level interval scale the rest of the app uses
 * for spaced repetition.
 */

const STORAGE_KEY = "noorani-review-v1";

/** Hours until the next review, indexed by level (matches QuranContext). */
export const REVIEW_INTERVAL_HOURS = [0, 4, 8, 24, 48, 72, 120, 168, 336, 504, 720];

export interface ReviewItem {
  /** e.g. "letter:ب" or "rule:ikhfa-haqiqi". */
  key: string;
  label: string;
  lessonId: number;
  level: number;
  correct: number;
  wrong: number;
  lastSeen: string;
  dueAt: string;
}

export type ReviewMap = Record<string, ReviewItem>;

const now = () => new Date();

export function loadReview(): ReviewMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ReviewMap) : {};
  } catch {
    return {};
  }
}

function persist(map: ReviewMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage full / private mode — reviews stay in memory for this session */
  }
  window.dispatchEvent(new CustomEvent("noorani-review-changed"));
}

function nextDue(level: number): string {
  const hours = REVIEW_INTERVAL_HOURS[Math.min(Math.max(level, 0), 10)] ?? 4;
  return new Date(now().getTime() + hours * 3600 * 1000).toISOString();
}

/** Records one drill answer and returns the updated item. */
export function recordReviewAnswer(input: {
  key: string;
  label: string;
  lessonId: number;
  correct: boolean;
}): ReviewItem {
  const map = loadReview();
  const existing = map[input.key];
  const level = input.correct
    ? Math.min((existing?.level ?? 0) + 1, 10)
    : Math.max((existing?.level ?? 1) - 2, 0);

  const item: ReviewItem = {
    key: input.key,
    label: input.label,
    lessonId: input.lessonId,
    level,
    correct: (existing?.correct ?? 0) + (input.correct ? 1 : 0),
    wrong: (existing?.wrong ?? 0) + (input.correct ? 0 : 1),
    lastSeen: now().toISOString(),
    dueAt: nextDue(level),
  };

  map[input.key] = item;
  persist(map);
  return item;
}

/** Items that are due now, weakest (most-missed, lowest level) first. */
export function getDueReviewItems(limit = 20): ReviewItem[] {
  const t = now().getTime();
  return Object.values(loadReview())
    .filter((i) => i.level < 10 && new Date(i.dueAt).getTime() <= t)
    .sort((a, b) => a.level - b.level || b.wrong - a.wrong)
    .slice(0, limit);
}

export function getWeakItems(limit = 20): ReviewItem[] {
  return Object.values(loadReview())
    .filter((i) => i.wrong > 0 && i.level < 8)
    .sort((a, b) => b.wrong - a.wrong || a.level - b.level)
    .slice(0, limit);
}

export function reviewStats() {
  const items = Object.values(loadReview());
  return {
    tracked: items.length,
    mastered: items.filter((i) => i.level >= 8).length,
    due: getDueReviewItems(999).length,
  };
}

export function clearReview() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent("noorani-review-changed"));
}

/** Serialisable snapshot for cloud sync. */
export function exportReview(): ReviewMap {
  return loadReview();
}

export function importReview(remote: ReviewMap) {
  const local = loadReview();
  const merged: ReviewMap = { ...remote };
  for (const [key, item] of Object.entries(local)) {
    const other = remote[key];
    if (!other || new Date(item.lastSeen) > new Date(other.lastSeen)) merged[key] = item;
  }
  persist(merged);
}
