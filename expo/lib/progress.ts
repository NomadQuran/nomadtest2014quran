/**
 * Local-first progress, streaks, and reading history store for Expo.
 * - Persists immediately in AsyncStorage (works signed out & offline).
 * - Non-blocking max-merge sync with /api/public/progress when signed in.
 * - Pure helpers compute streaks, 14-day bars, 8-week heatmap, and grouped history.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { fetchRemoteProgress, pushRemoteProgress, type RemoteDailyStat } from "./progress-api";
import { surahByNumber } from "./surahs";

export type DailyStat = RemoteDailyStat;

export type HistoryKind = "read" | "memorized" | "plan_day";

export type HistoryEntry = {
  id: string;
  kind: HistoryKind;
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
  pageNumber?: number;
  /** ISO timestamp string */
  timestamp: string;
};

export type DailyBarBucket = {
  date: string;
  label: string;
  reviews: number;
  ayahsLearned: number;
  total: number;
};

export type HeatmapCell = {
  date: string;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
};

export type HistoryGroup = {
  date: string;
  label: string;
  items: HistoryEntry[];
};

type ProgressState = {
  dailyStats: DailyStat[];
  history: HistoryEntry[];
  xp: number;
  level: number;
  storedBestStreak: number;
  ready: boolean;
  syncing: boolean;
  dirty: boolean;
  online: boolean;
};

const DAILY_KEY = "nomad.progress.daily.v1";
const HISTORY_KEY = "nomad.progress.history.v1";
const META_KEY = "nomad.progress.meta.v1";
const MAX_HISTORY = 50;

let activeUserId: string | null = null;
let state: ProgressState = {
  dailyStats: [],
  history: [],
  xp: 0,
  level: 1,
  storedBestStreak: 0,
  ready: false,
  syncing: false,
  dirty: false,
  online: true,
};
let persistTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function set(patch: Partial<ProgressState>) {
  state = { ...state, ...patch };
  emit();
}

