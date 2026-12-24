/**
 * List of CSS custom properties set inline by the theme editor.
 * Removing them lets the [data-scheme] stylesheet rules take effect.
 */
const INLINE_THEME_PROPERTIES = [
  '--primary',
  '--secondary',
  '--accent',
  '--background',
  '--card',
  '--foreground',
  '--muted',
  '--muted-foreground',
  '--border',
  '--input',
  '--ring',
  '--custom-background',
  '--custom-card',
  '--custom-ayah-card',
  '--custom-surah-card',
  '--custom-surah-header',
  '--custom-surah-header-text',
  '--custom-arabic-text',
  '--custom-translation-text',
  '--custom-transliteration-text',
  '--popover',
  '--popover-foreground',
  '--card-foreground',
];

/**
 * Remove all inline theme CSS properties from the root element
 * so that [data-scheme] stylesheet rules take effect cleanly.
 * Also clears the persisted custom theme from localStorage.
 */
export function clearInlineThemeStyles() {
  const root = document.documentElement;
  for (const prop of INLINE_THEME_PROPERTIES) {
    root.style.removeProperty(prop);
  }
  localStorage.removeItem('unified-theme-colors');
}

/**
 * Theme color values may carry an alpha channel ("H S% L% / A").
 * Consumers often append their own alpha (`hsl(var(--tok) / calc(...))`),
 * which produces an invalid double-slash color. To keep both working we
 * store the pure HSL triplet in the variable and expose the picked alpha
 * as a companion `<var>-a` multiplier.
 */
export function setThemeColorVar(root: HTMLElement, cssVar: string, value: string): void {
  if (!value) return;
  const [colorPart, alphaPart] = value.split('/').map((s) => s.trim());
  root.style.setProperty(cssVar, colorPart!);
  if (alphaPart) {
    const a = alphaPart.endsWith('%') ? (parseFloat(alphaPart) || 0) / 100 : parseFloat(alphaPart);
    root.style.setProperty(`${cssVar}-a`, String(Number.isNaN(a) ? 1 : Math.max(0, Math.min(1, a))));
  } else {
    root.style.setProperty(`${cssVar}-a`, '1');
  }
}

export function removeThemeColorVar(root: HTMLElement, cssVar: string): void {
  root.style.removeProperty(cssVar);
  root.style.removeProperty(`${cssVar}-a`);
}
