import { setThemeColorVar, removeThemeColorVar } from '@/lib/themeUtils';
/**
 * Surah Theme — granular per-element color control for the Surah experience.
 *
 * Each field is stored as a Tailwind/CSS-friendly HSL triplet string,
 * e.g. "135 18% 48%" (no `hsl()` wrapper). Consumers reference these via
 * CSS variables like `--surah-theme-card-bg` and wrap with
 * `hsl(var(--surah-theme-card-bg, var(--fallback)))`.
 *
 * Persisted to localStorage AND (best-effort) to the `surah_theme` column on
 * `profiles` via updateSettings. Until a DB migration adds that column the
 * cloud write is a no-op (Supabase silently ignores unknown columns when the
 * client is permissive — and we cast to `any`). Local state remains the
 * source of truth.
 */

export interface SurahThemeColors {
  // ── Surah list card ───────────────────────────────────────────────
  cardBg: string;
  cardBorder: string;
  cardTitle: string;
  cardSubtitle: string;
  cardArabicName: string;
  cardArabicNameBookmarked: string;
  cardBadge: string;
  cardBadgeText: string;
  cardBadgeBookmarked: string;
  cardRevelationBadgeBg: string;
  cardRevelationBadgeText: string;
  cardBookmarkIcon: string;
  cardBookmarkIconActive: string;

  // ── Ayah card ─────────────────────────────────────────────────────
  ayahBg: string;
  ayahBorder: string;
  ayahNumberBg: string;
  ayahNumberText: string;
  ayahNumberBgMemorized: string;
  ayahNumberTextMemorized: string;
  ayahNumberBgPinned: string;
  ayahNumberTextPinned: string;
  ayahMemorizedBadgeBg: string;
  ayahMemorizedBadgeText: string;
  ayahMasteredIcon: string;
  ayahArabicText: string;
  ayahTranslationText: string;
  ayahTransliterationText: string;
  ayahIconMemorize: string;
  ayahIconMemorizeActive: string;
  ayahIconPin: string;
  ayahIconPinActive: string;
  ayahIconShare: string;
  ayahIconPlay: string;
  ayahIconPlayActive: string;

  // ── Surah header card (top of SurahPage) ─────────────────────────
  headerBg: string;
  headerArabicName: string;
  headerSummary: string;
}

export const DEFAULT_SURAH_THEME: SurahThemeColors = {
  cardBg: '140 15% 13%',
  cardBorder: '140 12% 22%',
  cardTitle: '40 25% 88%',
  cardSubtitle: '40 15% 62%',
  cardArabicName: '135 18% 58%',
  cardArabicNameBookmarked: '42 85% 60%',
  cardBadge: '135 18% 48%',
  cardBadgeText: '40 30% 95%',
  cardBadgeBookmarked: '42 85% 55%',
  cardRevelationBadgeBg: '135 18% 30%',
  cardRevelationBadgeText: '135 25% 75%',
  cardBookmarkIcon: '40 15% 55%',
  cardBookmarkIconActive: '42 85% 60%',

  ayahBg: '140 14% 15%',
  ayahBorder: '140 12% 24%',
  ayahNumberBg: '135 18% 30%',
  ayahNumberText: '135 25% 80%',
  ayahNumberBgMemorized: '42 60% 25%',
  ayahNumberTextMemorized: '42 85% 65%',
  ayahNumberBgPinned: '42 85% 55%',
  ayahNumberTextPinned: '40 30% 12%',
  ayahMemorizedBadgeBg: '42 60% 22%',
  ayahMemorizedBadgeText: '42 85% 65%',
  ayahMasteredIcon: '42 85% 60%',
  ayahArabicText: '40 25% 88%',
  ayahTranslationText: '40 15% 62%',
  ayahTransliterationText: '135 14% 55%',
  ayahIconMemorize: '40 15% 55%',
  ayahIconMemorizeActive: '142 71% 50%',
  ayahIconPin: '40 15% 55%',
  ayahIconPinActive: '42 85% 60%',
  ayahIconShare: '40 15% 55%',
  ayahIconPlay: '40 15% 55%',
  ayahIconPlayActive: '42 85% 60%',

  headerBg: '135 18% 48%',
  headerArabicName: '40 30% 92%',
  headerSummary: '40 25% 85%',
};

export const STORAGE_KEY = 'surah-theme-colors-v1';