export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDaysUTC(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function isActiveDay(stat: DailyStat | undefined): boolean {
  return !!stat && (stat.reviews > 0 || stat.ayahsLearned > 0);
}

/** Max-merge two daily_stats arrays per calendar date so offline progress never drops. */
export function mergeDailyStats(a: readonly DailyStat[], b: readonly DailyStat[]): DailyStat[] {
  const byDate = new Map<string, DailyStat>();
  const ingest = (list: readonly DailyStat[]) => {
    for (const row of list) {
      if (!row || typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
      const reviews = Math.max(0, Math.round(row.reviews || 0));
      const correct = Math.min(reviews, Math.max(0, Math.round(row.correct || 0)));
      const ayahsLearned = Math.max(0, Math.round(row.ayahsLearned || 0));
      const prev = byDate.get(row.date);
      if (!prev) {
        byDate.set(row.date, { date: row.date, reviews, correct, ayahsLearned });
      } else {
        const mergedReviews = Math.max(prev.reviews, reviews);
        byDate.set(row.date, {
          date: row.date,
          reviews: mergedReviews,
          correct: Math.min(mergedReviews, Math.max(prev.correct, correct)),
          ayahsLearned: Math.max(prev.ayahsLearned, ayahsLearned),
        });
      }
    }
  };
  ingest(a);
  ingest(b);
  return Array.from(byDate.values()).sort((x, y) => x.date.localeCompare(y.date));
}

/** Current consecutive-day streak ending today (or yesterday if today is still open). */
export function computeCurrentStreak(stats: readonly DailyStat[], todayIso: string = todayISO()): number {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  let cursor = todayIso;
  if (!isActiveDay(byDate.get(cursor))) {
    cursor = addDaysUTC(todayIso, -1);
    if (!isActiveDay(byDate.get(cursor))) return 0;
  }
  let streak = 0;
  while (isActiveDay(byDate.get(cursor))) {
    streak += 1;
    cursor = addDaysUTC(cursor, -1);
  }
  return streak;
}

/** Longest consecutive run of active days in recorded history. */
export function computeBestStreak(stats: readonly DailyStat[], storedBest = 0): number {
  const activeDates = Array.from(new Set(stats.filter(isActiveDay).map((s) => s.date))).sort();
  if (activeDates.length === 0) return Math.max(0, storedBest);
  let best = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const prev = new Date(`${activeDates[i - 1]!}T00:00:00Z`).getTime();
    const curr = new Date(`${activeDates[i]!}T00:00:00Z`).getTime();
    const diff = Math.round((curr - prev) / 86_400_000);
    if (diff === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diff > 1) {
      run = 1;
    }
  }
  return Math.max(best, storedBest);
}

/** Build the last 14 days of activity bars (oldest -> newest). */
export function buildDailyBars(stats: readonly DailyStat[], todayIso: string = todayISO()): DailyBarBucket[] {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const out: DailyBarBucket[] = [];
  for (let offset = 13; offset >= 0; offset--) {
    const date = addDaysUTC(todayIso, -offset);
    const stat = byDate.get(date);
    const reviews = stat?.reviews ?? 0;
    const ayahsLearned = stat?.ayahsLearned ?? 0;
    const d = new Date(`${date}T00:00:00Z`);
    const label = d.toLocaleDateString(undefined, { weekday: "narrow", timeZone: "UTC" });
    out.push({ date, label, reviews, ayahsLearned, total: reviews + ayahsLearned });
  }
  return out;
}

/** Build an 8-week (56-day) heatmap matrix as 8 columns of 7 days (oldest -> newest). */
export function buildHeatmapWeeks(stats: readonly DailyStat[], todayIso: string = todayISO()): HeatmapCell[][] {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const totals: { date: string; total: number }[] = [];
  let maxTotal = 0;
  for (let offset = 55; offset >= 0; offset--) {
    const date = addDaysUTC(todayIso, -offset);
    const s = byDate.get(date);
    const total = (s?.reviews ?? 0) + (s?.ayahsLearned ?? 0);
    if (total > maxTotal) maxTotal = total;
    totals.push({ date, total });
  }
  const toLevel = (total: number): 0 | 1 | 2 | 3 | 4 => {
    if (total <= 0) return 0;
    if (maxTotal <= 4) return Math.min(4, total) as 1 | 2 | 3 | 4;
    const ratio = total / maxTotal;
    if (ratio >= 0.75) return 4;
    if (ratio >= 0.5) return 3;
    if (ratio >= 0.25) return 2;
    return 1;
  };
  const weeks: HeatmapCell[][] = [];
  for (let w = 0; w < 8; w++) {
    weeks.push(
      totals.slice(w * 7, w * 7 + 7).map((item) => ({
        date: item.date,
        total: item.total,
        level: toLevel(item.total),
      })),
    );
  }
  return weeks;
}

/** Coalesce a new history entry into the list so scrolling within the same surah/day stays tidy. */
export function appendHistoryEntry(list: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const day = entry.timestamp.slice(0, 10);
  if (entry.kind === "read") {
    const idx = list.findIndex(
      (item) =>
        item.kind === "read" &&
        item.surahNumber === entry.surahNumber &&
        item.timestamp.slice(0, 10) === day,
    );
    if (idx >= 0) {
      const existing = list[idx]!;
      const merged: HistoryEntry = {
        ...existing,
        fromAyah: Math.min(existing.fromAyah, entry.fromAyah),
        toAyah: Math.max(existing.toAyah, entry.toAyah),
        pageNumber: entry.pageNumber ?? existing.pageNumber,
        timestamp: entry.timestamp,
      };
      const rest = list.filter((_, i) => i !== idx);
      return [merged, ...rest].slice(0, MAX_HISTORY);
    }
  }
  return [entry, ...list].slice(0, MAX_HISTORY);
}

/** Group history entries by calendar day with human labels. */
export function groupHistoryByDay(list: readonly HistoryEntry[], todayIso: string = todayISO()): HistoryGroup[] {
  const yesterdayIso = addDaysUTC(todayIso, -1);
  const buckets = new Map<string, HistoryEntry[]>();
  for (const item of list) {
    const date = item.timestamp.slice(0, 10);
    const arr = buckets.get(date);
    if (arr) arr.push(item);
    else buckets.set(date, [item]);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => {
      let label = date;
      if (date === todayIso) label = "Today";
      else if (date === yesterdayIso) label = "Yesterday";
      else {
        const d = new Date(`${date}T00:00:00Z`);
        if (!Number.isNaN(d.getTime())) {
          label = d.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });
        }
      }
      return {
        date,
        label,
        items: [...items].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
      };
    });
}

