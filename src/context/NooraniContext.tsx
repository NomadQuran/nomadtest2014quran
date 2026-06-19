import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

import { getPrerequisitesMet } from "@/data/nooraniCurriculum";

interface NooraniProgress {
  lessonId: number;
  completedAt: string;
  score: number;
}

interface NooraniContextType {
  completedLessons: NooraniProgress[];
  totalScore: number;
  completeLesson: (lessonId: number, score: number) => void;
  isLessonUnlocked: (lessonId: number) => boolean;
  isLessonCompleted: (lessonId: number) => boolean;
  getLessonScore: (lessonId: number) => number;
  resetProgress: () => void;
}

const NooraniContext = createContext<NooraniContextType | null>(null);

const STORAGE_KEY = "noorani-progress-v1";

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

  const completeLesson = useCallback((lessonId: number, score: number) => {
    setCompletedLessons(prev => {
      const filtered = prev.filter(l => l.lessonId !== lessonId);
      const updated = [...filtered, {
        lessonId,
        completedAt: new Date().toISOString(),
        score
      }];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const isLessonUnlocked = useCallback((lessonId: number) => {
    return getPrerequisitesMet(lessonId, completedLessons.map(l => l.lessonId));
  }, [completedLessons]);

  const isLessonCompleted = useCallback((lessonId: number) => {
    return completedLessons.some(l => l.lessonId === lessonId);
  }, [completedLessons]);

  const getLessonScore = useCallback((lessonId: number) => {
    return completedLessons.find(l => l.lessonId === lessonId)?.score ?? 0;
  }, [completedLessons]);

  const resetProgress = useCallback(() => {
    setCompletedLessons([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <NooraniContext.Provider value={{
      completedLessons,
      totalScore,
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
