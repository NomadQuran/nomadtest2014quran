import { api, isBackendAvailable } from "./lovable-api";

export type RemoteDailyStat = {
  date: string;
  reviews: number;
  correct: number;
  ayahsLearned: number;
};

export type RemoteReviewStats = {
  totalReviews: number;
  correctReviews: number;
  currentStreak: number;
  bestStreak: number;
  lastReviewDate: string | null;
};

export type RemoteProgressPayload = {
  dailyStats: RemoteDailyStat[];
  reviewStats: RemoteReviewStats;
  xp: number;
  level: number;
};

export async function fetchRemoteProgress(): Promise<RemoteProgressPayload | null> {
  if (!isBackendAvailable()) return null;
  return api.get<RemoteProgressPayload>("/api/public/progress");
}

export async function pushRemoteProgress(input: {
  dailyStats: RemoteDailyStat[];
  bestStreak?: number;
  lastReviewDate?: string | null;
}): Promise<RemoteProgressPayload | null> {
  if (!isBackendAvailable()) return null;
  return api.post<RemoteProgressPayload>("/api/public/progress", input);
}