function persist(immediate: boolean) {
  const flush = () => {
    void AsyncStorage.setItem(DAILY_KEY, JSON.stringify(state.dailyStats)).catch(() => undefined);
    void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(state.history)).catch(() => undefined);
    void AsyncStorage.setItem(
      META_KEY,
      JSON.stringify({
        xp: state.xp,
        level: state.level,
        storedBestStreak: state.storedBestStreak,
        dirty: state.dirty,
      }),
    ).catch(() => undefined);
  };
  if (persistTimer) clearTimeout(persistTimer);
  if (immediate) flush();
  else persistTimer = setTimeout(flush, 350);
}

function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const surahNumber = Number(r.surahNumber);
    const info = surahByNumber(surahNumber);
    if (!info) continue;
    const kind = r.kind === "memorized" || r.kind === "plan_day" ? r.kind : "read";
    const fromAyah = Math.min(info.ayahs, Math.max(1, Math.round(Number(r.fromAyah) || 1)));
    const toAyah = Math.min(info.ayahs, Math.max(fromAyah, Math.round(Number(r.toAyah) || fromAyah)));
    const timestamp = typeof r.timestamp === "string" ? r.timestamp : new Date().toISOString();
    const id = typeof r.id === "string" && r.id ? r.id : `${kind}-${surahNumber}-${timestamp}`;
    const pageNumber =
      typeof r.pageNumber === "number" && r.pageNumber >= 1 && r.pageNumber <= 604
        ? Math.round(r.pageNumber)
        : undefined;
    out.push({ id, kind, surahNumber, fromAyah, toAyah, ...(pageNumber ? { pageNumber } : {}), timestamp });
  }
  return out.slice(0, MAX_HISTORY);
}

export const progressReady: Promise<void> = (async () => {
  try {
    const [dailyRaw, historyRaw, metaRaw] = await Promise.all([
      AsyncStorage.getItem(DAILY_KEY),
      AsyncStorage.getItem(HISTORY_KEY),
      AsyncStorage.getItem(META_KEY),
    ]);
    const dailyStats = dailyRaw ? mergeDailyStats([], JSON.parse(dailyRaw) as DailyStat[]) : [];
    const history = historyRaw ? sanitizeHistory(JSON.parse(historyRaw)) : [];
    let xp = 0;
    let level = 1;
    let storedBestStreak = 0;
    let dirty = false;
    if (metaRaw) {
      const m = JSON.parse(metaRaw) as Record<string, unknown>;
      xp = Math.max(0, Math.round(Number(m.xp) || 0));
      level = Math.max(1, Math.round(Number(m.level) || 1));
      storedBestStreak = Math.max(0, Math.round(Number(m.storedBestStreak) || 0));
      dirty = Boolean(m.dirty);
    }
    set({
      dailyStats: mergeDailyStats(dailyStats, state.dailyStats),
      history: state.history.length > 0 ? [...state.history, ...history].slice(0, MAX_HISTORY) : history,
      xp: Math.max(xp, state.xp),
      level: Math.max(level, state.level),
      storedBestStreak: Math.max(storedBestStreak, state.storedBestStreak),
      dirty: dirty || state.dirty,
      ready: true,
    });
  } catch {
    set({ ready: true });
  }
})();

export function setProgressUser(userId: string | null) {
  activeUserId = userId;
  if (userId) void syncProgress();
}

