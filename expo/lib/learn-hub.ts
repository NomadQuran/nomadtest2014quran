/**
 * Exact 1:1 port of:
 * - src/data/juzStarts.ts
 * - src/lib/learnHub.ts
 * - src/lib/recentLessonSurah.ts
 * - memorization_progress loading with next_review from src/hooks/useCloudSync.ts
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import { getSupabaseUserId, QURAN_PROGRESS_KEY } from "@/lib/home-sync";
import { buildPlanDays, type LessonPlan, type PlanDay } from "@/lib/lesson-plans";
import { supabase } from "@/integrations/supabase/client";
import { surahByNumber, surahs } from "@/lib/surahs";

const RECENT_LESSON_SURAH_KEY = "lesson-plan-recent-surah-v1";

/** Warm cream paper tokens copied verbatim from .learn-paper in src/styles.css */
export const LEARN_PAPER_COLORS = {
  background: "#f7f2e9", // hsl(40 45% 94%)
  foreground: "#191714", // hsl(36 11% 9%)
  card: "#faf7f0", // hsl(42 50% 96%)
  primary: "#708b6f", // hsl(118 11% 49%)
  primarySoftBg: "rgba(112, 139, 111, 0.15)",
  primarySoftBorder: "rgba(112, 139, 111, 0.40)",
  primaryBadgeBg: "rgba(112, 139, 111, 0.10)",
  primaryJuzFill: "rgba(112, 139, 111, 0.28)",
  primaryForeground: "#fbf8f4", // hsl(40 45% 97%)
  muted: "#ede8de", // hsl(40 30% 90%)
  mutedForeground: "#696259", // hsl(34 8% 38%)
  border: "#e5ded2", // hsl(40 26% 86%)
} as const;

export interface JuzStart {
  juz: number; // 1..30
  surah: number; // 1..114
  ayah: number; // 1-indexed
}

export const JUZ_STARTS: JuzStart[] = [
  { juz: 1, surah: 1, ayah: 1 },
  { juz: 2, surah: 2, ayah: 142 },
  { juz: 3, surah: 2, ayah: 253 },
  { juz: 4, surah: 3, ayah: 93 },
  { juz: 5, surah: 4, ayah: 24 },
  { juz: 6, surah: 4, ayah: 148 },
  { juz: 7, surah: 5, ayah: 82 },
  { juz: 8, surah: 6, ayah: 111 },
  { juz: 9, surah: 7, ayah: 88 },
  { juz: 10, surah: 8, ayah: 41 },
  { juz: 11, surah: 9, ayah: 93 },
  { juz: 12, surah: 11, ayah: 6 },
  { juz: 13, surah: 12, ayah: 53 },
  { juz: 14, surah: 15, ayah: 1 },
  { juz: 15, surah: 17, ayah: 1 },
  { juz: 16, surah: 18, ayah: 75 },
  { juz: 17, surah: 21, ayah: 1 },
  { juz: 18, surah: 23, ayah: 1 },
  { juz: 19, surah: 25, ayah: 21 },
  { juz: 20, surah: 27, ayah: 56 },
  { juz: 21, surah: 29, ayah: 46 },
  { juz: 22, surah: 33, ayah: 31 },
  { juz: 23, surah: 36, ayah: 28 },
  { juz: 24, surah: 39, ayah: 32 },
  { juz: 25, surah: 41, ayah: 47 },
  { juz: 26, surah: 46, ayah: 1 },
  { juz: 27, surah: 51, ayah: 31 },
  { juz: 28, surah: 58, ayah: 1 },
  { juz: 29, surah: 67, ayah: 1 },
  { juz: 30, surah: 78, ayah: 1 },
];

export interface LearnProgressItem {
  surahNumber: number;
  ayahNumber: number;
  level: number;
  lastReviewed?: string;
  nextReview?: string;
}

export interface TodayPlan {
  plan: LessonPlan;
  days: PlanDay[];
  /** The first day not yet ticked off. */
  next: PlanDay;
}

/**
 * The one plan Today shows: the surah the learner opened last if it still has
 * days left, otherwise the unfinished plan that was started most recently.
 */
export function pickTodayPlan(plans: LessonPlan[], recentSurah: number | null): TodayPlan | null {
  const open: TodayPlan[] = [];
  for (const plan of plans) {
    if (!surahByNumber(plan.surahNumber)) continue;
    const days = buildPlanDays(plan);
    const next = days.find((d) => !d.completed);
    if (next) open.push({ plan, days, next });
  }
  if (!open.length) return null;
  const recent = open.find((p) => p.plan.surahNumber === recentSurah);
  if (recent) return recent;
  return (
    open.sort(
      (a, b) =>
        b.plan.startDate.localeCompare(a.plan.startDate) || a.plan.surahNumber - b.plan.surahNumber,
    )[0] ?? null
  );
}

