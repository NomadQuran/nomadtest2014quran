import { useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Json } from '@/integrations/supabase/types';
import { useProfile } from '@/context/ProfileContext';
import { MemorizationProgress } from '@/types/quran';

// Debounce timer for learning data updates
let learningDataDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export interface LearningData {
  achievements: unknown[];
  user_stats: Record<string, unknown>;
  daily_stats: unknown[];
  ayah_review_stats: Record<string, unknown>;
  arabic_review_stats: Record<string, unknown>;
  harakat_progress: Record<string, unknown>;
  hisn_bookmarks: string[];
  daily_challenge: Record<string, unknown>;
  names_of_allah: Record<string, unknown>;
  quran_words: Record<string, unknown>;
}

const LEARNING_DATA_KEYS = {
  achievements: 'user-achievements',
  user_stats: 'user-stats',
  daily_stats: 'ayah-daily-stats',
  ayah_review_stats: 'ayah-review-stats',
  arabic_review_stats: 'arabic-review-stats',
  harakat_progress: 'harakat-progress',
  hisn_bookmarks: 'hisn-bookmarks',
  daily_challenge: 'daily-challenge-progress',
  names_of_allah: 'names-of-allah-progress',
  quran_words: 'quran-words-progress',
} as const;

// ============ MEMORIZATION PROGRESS ============

export async function loadProgressFromCloud(userId: string): Promise<MemorizationProgress[]> {
  const { data, error } = await supabase
    .from('memorization_progress')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    console.error('Error loading progress from cloud:', error);
    return [];
  }

  return (data || []).map(row => ({
    surahNumber: row.surah_number,
    ayahNumber: row.ayah_number,
    level: row.level,
    lastReviewed: new Date(row.last_reviewed),
    nextReview: new Date(row.next_review),
  }));
}

export async function saveProgressToCloud(
  userId: string,
  surahNumber: number,
  ayahNumber: number,
  level: number,
  lastReviewed: Date,
  nextReview: Date
): Promise<void> {
  const { error } = await supabase
    .from('memorization_progress')
    .upsert(
      {
        user_id: userId,
        surah_number: surahNumber,
        ayah_number: ayahNumber,
        level,
        last_reviewed: lastReviewed.toISOString(),
        next_review: nextReview.toISOString(),
      },
      { onConflict: 'user_id,surah_number,ayah_number' }
    );

  if (error) {
    console.error('Error saving progress to cloud:', error);
  }
}

/**
 * Batch upload multiple progress entries in chunks of 50 (single upsert per chunk).
 * Much more efficient than individual saveProgressToCloud calls.
 */
export async function batchUploadProgressToCloud(
  userId: string,
  progressItems: MemorizationProgress[]
): Promise<void> {
  const CHUNK_SIZE = 50;
  for (let i = 0; i < progressItems.length; i += CHUNK_SIZE) {
    const chunk = progressItems.slice(i, i + CHUNK_SIZE).map(p => ({
      user_id: userId,
      surah_number: p.surahNumber,
      ayah_number: p.ayahNumber,
      level: p.level,
      last_reviewed: new Date(p.lastReviewed).toISOString(),
      next_review: new Date(p.nextReview).toISOString(),
    }));

    const { error } = await supabase
      .from('memorization_progress')
      .upsert(chunk, { onConflict: 'user_id,surah_number,ayah_number' });

    if (error) {
      console.error('Error batch uploading progress:', error);
    }
  }
}

export async function deleteProgressFromCloud(userId: string): Promise<void> {
  const { error } = await supabase
    .from('memorization_progress')
    .delete()
    .eq('user_id', userId);

  if (error) {
    console.error('Error deleting progress from cloud:', error);
  }
}

// Merge localStorage progress with cloud progress (cloud wins on conflicts)
export function mergeProgress(
  local: MemorizationProgress[],
  cloud: MemorizationProgress[]
): MemorizationProgress[] {
  const merged = new Map<string, MemorizationProgress>();

  // Add local first
  for (const p of local) {
    const key = `${p.surahNumber}-${p.ayahNumber}`;
    merged.set(key, p);
  }

  // Cloud overwrites local (cloud is source of truth)
  for (const p of cloud) {
    const key = `${p.surahNumber}-${p.ayahNumber}`;
    const existing = merged.get(key);
    // Cloud wins if it has higher level or more recent review
    if (!existing || p.level > existing.level || new Date(p.lastReviewed) > new Date(existing.lastReviewed)) {
      merged.set(key, p);
    }
  }

  return Array.from(merged.values());
}

