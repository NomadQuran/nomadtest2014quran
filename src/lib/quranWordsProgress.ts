export const WORDS_PROGRESS_KEY = 'quran-words-progress';
export const REVIEW_HOURS = [0, 4, 8, 24, 48, 72, 120, 168, 336, 504, 720];
export interface WordReview { level: number; nextReview: number; updatedAt: number; }
export interface WordsProgress { words: Record<string, WordReview>; completedUnits: string[]; lastUnit?: string | undefined; }
export const emptyWordsProgress = (): WordsProgress => ({ words: {}, completedUnits: [] });
export function readWordsProgress(): WordsProgress {
  try {
    const value = JSON.parse(localStorage.getItem(WORDS_PROGRESS_KEY) || '{}');
    return { words: value.words && typeof value.words === 'object' ? value.words : {}, completedUnits: Array.isArray(value.completedUnits) ? value.completedUnits : [], lastUnit: value.lastUnit };
  } catch { return emptyWordsProgress(); }
}
export function gradeWord(progress: WordsProgress, id: string, correct: boolean, now = Date.now()): WordsProgress {
  const oldLevel = progress.words[id]?.level || 0;
  const level = correct ? Math.min(10, oldLevel + 1) : Math.max(1, oldLevel - 1);
  return { ...progress, words: { ...progress.words, [id]: { level, nextReview: now + REVIEW_HOURS[level]! * 3600000, updatedAt: now } } };
}
export function dueWordIds(progress: WordsProgress, now = Date.now()): string[] {
  return Object.entries(progress.words).filter(([, word]) => word.nextReview <= now).map(([id]) => id);
}
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
export function wordChoices<T extends { id: string; meaning: string }>(correct: T, pool: T[]): { word: T; correct: boolean }[] {
  const seen = new Set([correct.meaning]);
  const others = shuffle(pool.filter(word => word.id !== correct.id)).filter(word => {
    if (seen.has(word.meaning)) return false;
    seen.add(word.meaning); return true;
  }).slice(0, 3);
  return shuffle([{ word: correct, correct: true }, ...others.map(word => ({ word, correct: false }))]);
}