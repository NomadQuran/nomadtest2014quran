import { api, isBackendAvailable } from "./lovable-api";

export type RemoteLessonPlan = {
  surahNumber: number;
  ayahsPerDay: number;
  startDate: string;
  completedDays: number[];
};

export async function getLessonPlans(): Promise<{ plans: RemoteLessonPlan[] } | null> {
  if (!isBackendAvailable()) return null;
  return api.get<{ plans: RemoteLessonPlan[] }>("/api/public/lesson-plans");
}

export async function upsertLessonPlan(
  plan: RemoteLessonPlan,
  replaceDays = false,
): Promise<RemoteLessonPlan | null> {
  if (!isBackendAvailable()) return null;
  return api.post<RemoteLessonPlan>("/api/public/lesson-plans", replaceDays ? { ...plan, replaceDays: true } : plan);
}

export async function deleteLessonPlanRemote(surahNumber: number): Promise<{ deleted: boolean; surahNumber: number } | null> {
  if (!isBackendAvailable()) return null;
  const query = encodeURIComponent(JSON.stringify({ surahNumber }));
  return api.delete<{ deleted: boolean; surahNumber: number }>(`/api/public/lesson-plans?input=${query}`);
}
