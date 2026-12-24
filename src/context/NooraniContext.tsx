import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";

import { getPrerequisitesMet } from "@/data/nooraniCurriculum";
import { supabase } from "@/integrations/supabase/client";
import { exportReview, importReview, type ReviewMap } from "@/lib/nooraniReview";

interface NooraniProgress {
  lessonId: number;
  completedAt: string;
  score: number;
}

interface NooraniContextType {
  completedLessons: NooraniProgress[];
  totalScore: number;
  /** Admins bypass lesson prerequisites entirely. */
  unlockAll: boolean;
  completeLesson: (lessonId: number, score: number) => void;
  isLessonUnlocked: (lessonId: number) => boolean;
  isLessonCompleted: (lessonId: number) => boolean;
  getLessonScore: (lessonId: number) => number;
  resetProgress: () => void;
}

const NooraniContext = createContext<NooraniContextType | null>(null);

const STORAGE_KEY = "noorani-progress-v1";
const SYNC_DEBOUNCE_MS = 800;

export function NooraniProvider({ children }: { children: ReactNode }) {
  const [completedLessons, setCompletedLessons] = useState<NooraniProgress[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const totalScore = completedLessons.reduce((sum, l) => sum + l.score, 0);
  const [unlockAll, setUnlockAll] = useState(false);

  const userIdRef = useRef<string | null>(null);
  const hydratedRef = useRef(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Pushes lesson progress + the review queue to the backend (debounced). */
  const scheduleSync = useCallback((lessons: NooraniProgress[]) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(async () => {
      const userId = userIdRef.current;
      if (!userId) return;
      const score = lessons.reduce((sum, l) => sum + l.score, 0);
      await supabase.from("noorani_progress").upsert(
        {
          user_id: userId,
          completed_lessons: lessons as unknown as never,
          review_items: exportReview() as unknown as never,
          total_score: score,
        },
        { onConflict: "user_id" },
      );
    }, SYNC_DEBOUNCE_MS);
  }, []);

  // Hydrate from the cloud on sign-in, merging with anything learned offline.
  useEffect(() => {
    let cancelled = false;

    const hydrate = async (userId: string) => {
      userIdRef.current = userId;
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle()
        .then(({ data: roleRow }) => {
          if (!cancelled) setUnlockAll(!!roleRow);
        });
      const { data } = await supabase
        .from("noorani_progress")
        .select("completed_lessons, review_items")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled) return;

      const remoteLessons = (data?.completed_lessons ?? []) as unknown as NooraniProgress[];
      const remoteReview = (data?.review_items ?? {}) as unknown as ReviewMap;

      if (remoteReview && Object.keys(remoteReview).length > 0) importReview(remoteReview);

      setCompletedLessons((local) => {
        const byId = new Map<number, NooraniProgress>();
        for (const item of [...remoteLessons, ...local]) {
          const existing = byId.get(item.lessonId);
          if (!existing || item.score > existing.score) byId.set(item.lessonId, item);
        }
        const merged = [...byId.values()].sort((a, b) => a.lessonId - b.lessonId);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {
          /* ignore */
        }
        hydratedRef.current = true;
        scheduleSync(merged);
        return merged;
      });
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) void hydrate(data.session.user.id);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) void hydrate(session.user.id);
      else {
        userIdRef.current = null;
        hydratedRef.current = false;
        setUnlockAll(false);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      if (syncTimer.current) clearTimeout(syncTimer.current);
    };
  }, [scheduleSync]);

  // Any drill answer changes the review queue — push it too.
  useEffect(() => {
    const onChange = () => scheduleSync(completedLessons);
    window.addEventListener("noorani-review-changed", onChange);
    return () => window.removeEventListener("noorani-review-changed", onChange);
  }, [completedLessons, scheduleSync]);

  const completeLesson = useCallback((lessonId: number, score: number) => {
    setCompletedLessons(prev => {
      const filtered = prev.filter(l => l.lessonId !== lessonId);
      const updated = [...filtered, {
        lessonId,
        completedAt: new Date().toISOString(),
        score
      }].sort((a, b) => a.lessonId - b.lessonId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      scheduleSync(updated);
      return updated;
    });
  }, [scheduleSync]);

  const isLessonUnlocked = useCallback((lessonId: number) => {
    if (unlockAll) return true;
    return getPrerequisitesMet(lessonId, completedLessons.map(l => l.lessonId));
  }, [completedLessons, unlockAll]);

  const isLessonCompleted = useCallback((lessonId: number) => {
    return completedLessons.some(l => l.lessonId === lessonId);
  }, [completedLessons]);

  const getLessonScore = useCallback((lessonId: number) => {
    return completedLessons.find(l => l.lessonId === lessonId)?.score ?? 0;
  }, [completedLessons]);

  const resetProgress = useCallback(() => {
    setCompletedLessons([]);
    localStorage.removeItem(STORAGE_KEY);
    scheduleSync([]);
  }, [scheduleSync]);

  return (
    <NooraniContext.Provider value={{
      completedLessons,
      totalScore,
      unlockAll,
      completeLesson,
      isLessonUnlocked,
      isLessonCompleted,
      getLessonScore,
      resetProgress
    }}>
      {children}
    </NooraniContext.Provider>
  );
}

export function useNoorani() {
  const context = useContext(NooraniContext);
  if (!context) throw new Error("useNoorani must be used within NooraniProvider");
  return context;
}
