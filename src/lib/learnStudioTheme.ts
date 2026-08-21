import { setThemeColorVar, removeThemeColorVar } from '@/lib/themeUtils';
/**
 * Learn-page Theme Studio — granular per-element color control for every
 * surface on the Learn experience.
 *
 * Each field is an HSL triplet string (e.g. "35 50% 82%") consumed via
 * CSS variables like `--learn-studio-quiz-bg`.
 *
 * Persisted to localStorage and (best-effort) to the `learn_studio_theme`
 * column on profiles via updateSettings (silently ignored if the column
 * does not exist — local state is the source of truth).
 */

export interface LearnStudioTheme {
  // Home: Practice All Memorized CTA
  practiceBg: string;
  practiceBorder: string;
  practiceTitle: string;
  practiceSubtitle: string;
  practiceIcon: string;

  // Home: Review Due CTA
  reviewBg: string;
  reviewBorder: string;
  reviewTitle: string;
  reviewSubtitle: string;
  reviewIcon: string;
  reviewBadgeBg: string;
  reviewBadgeText: string;

  // Learn page: Surah grid cards
  surahCardBg: string;
  surahCardBorder: string;
  surahCardArabic: string;
  surahCardEnglish: string;
  surahCardVerses: string;
  surahCardArrow: string;
  surahCardProgress: string;

  // Learn page: Course list cards
  courseCardBg: string;
  courseCardBorder: string;
  courseCardTitle: string;
  courseCardSubtitle: string;
  courseCardArrow: string;

  // Quiz card (audio / multiple choice / shared)
  quizBg: string;
  quizBorder: string;
  quizHeader: string;
  quizPrompt: string;
  quizArabic: string;
  quizTranslation: string;
  quizTransliteration: string;
  quizChoiceBg: string;
  quizChoiceBorder: string;
  quizChoiceText: string;
  quizPlayBg: string;
  quizPlayIcon: string;
  quizHint: string;

  // Flashcard front
  flashFrontBg: string;
  flashFrontBorder: string;
  flashFrontHeader: string;
  flashFrontArabic: string;
  flashFrontTransliteration: string;
  flashFrontIcon: string;
  flashFrontHint: string;

  // Flashcard back
  flashBackBg: string;
  flashBackHeader: string;
  flashBackTransliteration: string;
  flashBackTranslation: string;
  flashBackAgainBg: string;
  flashBackAgainText: string;
  flashBackGotItBg: string;
  flashBackGotItText: string;

  // Fill in the blank
  fillBg: string;
  fillBorder: string;
  fillHeader: string;
  fillPrompt: string;
  fillWordBg: string;
  fillWordBorder: string;
  fillWordText: string;
  fillHiddenBg: string;
  fillHiddenBorder: string;
  fillTransliteration: string;
  fillChoiceBg: string;
  fillChoiceBorder: string;
  fillChoiceText: string;
  fillIcon: string;

  // Recitation test
  recitationBg: string;
  recitationBorder: string;
  recitationInstructionBg: string;
  recitationInstructionText: string;
  recitationArabic: string;
  recitationTransliteration: string;
  recitationListenBg: string;
  recitationListenText: string;
  recitationAgainBg: string;
  recitationGotItBg: string;
  recitationFooterText: string;
}

const sand = '35 50% 82%';
const ink = '25 45% 22%';
const inkSoft = '25 30% 32%';
const cardDark = '140 14% 15%';
const borderDark = '140 12% 24%';
const goldDark = '42 60% 25%';
const gold = '42 85% 60%';
const muted = '40 15% 62%';
const fg = '40 25% 88%';
const primary = '135 18% 48%';

