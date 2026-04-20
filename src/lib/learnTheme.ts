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

// Defaults track the current visual baseline.
//  - quiz   → applies to QuizCard, FillInBlankCard, FlashCard front, RecitationTest
//  - practice → drives the home "Practice All Memorized" call-to-action card
//  - review   → drives the home "Review Due" call-to-action card
export const DEFAULT_LEARN_THEME: LearnTheme = {
  quiz: {
    card: '140 14% 15%',
    arabic: '40 25% 88%',
    translation: '0 0% 95%',
  },
  practice: {
    // Gold tone matches the original `bg-gold-gradient` Practice CTA
    card: '42 65% 52%',
    arabic: '30 50% 18%',
    translation: '30 40% 22%',
  },
  review: {
    // Orange tone matches the original Review Due gradient
    card: '24 90% 52%',
    arabic: '40 95% 95%',
    translation: '40 80% 92%',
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

/**
 * Parse an arbitrary JSON value (e.g. from the profile) into a LearnTheme,
 * merging with defaults for any missing surfaces/fields. Returns null if the
 * input is not a recognizable theme object.
 */
export function parseLearnThemeFromJson(value: unknown): LearnTheme | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<LearnTheme>;
  if (!v.quiz && !v.practice && !v.review) return null;
  return {
    quiz: { ...DEFAULT_LEARN_THEME.quiz, ...(v.quiz || {}) },
    practice: { ...DEFAULT_LEARN_THEME.practice, ...(v.practice || {}) },
    review: { ...DEFAULT_LEARN_THEME.review, ...(v.review || {}) },
  };
}

export function resetLearnSurface(theme: LearnTheme, surface: LearnSurfaceKey): LearnTheme {
  return { ...theme, [surface]: { ...DEFAULT_LEARN_THEME[surface] } };
}

/**
 * Curated preset color combinations applied across all three learn surfaces
 * (quiz, practice, review) in one tap. Each preset is intentionally readable
 * — high-contrast text on its chosen background.
 */
export interface LearnThemePreset {
  id: string;
  name: string;
  description: string;
  /** Small swatch shown in the chip — HSL background hint. */
  swatch: string;
  theme: LearnTheme;
}

const makeUniform = (card: string, arabic: string, translation: string): LearnTheme => ({
  quiz: { card, arabic, translation },
  practice: { card, arabic, translation },
  review: { card, arabic, translation },
});

export const LEARN_THEME_PRESETS: LearnThemePreset[] = [
  {
    id: 'default',
    name: 'Default',
    description: 'Matches the app baseline',
    swatch: '140 14% 15%',
    theme: DEFAULT_LEARN_THEME,
  },
  {
    id: 'parchment',
    name: 'Parchment',
    description: 'Warm cream with deep ink',
    swatch: '40 45% 88%',
    theme: makeUniform('40 45% 88%', '30 35% 18%', '30 25% 28%'),
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep navy with soft gold',
    swatch: '220 35% 12%',
    theme: makeUniform('220 35% 12%', '42 75% 78%', '210 20% 88%'),
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    description: 'Pure black on white',
    swatch: '0 0% 100%',
    theme: makeUniform('0 0% 100%', '0 0% 5%', '0 0% 15%'),
  },
  {
    id: 'sage',
    name: 'Sage',
    description: 'Calm green with cream text',
    swatch: '140 22% 22%',
    theme: makeUniform('140 22% 22%', '40 30% 90%', '40 15% 85%'),
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    description: 'Soft pink with plum text',
    swatch: '340 35% 90%',
    theme: makeUniform('340 35% 90%', '340 40% 22%', '340 25% 32%'),
  },
  {
    id: 'forest-night',
    name: 'Forest Night',
    description: 'Deep emerald with mint',
    swatch: '160 40% 12%',
    theme: makeUniform('160 40% 12%', '150 45% 80%', '150 25% 85%'),
  },
  {
    id: 'sand',
    name: 'Sand',
    description: 'Desert warmth, dark text',
    swatch: '35 50% 82%',
    theme: makeUniform('35 50% 82%', '25 45% 22%', '25 30% 32%'),
  },
];

export function applyLearnPreset(presetId: string): LearnTheme {
  const preset = LEARN_THEME_PRESETS.find((p) => p.id === presetId);
  const next = preset ? preset.theme : DEFAULT_LEARN_THEME;
  saveLearnTheme(next);
  return next;
}
