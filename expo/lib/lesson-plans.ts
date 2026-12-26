/**
 * Local-first daily memorization plans store for Expo with non-blocking typed API sync.
 * Days are always derived from (surahNumber, ayahsPerDay, startDate) so phone and web stay aligned.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { deleteLessonPlanRemote, getLessonPlans, upsertLessonPlan } from "./lesson-plans-api";
import { recordMemorizationActivity } from "./progress";
import { surahByNumber } from "./surahs";

export type LessonPlan = {
  surahNumber: number;
  ayahsPerDay: number;
  /** YYYY-MM-DD */
  startDate: string;
  /** 1-based completed day numbers */
  completedDays: number[];
};

export type PlanDay = {
  day: number;
  from: number;
  to: number;
  date: string;
  ayahCount: number;
  completed: boolean;
};

type PlansState = {
  plans: Record<string, LessonPlan>;
  ready: boolean;
  syncing: boolean;
  online: boolean;
  pendingUpserts: Record<string, boolean>; // true => replaceDays
  pendingDeletes: number[];
};

const STORE_KEY = "nomad.lesson_plans.v1";
const PENDING_KEY = "nomad.lesson_plans_pending.v1";

let activeUserId: string | null = null;
let state: PlansState = {
  plans: {},
  ready: false,
  syncing: false,
  online: true,
  pendingUpserts: {},
  pendingDeletes: [],
};
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function set(patch: Partial<PlansState>) {
  state = { ...state, ...patch };
  emit();
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(iso: string, days: number): string {
  const base = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(base.getTime())) return todayISO();
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

export function dayLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return "Today";
  const tomorrow = addDaysISO(today, 1);
  if (iso === tomorrow) return "Tomorrow";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export function daysNeeded(surahNumber: number, ayahsPerDay: number): number {
  const total = surahByNumber(surahNumber)?.ayahs ?? 0;
  return total > 0 ? Math.ceil(total / Math.max(1, ayahsPerDay)) : 0;
}

export function buildPlanDays(plan: LessonPlan): PlanDay[] {
  const total = surahByNumber(plan.surahNumber)?.ayahs ?? 0;
  const perDay = Math.max(1, plan.ayahsPerDay);
  const days: PlanDay[] = [];
  let from = 1;
  let day = 1;
  while (from <= total) {
    const to = Math.min(total, from + perDay - 1);
    days.push({
      day,
      from,
      to,
      date: addDaysISO(plan.startDate, day - 1),
      ayahCount: to - from + 1,
      completed: plan.completedDays.includes(day),
    });
    from = to + 1;
    day += 1;
  }
  return days;
}

function sanitizePlan(raw: unknown): LessonPlan | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const surahNumber = Number(r.surahNumber);
  const ayahsPerDay = Number(r.ayahsPerDay);
  const startDate = typeof r.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate) ? r.startDate : todayISO();
  const maxAyahs = surahByNumber(surahNumber)?.ayahs ?? 0;
  if (!Number.isInteger(surahNumber) || maxAyahs === 0) return null;
  if (!Number.isInteger(ayahsPerDay) || ayahsPerDay < 1 || ayahsPerDay > maxAyahs) return null;
  const maxDays = Math.ceil(maxAyahs / ayahsPerDay);
  const completedDays = Array.isArray(r.completedDays)
    ? Array.from(
        new Set(
          r.completedDays.filter(
            (d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 1 && d <= maxDays,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];
  return { surahNumber, ayahsPerDay, startDate, completedDays };
}

function persistLocal() {
  void AsyncStorage.setItem(STORE_KEY, JSON.stringify(state.plans)).catch(() => undefined);
  void AsyncStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ upserts: state.pendingUpserts, deletes: state.pendingDeletes }),
  ).catch(() => undefined);
}

export const plansReady: Promise<void> = (async () => {
  try {
    const [plansRaw, pendingRaw] = await Promise.all([
      AsyncStorage.getItem(STORE_KEY),
      AsyncStorage.getItem(PENDING_KEY),
    ]);
    const plans: Record<string, LessonPlan> = {};
    if (plansRaw) {
      const parsed = JSON.parse(plansRaw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          const clean = sanitizePlan(v);
          if (clean) plans[k] = clean;
        }
      }
    }
    let pendingUpserts: Record<string, boolean> = {};
    let pendingDeletes: number[] = [];
    if (pendingRaw) {
      const p = JSON.parse(pendingRaw) as { upserts?: Record<string, boolean>; deletes?: number[] };
      if (p.upserts && typeof p.upserts === "object") pendingUpserts = p.upserts;
      if (Array.isArray(p.deletes)) pendingDeletes = p.deletes.filter((n) => typeof n === "number");
    }
    set({ plans, pendingUpserts, pendingDeletes, ready: true });
  } catch {
    set({ ready: true });
  }
})();

export function setLessonPlansUser(userId: string | null) {
  activeUserId = userId;
  if (userId) void syncLessonPlans();
}

