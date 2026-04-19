/**
 * Learn-page card theme manager.
 *
 * Provides independent color customization for three learn-page surfaces:
 *  - quiz   → QuizCard, FillInBlankCard
 *  - practice → RecitationTest (Read & listen card)
 *  - review → FlashCard (flashcard front)
 *
 * Each surface exposes 3 HSL tokens: card background, Arabic text, and
 * translation/instruction text. These are stored in localStorage and applied
 * as CSS custom properties so the UI updates instantly. Tokens are
 * independent of the main app theme — switching the global theme does not
 * overwrite them.
 */
export interface LearnSurfaceTheme {
  card: string;           // HSL "h s% l%"
  arabic: string;         // HSL
  translation: string;    // HSL
}

export interface LearnTheme {
  quiz: LearnSurfaceTheme;
  practice: LearnSurfaceTheme;
  review: LearnSurfaceTheme;
}

export type LearnSurfaceKey = keyof LearnTheme;

export const LEARN_THEME_STORAGE_KEY = 'learn-card-theme';

// Defaults track the current visual baseline (uses theme card / foreground tones).
// We pick neutral, themable starting points; users can recolor freely.
export const DEFAULT_LEARN_THEME: LearnTheme = {
  quiz: {
    card: '140 14% 15%',
    arabic: '40 25% 88%',
    translation: '0 0% 95%',
  },
  practice: {
    card: '140 14% 15%',
    arabic: '40 25% 88%',
    translation: '0 0% 95%',
  },
  review: {
    card: '140 14% 15%',
    arabic: '40 25% 88%',
    translation: '0 0% 95%',
  },
};

const VAR_MAP: Record<LearnSurfaceKey, Record<keyof LearnSurfaceTheme, string>> = {
  quiz: {
    card: '--learn-quiz-card',
    arabic: '--learn-quiz-arabic',
    translation: '--learn-quiz-translation',
  },
  practice: {
    card: '--learn-practice-card',
    arabic: '--learn-practice-arabic',
    translation: '--learn-practice-translation',
  },
  review: {
    card: '--learn-review-card',
    arabic: '--learn-review-arabic',
    translation: '--learn-review-translation',
  },
};

export function loadLearnTheme(): LearnTheme {
  if (typeof window === 'undefined') return DEFAULT_LEARN_THEME;
  try {
    const raw = localStorage.getItem(LEARN_THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_LEARN_THEME;
    const parsed = JSON.parse(raw) as Partial<LearnTheme>;
    return {
      quiz: { ...DEFAULT_LEARN_THEME.quiz, ...(parsed.quiz || {}) },
      practice: { ...DEFAULT_LEARN_THEME.practice, ...(parsed.practice || {}) },
      review: { ...DEFAULT_LEARN_THEME.review, ...(parsed.review || {}) },
    };
  } catch {
    return DEFAULT_LEARN_THEME;
  }
}

export function applyLearnTheme(theme: LearnTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  (Object.keys(VAR_MAP) as LearnSurfaceKey[]).forEach((surface) => {
    const surfaceTheme = theme[surface];
    const vars = VAR_MAP[surface];
    root.style.setProperty(vars.card, surfaceTheme.card);
    root.style.setProperty(vars.arabic, surfaceTheme.arabic);
    root.style.setProperty(vars.translation, surfaceTheme.translation);
  });
}

export function saveLearnTheme(theme: LearnTheme): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LEARN_THEME_STORAGE_KEY, JSON.stringify(theme));
  applyLearnTheme(theme);
}

export function resetLearnSurface(theme: LearnTheme, surface: LearnSurfaceKey): LearnTheme {
  return { ...theme, [surface]: { ...DEFAULT_LEARN_THEME[surface] } };
}