// ============ LEARNING DATA ============

export async function loadLearningDataFromCloud(userId: string): Promise<LearningData | null> {
  const { data, error } = await supabase
    .from('user_learning_data')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Error loading learning data from cloud:', error);
    return null;
  }

  if (!data) return null;

  return {
    achievements: (data.achievements as unknown[]) || [],
    user_stats: (data.user_stats as Record<string, unknown>) || {},
    daily_stats: (data.daily_stats as unknown[]) || [],
    ayah_review_stats: (data.ayah_review_stats as Record<string, unknown>) || {},
    arabic_review_stats: (data.arabic_review_stats as Record<string, unknown>) || {},
    harakat_progress: (data.harakat_progress as Record<string, unknown>) || {},
    hisn_bookmarks: (data.hisn_bookmarks as string[]) || [],
    daily_challenge: (data.daily_challenge as Record<string, unknown>) || {},
    names_of_allah: ((data as any).names_of_allah as Record<string, unknown>) || {},
    quran_words: (data.quran_words as Record<string, unknown>) || {},
  };
}

export async function saveLearningDataToCloud(userId: string, field: keyof LearningData, value: unknown): Promise<void> {
  const { error } = await supabase
    .from('user_learning_data')
    .upsert(
      { user_id: userId, [field]: value as Json },
      { onConflict: 'user_id' }
    );
  if (error) console.error(`Error saving ${field} to cloud:`, error);
}

export async function saveLearningDataToCloudBatch(userId: string, updates: Partial<LearningData>): Promise<void> {
  const jsonUpdates: Record<string, Json> = {};
  for (const [key, value] of Object.entries(updates)) {
    jsonUpdates[key] = value as Json;
  }

  const { error } = await supabase
    .from('user_learning_data')
    .upsert(
      { user_id: userId, ...jsonUpdates } as any,
      { onConflict: 'user_id' }
    );
  if (error) console.error('Error saving learning data batch:', error);
}

// Sync all localStorage learning data to cloud
export async function syncAllLearningDataToCloud(userId: string): Promise<void> {
  const updates: Partial<LearningData> = {};

  for (const [field, key] of Object.entries(LEARNING_DATA_KEYS)) {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        updates[field as keyof LearningData] = JSON.parse(saved);
      }
    } catch {
      // Skip invalid data
    }
  }

  if (Object.keys(updates).length > 0) {
    await saveLearningDataToCloudBatch(userId, updates);
  }
}

// Load cloud learning data into localStorage
export function loadLearningDataIntoLocalStorage(data: LearningData): void {
  for (const [field, key] of Object.entries(LEARNING_DATA_KEYS)) {
    const value = data[field as keyof LearningData];
    if (value && (Array.isArray(value) ? value.length > 0 : Object.keys(value).length > 0)) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }
}

// Debounced save for a specific learning data field
export function debouncedSaveLearningData(userId: string | undefined, field: keyof LearningData, value: unknown): void {
  if (!userId) return;

  if (learningDataDebounceTimer) {
    clearTimeout(learningDataDebounceTimer);
  }

  learningDataDebounceTimer = setTimeout(() => {
    saveLearningDataToCloud(userId, field, value);
  }, 2000); // 2 second debounce
}

// Hook for components to use cloud sync
export function useCloudSync() {
  const { user, isAuthenticated } = useProfile();
  const syncInProgress = useRef(false);

  const syncLearningField = useCallback((field: keyof LearningData, value: unknown) => {
    if (isAuthenticated && user) {
      debouncedSaveLearningData(user.id, field, value);
    }
  }, [isAuthenticated, user]);

  const syncProgressItem = useCallback(async (
    surahNumber: number,
    ayahNumber: number,
    level: number,
    lastReviewed: Date,
    nextReview: Date
  ) => {
    if (isAuthenticated && user) {
      await saveProgressToCloud(user.id, surahNumber, ayahNumber, level, lastReviewed, nextReview);
    }
  }, [isAuthenticated, user]);

  return {
    syncLearningField,
    syncProgressItem,
    userId: user?.id,
    isAuthenticated,
  };
}