export const DEFAULT_LEARN_STUDIO_THEME: LearnStudioTheme = {
  practiceBg: sand,
  practiceBorder: borderDark,
  practiceTitle: ink,
  practiceSubtitle: inkSoft,
  practiceIcon: ink,

  reviewBg: sand,
  reviewBorder: borderDark,
  reviewTitle: ink,
  reviewSubtitle: inkSoft,
  reviewIcon: ink,
  reviewBadgeBg: ink,
  reviewBadgeText: sand,

  surahCardBg: cardDark,
  surahCardBorder: borderDark,
  surahCardArabic: primary,
  surahCardEnglish: fg,
  surahCardVerses: muted,
  surahCardArrow: muted,
  surahCardProgress: gold,

  courseCardBg: cardDark,
  courseCardBorder: borderDark,
  courseCardTitle: fg,
  courseCardSubtitle: muted,
  courseCardArrow: muted,

  quizBg: sand,
  quizBorder: borderDark,
  quizHeader: inkSoft,
  quizPrompt: inkSoft,
  quizArabic: ink,
  quizTranslation: inkSoft,
  quizTransliteration: inkSoft,
  quizChoiceBg: sand,
  quizChoiceBorder: borderDark,
  quizChoiceText: ink,
  quizPlayBg: gold,
  quizPlayIcon: ink,
  quizHint: inkSoft,

  flashFrontBg: sand,
  flashFrontBorder: borderDark,
  flashFrontHeader: inkSoft,
  flashFrontArabic: ink,
  flashFrontTransliteration: inkSoft,
  flashFrontIcon: inkSoft,
  flashFrontHint: inkSoft,

  flashBackBg: primary,
  flashBackHeader: '40 30% 95%',
  flashBackTransliteration: '40 30% 90%',
  flashBackTranslation: '40 30% 98%',
  flashBackAgainBg: '0 70% 50%',
  flashBackAgainText: '0 0% 100%',
  flashBackGotItBg: gold,
  flashBackGotItText: ink,

  fillBg: sand,
  fillBorder: borderDark,
  fillHeader: inkSoft,
  fillPrompt: inkSoft,
  fillWordBg: sand,
  fillWordBorder: borderDark,
  fillWordText: ink,
  fillHiddenBg: '135 18% 48%',
  fillHiddenBorder: primary,
  fillTransliteration: inkSoft,
  fillChoiceBg: sand,
  fillChoiceBorder: borderDark,
  fillChoiceText: ink,
  fillIcon: inkSoft,

  recitationBg: sand,
  recitationBorder: borderDark,
  recitationInstructionBg: '35 40% 75%',
  recitationInstructionText: ink,
  recitationArabic: ink,
  recitationTransliteration: inkSoft,
  recitationListenBg: gold,
  recitationListenText: ink,
  recitationAgainBg: '0 70% 50%',
  recitationGotItBg: gold,
  recitationFooterText: inkSoft,
};