/** Juz (1–30) that holds a verse. */
export function juzOfAyah(surah: number, ayah: number): number {
  let juz = 1;
  for (const start of JUZ_STARTS) {
    if (start.surah < surah || (start.surah === surah && start.ayah <= ayah)) juz = start.juz;
    else break;
  }
  return juz;
}

let juzTotals: number[] | null = null;

/** Number of ayahs in each juz, index 0 = juz 1. */
export function juzAyahTotals(): number[] {
  if (juzTotals) return juzTotals;
  const totals = new Array<number>(30).fill(0);
  for (const s of surahs) {
    for (let a = 1; a <= s.ayahs; a++) totals[juzOfAyah(s.number, a) - 1]! += 1;
  }
  juzTotals = totals;
  return totals;
}

export interface JuzProgress {
  juz: number;
  learned: number;
  total: number;
}

/** Learned ayahs (level 1 or above) counted per juz. */
export function juzProgress(
  progress: { surahNumber: number; ayahNumber: number; level: number }[],
): JuzProgress[] {
  const learned = new Array<number>(30).fill(0);
  const seen = new Set<string>();
  for (const p of progress) {
    if (p.level < 1 || p.surahNumber < 1 || p.surahNumber > 114) continue;
    const key = `${p.surahNumber}:${p.ayahNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    learned[juzOfAyah(p.surahNumber, p.ayahNumber) - 1]! += 1;
  }
  return juzAyahTotals().map((total, i) => ({ juz: i + 1, learned: learned[i]!, total }));
}

export async function getRecentLessonSurah(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_LESSON_SURAH_KEY);
    const n = Number(raw);
    return n >= 1 && n <= 114 ? n : null;
  } catch {
    return null;
  }
}

export async function setRecentLessonSurah(surahNumber: number): Promise<void> {
  if (!(surahNumber >= 1 && surahNumber <= 114)) return;
  try {
    await AsyncStorage.setItem(RECENT_LESSON_SURAH_KEY, String(surahNumber));
  } catch {
    // ignore storage errors
  }
}

function getSafeSupabase() {
  try {
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      return null;
    }
    return supabase;
  } catch {
    return null;
  }
}

/** Load memorization progress including next_review so Revise/Today due counts stay 1:1 with web. */
export async function loadLearnProgress(): Promise<LearnProgressItem[]> {
  let local: LearnProgressItem[] = [];
  try {
    const raw = await AsyncStorage.getItem(QURAN_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        local = parsed.filter(
          (x): x is LearnProgressItem =>
            typeof x === "object" &&
            x !== null &&
            typeof (x as LearnProgressItem).surahNumber === "number" &&
            typeof (x as LearnProgressItem).ayahNumber === "number" &&
            typeof (x as LearnProgressItem).level === "number",
        );
      }
    }
  } catch {
    local = [];
  }

  const client = getSafeSupabase();
  if (!client) return local;
  const userId = await getSupabaseUserId();
  if (!userId) return local;

  try {
    const { data, error } = await client
      .from("memorization_progress")
      .select("surah_number, ayah_number, level, last_reviewed, next_review")
      .eq("user_id", userId);

    if (error || !Array.isArray(data)) return local;

    const cloud: LearnProgressItem[] = data.map((row: Record<string, unknown>) => ({
      surahNumber: Number(row["surah_number"]),
      ayahNumber: Number(row["ayah_number"]),
      level: Number(row["level"]),
      lastReviewed: typeof row["last_reviewed"] === "string" ? row["last_reviewed"] : undefined,
      nextReview: typeof row["next_review"] === "string" ? row["next_review"] : undefined,
    }));

    const merged = new Map<string, LearnProgressItem>();
    for (const p of local) {
      merged.set(`${p.surahNumber}-${p.ayahNumber}`, p);
    }
    for (const p of cloud) {
      const key = `${p.surahNumber}-${p.ayahNumber}`;
      const existing = merged.get(key);
      if (!existing || p.level >= existing.level) {
        merged.set(key, p);
      }
    }
    const result = Array.from(merged.values());
    await AsyncStorage.setItem(QURAN_PROGRESS_KEY, JSON.stringify(result));
    return result;
  } catch (err) {
    console.error("Error loading learn progress from cloud:", err);
    return local;
  }
}
