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