/** Log a reading milestone (coalesced per surah/day). */
export function recordReadingActivity(surahNumber: number, ayah: number, pageNumber?: number) {
  const info = surahByNumber(surahNumber);
  if (!info) return;
  const safeAyah = Math.min(info.ayahs, Math.max(1, Math.round(ayah)));
  const timestamp = new Date().toISOString();
  const entry: HistoryEntry = {
    id: `read-${surahNumber}-${Date.now()}`,
    kind: "read",
    surahNumber,
    fromAyah: safeAyah,
    toAyah: safeAyah,
    ...(pageNumber && pageNumber >= 1 && pageNumber <= 604 ? { pageNumber: Math.round(pageNumber) } : {}),
    timestamp,
  };
  set({ history: appendHistoryEntry(state.history, entry) });
  persist(false);
}

/** Log completed memorization or plan-day activity into today's streak bucket + history. */
export function recordMemorizationActivity(
  surahNumber: number,
  fromAyah: number,
  toAyah: number,
  options?: { reviews?: number; correct?: number; kind?: "memorized" | "plan_day" },
) {
  const info = surahByNumber(surahNumber);
  if (!info) return;
  const safeFrom = Math.min(info.ayahs, Math.max(1, Math.round(fromAyah)));
  const safeTo = Math.min(info.ayahs, Math.max(safeFrom, Math.round(toAyah)));
  const ayahsCount = safeTo - safeFrom + 1;
  const reviewsDelta = Math.max(1, Math.round(options?.reviews ?? ayahsCount));
  const correctDelta = Math.min(reviewsDelta, Math.max(0, Math.round(options?.correct ?? reviewsDelta)));
  const today = todayISO();

  const existing = state.dailyStats.find((s) => s.date === today);
  const updatedToday: DailyStat = existing
    ? {
        date: today,
        reviews: existing.reviews + reviewsDelta,
        correct: existing.correct + correctDelta,
        ayahsLearned: existing.ayahsLearned + ayahsCount,
      }
    : {
        date: today,
        reviews: reviewsDelta,
        correct: correctDelta,
        ayahsLearned: ayahsCount,
      };

  const dailyStats = mergeDailyStats(
    state.dailyStats.filter((s) => s.date !== today),
    [updatedToday],
  );
  const storedBestStreak = computeBestStreak(dailyStats, state.storedBestStreak);
  const entry: HistoryEntry = {
    id: `${options?.kind ?? "memorized"}-${surahNumber}-${Date.now()}`,
    kind: options?.kind ?? "memorized",
    surahNumber,
    fromAyah: safeFrom,
    toAyah: safeTo,
    timestamp: new Date().toISOString(),
  };
  set({
    dailyStats,
    storedBestStreak,
    history: appendHistoryEntry(state.history, entry),
    dirty: true,
  });
  persist(true);
  if (activeUserId) void syncProgress();
}

export async function syncProgress(): Promise<void> {
  await progressReady;
  if (!activeUserId || state.syncing) return;
  set({ syncing: true });
  try {
    const lastActive = [...state.dailyStats]
      .filter(isActiveDay)
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? null;
    const remote = state.dirty || state.dailyStats.length > 0
      ? await pushRemoteProgress({
          dailyStats: state.dailyStats,
          bestStreak: computeBestStreak(state.dailyStats, state.storedBestStreak),
          lastReviewDate: lastActive,
        })
      : await fetchRemoteProgress();

    if (remote) {
      const merged = mergeDailyStats(state.dailyStats, remote.dailyStats);
      const storedBestStreak = computeBestStreak(
        merged,
        Math.max(state.storedBestStreak, remote.reviewStats.bestStreak),
      );
      set({
        dailyStats: merged,
        storedBestStreak,
        xp: remote.xp,
        level: remote.level,
        dirty: false,
        online: true,
        syncing: false,
      });
      persist(true);
    } else {
      set({ syncing: false });
    }
  } catch {
    set({ online: false, syncing: false });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useProgress() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
