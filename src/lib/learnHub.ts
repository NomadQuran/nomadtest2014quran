/**
 * Pure helpers for the Learn hub (Today and Journey).
 */
import { JUZ_STARTS } from "@/data/juzStarts";
import { surahList } from "@/data/surahs";
import { buildPlanDays, type LessonPlan, type PlanDay } from "@/hooks/useLessonPlan";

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
    const days = buildPlanDays(plan);
    const next = days.find((d) => !d.completed);
    if (next) open.push({ plan, days, next });
  }
  if (!open.length) return null;
  const recent = open.find((p) => p.plan.surahNumber === recentSurah);
  if (recent) return recent;
  return open.sort(
    (a, b) => b.plan.startDate.localeCompare(a.plan.startDate) || a.plan.surahNumber - b.plan.surahNumber,
  )[0] ?? null;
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
  const totals = new Array(30).fill(0);
  for (const s of surahList) {
    for (let a = 1; a <= s.numberOfAyahs; a++) totals[juzOfAyah(s.number, a) - 1] += 1;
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
  const learned = new Array(30).fill(0);
  const seen = new Set<string>();
  for (const p of progress) {
    if (p.level < 1 || p.surahNumber < 1 || p.surahNumber > 114) continue;
    const key = `${p.surahNumber}:${p.ayahNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    learned[juzOfAyah(p.surahNumber, p.ayahNumber) - 1] += 1;
  }
  return juzAyahTotals().map((total, i) => ({ juz: i + 1, learned: learned[i], total }));
}
