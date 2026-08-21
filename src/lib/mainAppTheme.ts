import { setThemeColorVar, removeThemeColorVar } from '@/lib/themeUtils';
/**
 * Main App Theme — global design tokens (brand colors, surfaces, text).
 *
 * Shares the `unified-theme-colors` localStorage key with ExtendedThemeSelector
 * so changes made in the Theme Studio "Main" tab and the legacy custom-theme
 * editor stay in sync. We merge with whatever is already stored to avoid
 * wiping Surah-specific keys (surahCard, ayahCard, arabicText, …) that the
 * dedicated Surah Studio tab manages separately.
 */

export interface MainAppTheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  card: string;
  muted: string;
  border: string;
  foreground: string;
  mutedForeground: string;
}

export const DEFAULT_MAIN_APP_THEME: MainAppTheme = {
  primary: '135 18% 48%',
  secondary: '40 20% 70%',
  accent: '42 85% 55%',
  background: '140 15% 9%',
  card: '140 15% 13%',
  muted: '140 12% 18%',
  border: '140 12% 22%',
  foreground: '40 25% 88%',
  mutedForeground: '40 15% 62%',
};

const STORAGE_KEY = 'unified-theme-colors';

export const MAIN_APP_VAR_MAP: Record<keyof MainAppTheme, string[]> = {
  primary: ['--primary', '--ring'],
  secondary: ['--secondary'],
  accent: ['--accent'],
  background: ['--background', '--custom-background'],
  card: ['--card', '--custom-card', '--popover'],
  muted: ['--muted'],
  border: ['--border', '--input'],
  foreground: ['--foreground', '--popover-foreground', '--card-foreground'],
  mutedForeground: ['--muted-foreground'],
};

export function loadMainAppTheme(): MainAppTheme {
  if (typeof window === 'undefined') return DEFAULT_MAIN_APP_THEME;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MAIN_APP_THEME;
    const parsed = JSON.parse(raw) as Partial<MainAppTheme>;
    return { ...DEFAULT_MAIN_APP_THEME, ...parsed };
  } catch {
    return DEFAULT_MAIN_APP_THEME;
  }
}

export function saveMainAppTheme(theme: MainAppTheme): void {
  try {
    let existing: Record<string, string> = {};
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try { existing = JSON.parse(raw) ?? {}; } catch { existing = {}; }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...theme }));
  } catch {
    /* ignore quota */
  }
}

export function applyMainAppThemeToDom(theme: MainAppTheme, root: HTMLElement = document.documentElement): void {
  (Object.keys(MAIN_APP_VAR_MAP) as (keyof MainAppTheme)[]).forEach((key) => {
    MAIN_APP_VAR_MAP[key].forEach((cssVar) => setThemeColorVar(root, cssVar, theme[key]));
  });
}

export function resetMainAppTheme(): MainAppTheme {
  return { ...DEFAULT_MAIN_APP_THEME };
}

// Eager apply on import so saved tokens paint before React mounts.
// Only applies when the user has saved overrides — otherwise the active
// color scheme defined in index.css takes effect.
if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(STORAGE_KEY) !== null) {
      applyMainAppThemeToDom(loadMainAppTheme());
    }
  } catch { /* ignore */ }
}