export const SURAH_THEME_VAR_MAP: Record<keyof SurahThemeColors, string> = {
  cardBg: '--surah-theme-card-bg',
  cardBorder: '--surah-theme-card-border',
  cardTitle: '--surah-theme-card-title',
  cardSubtitle: '--surah-theme-card-subtitle',
  cardArabicName: '--surah-theme-card-arabic',
  cardArabicNameBookmarked: '--surah-theme-card-arabic-bm',
  cardBadge: '--surah-theme-card-badge',
  cardBadgeText: '--surah-theme-card-badge-text',
  cardBadgeBookmarked: '--surah-theme-card-badge-bm',
  cardRevelationBadgeBg: '--surah-theme-card-rev-bg',
  cardRevelationBadgeText: '--surah-theme-card-rev-text',
  cardBookmarkIcon: '--surah-theme-card-bookmark',
  cardBookmarkIconActive: '--surah-theme-card-bookmark-active',

  ayahBg: '--surah-theme-ayah-bg',
  ayahBorder: '--surah-theme-ayah-border',
  ayahNumberBg: '--surah-theme-ayah-num-bg',
  ayahNumberText: '--surah-theme-ayah-num-text',
  ayahNumberBgMemorized: '--surah-theme-ayah-num-bg-mem',
  ayahNumberTextMemorized: '--surah-theme-ayah-num-text-mem',
  ayahNumberBgPinned: '--surah-theme-ayah-num-bg-pin',
  ayahNumberTextPinned: '--surah-theme-ayah-num-text-pin',
  ayahMemorizedBadgeBg: '--surah-theme-ayah-mem-badge-bg',
  ayahMemorizedBadgeText: '--surah-theme-ayah-mem-badge-text',
  ayahMasteredIcon: '--surah-theme-ayah-mastered',
  ayahArabicText: '--surah-theme-ayah-arabic',
  ayahTranslationText: '--surah-theme-ayah-translation',
  ayahTransliterationText: '--surah-theme-ayah-transliteration',
  ayahIconMemorize: '--surah-theme-ayah-icon-memorize',
  ayahIconMemorizeActive: '--surah-theme-ayah-icon-memorize-active',
  ayahIconPin: '--surah-theme-ayah-icon-pin',
  ayahIconPinActive: '--surah-theme-ayah-icon-pin-active',
  ayahIconShare: '--surah-theme-ayah-icon-share',
  ayahIconPlay: '--surah-theme-ayah-icon-play',
  ayahIconPlayActive: '--surah-theme-ayah-icon-play-active',

  headerBg: '--surah-theme-header-bg',
  headerArabicName: '--surah-theme-header-arabic',
  headerSummary: '--surah-theme-header-summary',
};

export function hasSavedSurahTheme(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSurahTheme(): SurahThemeColors {
  if (typeof window === 'undefined') return DEFAULT_SURAH_THEME;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SURAH_THEME;
    const parsed = JSON.parse(raw) as Partial<SurahThemeColors>;
    return { ...DEFAULT_SURAH_THEME, ...parsed };
  } catch {
    return DEFAULT_SURAH_THEME;
  }
}

export function saveSurahTheme(theme: SurahThemeColors): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  } catch {
    /* ignore quota errors */
  }
}

export function applySurahThemeToDom(theme: SurahThemeColors, root: HTMLElement = document.documentElement): void {
  (Object.keys(SURAH_THEME_VAR_MAP) as (keyof SurahThemeColors)[]).forEach((key) => {
    setThemeColorVar(root, SURAH_THEME_VAR_MAP[key], theme[key]);
  });
}

export function clearSurahThemeFromDom(root: HTMLElement = document.documentElement): void {
  (Object.keys(SURAH_THEME_VAR_MAP) as (keyof SurahThemeColors)[]).forEach((key) => {
    removeThemeColorVar(root, SURAH_THEME_VAR_MAP[key]);
  });
}

export function resetSurahTheme(): SurahThemeColors {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    clearSurahThemeFromDom();
  }
  return { ...DEFAULT_SURAH_THEME };
}

// Eager application on first import so cards paint with the saved palette
// before React mounts. Only applies if the user has explicitly saved a custom
// surah theme — otherwise the active color scheme's tokens take effect.
if (typeof window !== 'undefined') {
  try {
    if (hasSavedSurahTheme()) {
      applySurahThemeToDom(loadSurahTheme());
    }
  } catch {
    /* ignore */
  }
}
