/** Remembers the last surah the learner opened in Lesson Plan (device-local). */
const KEY = "lesson-plan-recent-surah-v1";

export const setRecentLessonSurah = (surahNumber: number) => {
  if (!(surahNumber >= 1 && surahNumber <= 114)) return;
  try {
    localStorage.setItem(KEY, String(surahNumber));
  } catch {
    /* storage unavailable — the card just falls back to the busiest plan */
  }
};

export const getRecentLessonSurah = (): number | null => {
  try {
    const n = Number(localStorage.getItem(KEY));
    return n >= 1 && n <= 114 ? n : null;
  } catch {
    return null;
  }
};
