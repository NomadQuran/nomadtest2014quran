/**
 * League lesson plans.
 *
 * A league's admins (or leaders) set one plan per league: a surah plus a pace.
 * Every member sees that plan inside their own Lesson Plan page, marked with a
 * league badge, and ticks off days against their own progress row so the league
 * screen can show how far each member has come.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LessonPlan } from "@/hooks/useLessonPlan";

export interface LeagueLessonPlan {
  id: string;
  leagueId: string;
  leagueName: string;
  surahNumber: number;
  ayahsPerDay: number;
  startDate: string;
  /** The signed-in member's own ticked-off days. */
  completedDays: number[];
}

export interface LeaguePlanMemberProgress {
  userId: string;
  completedDays: number[];
}

/** Shapes a league plan like a personal plan so the same day builder works. */
export const asLessonPlan = (p: LeagueLessonPlan): LessonPlan => ({
  surahNumber: p.surahNumber,
  ayahsPerDay: p.ayahsPerDay,
  startDate: p.startDate,
  completedDays: p.completedDays,
});

/** Local mirror of the member's own ticked-off days, keyed by plan id.
 *  Keeps a fresh tick visible when moving between the overview and a day
 *  session, and stops a slow fetch from undoing it. */
const LOCAL_KEY = "league-plan-progress-v1";

const readLocalProgress = (): Record<string, number[]> => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
  } catch {
    return {};
  }
};

const writeLocalProgress = (map: Record<string, number[]>) => {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable — the tick still works this session */
  }
};

/** Every league plan the signed-in user can see, with their own progress. */
export function useLeagueLessonPlans() {
  const [plans, setPlans] = useState<LeagueLessonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  /** Plans with a tick that the server has not confirmed yet. */
  const pending = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) {
      setPlans([]);
      setLoading(false);
      return;
    }

    const { data: rows } = await supabase
      .from("league_lesson_plans")
      .select("id, league_id, surah_number, ayahs_per_day, start_date, friend_leagues(name)");

    if (!rows || rows.length === 0) {
      setPlans([]);
      setLoading(false);
      return;
    }

    const { data: progress } = await supabase
      .from("league_plan_progress")
      .select("plan_id, completed_days")
      .eq("user_id", userId);

    const mine = new Map<string, number[]>(
      (progress ?? []).map((p) => [
        p.plan_id,
        Array.isArray(p.completed_days) ? (p.completed_days as number[]) : [],
      ]),
    );

    const local = readLocalProgress();

    setPlans(
      rows.map((r) => ({
        id: r.id,
        leagueId: r.league_id,
        leagueName:
          (r as unknown as { friend_leagues?: { name?: string | undefined } | undefined }).friend_leagues?.name ?? "League",
        surahNumber: r.surah_number,
        ayahsPerDay: r.ayahs_per_day,
        startDate: r.start_date,
        // An unconfirmed local tick always wins over the server's older value.
        completedDays: pending.current.has(r.id)
          ? local[r.id] ?? mine.get(r.id) ?? []
          : mine.get(r.id) ?? local[r.id] ?? [],
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Ticks (or unticks) one day of a league plan for the signed-in member. */
  const toggleDay = useCallback(
    async (planId: string, day: number) => {
      const plan = plans.find((p) => p.id === planId);
      if (!plan) return;
      const stored = readLocalProgress();
      const base = stored[planId] ?? plan.completedDays;
      const completedDays = base.includes(day)
        ? base.filter((d) => d !== day)
        : [...base, day].sort((a, b) => a - b);

      pending.current.add(planId);
      writeLocalProgress({ ...stored, [planId]: completedDays });
      setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, completedDays } : p)));

      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { error } = await supabase.from("league_plan_progress").upsert(
        {
          plan_id: planId,
          league_id: plan.leagueId,
          user_id: auth.user.id,
          completed_days: completedDays,
        },
        { onConflict: "plan_id,user_id" },
      );
      if (!error) pending.current.delete(planId);
    },
    [plans],
  );

  const byId = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans]);

  return { leaguePlans: plans, byId, loading, toggleDay, refetch: load };
}

/** The single plan of one league, plus every member's progress on it. */
export function useLeaguePlan(leagueId: string) {
  const [plan, setPlan] = useState<LeagueLessonPlan | null>(null);
  const [memberProgress, setMemberProgress] = useState<LeaguePlanMemberProgress[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: row } = await supabase
      .from("league_lesson_plans")
      .select("id, league_id, surah_number, ayahs_per_day, start_date")
      .eq("league_id", leagueId)
      .maybeSingle();

    if (!row) {
      setPlan(null);
      setMemberProgress([]);
      setLoading(false);
      return;
    }

    const { data: progress } = await supabase
      .from("league_plan_progress")
      .select("user_id, completed_days")
      .eq("plan_id", row.id);

    const rows: LeaguePlanMemberProgress[] = (progress ?? []).map((p) => ({
      userId: p.user_id,
      completedDays: Array.isArray(p.completed_days) ? (p.completed_days as number[]) : [],
    }));

    const { data: auth } = await supabase.auth.getUser();
    const mine = rows.find((r) => r.userId === auth.user?.id)?.completedDays ?? [];

    setPlan({
      id: row.id,
      leagueId: row.league_id,
      leagueName: "",
      surahNumber: row.surah_number,
      ayahsPerDay: row.ayahs_per_day,
      startDate: row.start_date,
      completedDays: mine,
    });
    setMemberProgress(rows);
    setLoading(false);
  }, [leagueId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Creates or replaces the league's plan (admins and leaders only). */
  const savePlan = useCallback(
    async (surahNumber: number, ayahsPerDay: number) => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return { error: new Error("Not signed in") };

      const { error } = await supabase.from("league_lesson_plans").upsert(
        {
          league_id: leagueId,
          created_by: auth.user.id,
          surah_number: surahNumber,
          ayahs_per_day: ayahsPerDay,
          start_date: new Date().toISOString().slice(0, 10),
        },
        { onConflict: "league_id" },
      );

      if (!error) await load();
      return { error };
    },
    [leagueId, load],
  );

  const deletePlan = useCallback(async () => {
    const { error } = await supabase
      .from("league_lesson_plans")
      .delete()
      .eq("league_id", leagueId);
    if (!error) await load();
    return { error };
  }, [leagueId, load]);

  return { plan, memberProgress, loading, savePlan, deletePlan, refetch: load };
}