export const LEARN_STUDIO_VAR_MAP: Record<keyof LearnStudioTheme, string> = {
  practiceBg: '--learn-studio-practice-bg',
  practiceBorder: '--learn-studio-practice-border',
  practiceTitle: '--learn-studio-practice-title',
  practiceSubtitle: '--learn-studio-practice-subtitle',
  practiceIcon: '--learn-studio-practice-icon',

  reviewBg: '--learn-studio-review-bg',
  reviewBorder: '--learn-studio-review-border',
  reviewTitle: '--learn-studio-review-title',
  reviewSubtitle: '--learn-studio-review-subtitle',
  reviewIcon: '--learn-studio-review-icon',
  reviewBadgeBg: '--learn-studio-review-badge-bg',
  reviewBadgeText: '--learn-studio-review-badge-text',

  surahCardBg: '--learn-studio-surah-bg',
  surahCardBorder: '--learn-studio-surah-border',
  surahCardArabic: '--learn-studio-surah-arabic',
  surahCardEnglish: '--learn-studio-surah-english',
  surahCardVerses: '--learn-studio-surah-verses',
  surahCardArrow: '--learn-studio-surah-arrow',
  surahCardProgress: '--learn-studio-surah-progress',

  courseCardBg: '--learn-studio-course-bg',
  courseCardBorder: '--learn-studio-course-border',
  courseCardTitle: '--learn-studio-course-title',
  courseCardSubtitle: '--learn-studio-course-subtitle',
  courseCardArrow: '--learn-studio-course-arrow',

  quizBg: '--learn-studio-quiz-bg',
  quizBorder: '--learn-studio-quiz-border',
  quizHeader: '--learn-studio-quiz-header',
  quizPrompt: '--learn-studio-quiz-prompt',
  quizArabic: '--learn-studio-quiz-arabic',
  quizTranslation: '--learn-studio-quiz-translation',
  quizTransliteration: '--learn-studio-quiz-transliteration',
  quizChoiceBg: '--learn-studio-quiz-choice-bg',
  quizChoiceBorder: '--learn-studio-quiz-choice-border',
  quizChoiceText: '--learn-studio-quiz-choice-text',
  quizPlayBg: '--learn-studio-quiz-play-bg',
  quizPlayIcon: '--learn-studio-quiz-play-icon',
  quizHint: '--learn-studio-quiz-hint',

  flashFrontBg: '--learn-studio-ff-bg',
  flashFrontBorder: '--learn-studio-ff-border',
  flashFrontHeader: '--learn-studio-ff-header',
  flashFrontArabic: '--learn-studio-ff-arabic',
  flashFrontTransliteration: '--learn-studio-ff-transliteration',
  flashFrontIcon: '--learn-studio-ff-icon',
  flashFrontHint: '--learn-studio-ff-hint',

  flashBackBg: '--learn-studio-fb-bg',
  flashBackHeader: '--learn-studio-fb-header',
  flashBackTransliteration: '--learn-studio-fb-transliteration',
  flashBackTranslation: '--learn-studio-fb-translation',
  flashBackAgainBg: '--learn-studio-fb-again-bg',
  flashBackAgainText: '--learn-studio-fb-again-text',
  flashBackGotItBg: '--learn-studio-fb-gotit-bg',
  flashBackGotItText: '--learn-studio-fb-gotit-text',

  fillBg: '--learn-studio-fill-bg',
  fillBorder: '--learn-studio-fill-border',
  fillHeader: '--learn-studio-fill-header',
  fillPrompt: '--learn-studio-fill-prompt',
  fillWordBg: '--learn-studio-fill-word-bg',
  fillWordBorder: '--learn-studio-fill-word-border',
  fillWordText: '--learn-studio-fill-word-text',
  fillHiddenBg: '--learn-studio-fill-hidden-bg',
  fillHiddenBorder: '--learn-studio-fill-hidden-border',
  fillTransliteration: '--learn-studio-fill-transliteration',
  fillChoiceBg: '--learn-studio-fill-choice-bg',
  fillChoiceBorder: '--learn-studio-fill-choice-border',
  fillChoiceText: '--learn-studio-fill-choice-text',
  fillIcon: '--learn-studio-fill-icon',

  recitationBg: '--learn-studio-rec-bg',
  recitationBorder: '--learn-studio-rec-border',
  recitationInstructionBg: '--learn-studio-rec-instr-bg',
  recitationInstructionText: '--learn-studio-rec-instr-text',
  recitationArabic: '--learn-studio-rec-arabic',
  recitationTransliteration: '--learn-studio-rec-transliteration',
  recitationListenBg: '--learn-studio-rec-listen-bg',
  recitationListenText: '--learn-studio-rec-listen-text',
  recitationAgainBg: '--learn-studio-rec-again-bg',
  recitationGotItBg: '--learn-studio-rec-gotit-bg',
  recitationFooterText: '--learn-studio-rec-footer',
};

export const LEARN_STUDIO_STORAGE_KEY = 'learn-studio-theme-v1';

export function loadLearnStudioTheme(): LearnStudioTheme {
  if (typeof window === 'undefined') return DEFAULT_LEARN_STUDIO_THEME;
  try {
    const raw = localStorage.getItem(LEARN_STUDIO_STORAGE_KEY);
    if (!raw) return DEFAULT_LEARN_STUDIO_THEME;
    const parsed = JSON.parse(raw) as Partial<LearnStudioTheme>;
    return { ...DEFAULT_LEARN_STUDIO_THEME, ...parsed };
  } catch {
    return DEFAULT_LEARN_STUDIO_THEME;
  }
}

export function saveLearnStudioTheme(theme: LearnStudioTheme): void {
  try {
    localStorage.setItem(LEARN_STUDIO_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    /* ignore quota */
  }
}

export function applyLearnStudioThemeToDom(
  theme: LearnStudioTheme,
  root: HTMLElement = document.documentElement
): void {
  (Object.keys(LEARN_STUDIO_VAR_MAP) as (keyof LearnStudioTheme)[]).forEach((key) => {
    setThemeColorVar(root, LEARN_STUDIO_VAR_MAP[key], theme[key]);
  });
}

export function resetLearnStudioTheme(): LearnStudioTheme {
  return { ...DEFAULT_LEARN_STUDIO_THEME };
}

// Eager apply at module import so first paint uses saved colors.
// Only applies when the user has explicitly saved a custom palette —
// otherwise the active color scheme's tokens remain in effect.
if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(LEARN_STUDIO_STORAGE_KEY) !== null) {
      applyLearnStudioThemeToDom(loadLearnStudioTheme());
    }
  } catch {
    /* ignore */
  }
}
