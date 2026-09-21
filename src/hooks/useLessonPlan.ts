/**
 * Daily memorisation plans.
 *
 * A plan is a surah plus a pace (ayahs per day). The days themselves are always
 * derived from those two numbers, so nothing can drift out of sync — only the
 * pace, the start date and the ticked-off days are stored.
 *
 * Plans live in localStorage first so they work offline and before sign-in, and
 * are mirrored to the database whenever there is a session.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { surahMap } from "@/data/surahs";

export interface LessonPlan {
  surahNumber: number;
  ayahsPerDay: number;
  /** ISO date (YYYY-MM-DD) the plan begins on. */
  startDate: string;
  /** Day numbers (1-based) already completed. */
  completedDays: number[];
}

export interface PlanDay {
  day: number;
  from: number;
  to: number;
  /** ISO date this day falls on. */
  date: string;
  ayahCount: number;
  completed: boolean;
}

const STORE_KEY = "lesson-plans-v1";

const todayISO = () => new Date().toISOString().slice(0, 10);

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const readLocal = (): Record<string, LessonPlan> => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
  } catch {
    return {};
  }
};

const writeLocal = (plans: Record<string, LessonPlan>) => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(plans));
  } catch {
    /* storage full or unavailable — the plan still works this session */
  }
};

/** Splits a surah into day-sized chunks at the plan's pace. */
export function buildPlanDays(plan: LessonPlan): PlanDay[] {
  const total = surahMap.get(plan.surahNumber)?.numberOfAyahs ?? 0;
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
      date: addDays(plan.startDate, day - 1),
      ayahCount: to - from + 1,
      completed: plan.completedDays.includes(day),
    });
    from = to + 1;
    day += 1;
  }
  return days;
}

/** Number of days a surah needs at a given pace. */
export const daysNeeded = (surahNumber: number, ayahsPerDay: number): number =>
  Math.ceil((surahMap.get(surahNumber)?.numberOfAyahs ?? 0) / Math.max(1, ayahsPerDay));

export function useLessonPlans() {
  const [plans, setPlans] = useState<Record<string, LessonPlan>>(() => readLocal());
  const [loading, setLoading] = useState(true);
  /** Surahs with a local change that has not been confirmed by the server yet.
   *  The initial fetch must never overwrite these, or a fresh tick "resets". */
  const pending = useRef<Set<string>>(new Set());

  // Pull saved plans down once, merging server ticks with anything local.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) return;
        const { data } = await supabase
          .from("lesson_plans")
          .select("surah_number, ayahs_per_day, start_date, completed_days");
        if (cancelled || !data) return;
        setPlans((prev) => {
          const merged = { ...prev };
          for (const row of data) {
            const key = String(row.surah_number);
            if (pending.current.has(key)) continue; // local edit still in flight
            const serverDays = Array.isArray(row.completed_days)
              ? (row.completed_days as number[])
              : [];
            const local = merged[key];
            // Same pace: keep every day either side has ticked, so an offline
            // tick from an earlier session is not thrown away.
            const completedDays =
              local && local.ayahsPerDay === row.ayahs_per_day
                ? Array.from(new Set([...local.completedDays, ...serverDays])).sort(
                    (a, b) => a - b,
                  )
                : serverDays;
            merged[key] = {
              surahNumber: row.surah_number,
              ayahsPerDay: row.ayahs_per_day,
              startDate: row.start_date,
              completedDays,
            };
          }
          writeLocal(merged);
          return merged;
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (plan: LessonPlan) => {
    const key = String(plan.surahNumber);
    pending.current.add(key);
    // localStorage is the source of truth, so write straight through it —
    // this keeps sibling screens (overview / day session) in step.
    const next = { ...readLocal(), [key]: plan };
    writeLocal(next);
    setPlans(next);

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      pending.current.delete(key);
      return;
    }
    const { error } = await supabase.from("lesson_plans").upsert(
      {
        user_id: auth.user.id,
        surah_number: plan.surahNumber,
        ayahs_per_day: plan.ayahsPerDay,
        start_date: plan.startDate,
        completed_days: plan.completedDays,
      },
      { onConflict: "user_id,surah_number" },
    );
    // Keep it pending on failure so the next fetch can't undo the local tick.
    if (!error) pending.current.delete(key);
  }, []);

  const createPlan = useCallback(
    (surahNumber: number, ayahsPerDay: number) => {
      const existing = readLocal()[String(surahNumber)];
      const plan: LessonPlan = {
        surahNumber,
        ayahsPerDay,
        startDate: existing?.startDate ?? todayISO(),
        // Changing the pace re-cuts the days, so old tick marks no longer apply.
        completedDays: existing?.ayahsPerDay === ayahsPerDay ? existing.completedDays : [],
      };
      void persist(plan);
      return plan;
    },
    [persist],
  );

  const toggleDay = useCallback(
    (surahNumber: number, day: number) => {
      // Read the latest stored plan rather than this render's state, so a tick
      // right after mounting (or from another screen) is never based on stale data.
      const plan = readLocal()[String(surahNumber)] ?? plans[String(surahNumber)];
      if (!plan) return;
      const completedDays = plan.completedDays.includes(day)
        ? plan.completedDays.filter((d) => d !== day)
        : [...plan.completedDays, day].sort((a, b) => a - b);
      void persist({ ...plan, completedDays });
    },
    [plans, persist],
  );

  const deletePlan = useCallback(async (surahNumber: number) => {
    setPlans((prev) => {
      const next = { ...prev };
      delete next[String(surahNumber)];
      writeLocal(next);
      return next;
    });
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    await supabase
      .from("lesson_plans")
      .delete()
      .eq("user_id", auth.user.id)
      .eq("surah_number", surahNumber);
  }, []);

  const list = useMemo(
    () => Object.values(plans).sort((a, b) => a.surahNumber - b.surahNumber),
    [plans],
  );

  return { plans, list, loading, createPlan, toggleDay, deletePlan };
}