export function createOrUpdatePlan(surahNumber: number, ayahsPerDay: number): LessonPlan {
  const maxAyahs = surahByNumber(surahNumber)?.ayahs ?? 1;
  const safePace = Math.min(maxAyahs, Math.max(1, Math.round(ayahsPerDay)));
  const key = String(surahNumber);
  const existing = state.plans[key];
  const plan: LessonPlan = {
    surahNumber,
    ayahsPerDay: safePace,
    startDate: existing?.ayahsPerDay === safePace ? existing.startDate : todayISO(),
    completedDays: existing?.ayahsPerDay === safePace ? [...existing.completedDays] : [],
  };
  const nextPendingDeletes = state.pendingDeletes.filter((n) => n !== surahNumber);
  set({
    plans: { ...state.plans, [key]: plan },
    pendingUpserts: { ...state.pendingUpserts, [key]: true },
    pendingDeletes: nextPendingDeletes,
  });
  persistLocal();
  if (activeUserId) void syncLessonPlans();
  return plan;
}

export function togglePlanDay(surahNumber: number, day: number, forceComplete?: boolean) {
  const key = String(surahNumber);
  const plan = state.plans[key];
  if (!plan) return;
  const has = plan.completedDays.includes(day);
  const want = forceComplete !== undefined ? forceComplete : !has;
  if (want === has) return;
  const completedDays = want
    ? [...plan.completedDays, day].sort((a, b) => a - b)
    : plan.completedDays.filter((d) => d !== day);
  set({
    plans: { ...state.plans, [key]: { ...plan, completedDays } },
    pendingUpserts: { ...state.pendingUpserts, [key]: true },
  });
  persistLocal();
  if (want) {
    const info = buildPlanDays(plan).find((d) => d.day === day);
    if (info) {
      recordMemorizationActivity(surahNumber, info.from, info.to, { kind: "plan_day" });
    }
  }
  if (activeUserId) void syncLessonPlans();
}

export function deletePlan(surahNumber: number) {
  const key = String(surahNumber);
  const nextPlans = { ...state.plans };
  delete nextPlans[key];
  const nextUpserts = { ...state.pendingUpserts };
  delete nextUpserts[key];
  const nextDeletes = Array.from(new Set([...state.pendingDeletes, surahNumber]));
  set({
    plans: nextPlans,
    pendingUpserts: nextUpserts,
    pendingDeletes: nextDeletes,
  });
  persistLocal();
  if (activeUserId) void syncLessonPlans();
}

export async function syncLessonPlans(): Promise<void> {
  await plansReady;
  if (!activeUserId || state.syncing) return;
  set({ syncing: true });
  try {
    // 1. Push pending deletes first.
    const remainingDeletes: number[] = [];
    for (const surahNumber of [...state.pendingDeletes]) {
      try {
        await deleteLessonPlanRemote(surahNumber);
      } catch {
        remainingDeletes.push(surahNumber);
      }
    }

    // 2. Push pending local upserts (explicit replaceDays preserves unticks).
    const remainingUpserts: Record<string, boolean> = {};
    for (const [key, replaceDays] of Object.entries(state.pendingUpserts)) {
      const localPlan = state.plans[key];
      if (!localPlan) continue;
      try {
        const saved = await upsertLessonPlan(localPlan, replaceDays);
        if (saved) {
          const clean = sanitizePlan(saved);
          if (clean) state = { ...state, plans: { ...state.plans, [key]: clean } };
        }
      } catch {
        remainingUpserts[key] = replaceDays;
      }
    }

    // 3. Pull server plans and union-merge untouched plans.
    const remote = await getLessonPlans();
    const mergedPlans: Record<string, LessonPlan> = { ...state.plans };
    if (remote) {
      for (const row of remote.plans) {
        const clean = sanitizePlan(row);
        if (!clean) continue;
        const key = String(clean.surahNumber);
        if (remainingDeletes.includes(clean.surahNumber) || key in remainingUpserts) continue;
        const local = mergedPlans[key];
        if (local && local.ayahsPerDay === clean.ayahsPerDay) {
          const union = Array.from(new Set([...local.completedDays, ...clean.completedDays])).sort((a, b) => a - b);
          mergedPlans[key] = { ...clean, completedDays: union };
        } else {
          mergedPlans[key] = clean;
        }
      }
    }

    set({
      plans: mergedPlans,
      pendingUpserts: remainingUpserts,
      pendingDeletes: remainingDeletes,
      online: remainingDeletes.length === 0 && Object.keys(remainingUpserts).length === 0,
      syncing: false,
    });
    persistLocal();
  } catch {
    set({ online: false, syncing: false });
  }
}

export function getSortedPlans(plans: Record<string, LessonPlan>): LessonPlan[] {
  return Object.values(plans).sort((a, b) => a.surahNumber - b.surahNumber);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLessonPlans() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
