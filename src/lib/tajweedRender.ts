import { toColrv2TajweedHtml, ensureColrv2TajweedForSurah } from './tajweedOverlay';

// Module-level dedupe so we don't re-trigger the (async) font ensure
// for the same surah on every render.
const ensuredSurahs = new Set<number>();

export interface ApplyOpts {
  /** When true, skip the dark transform (e.g. solid white/beige cards). */
  forceLight?: boolean | undefined;
}

/**
 * Single source of truth for applying the global Tajweed color mode to a
 * tajweed HTML string built by buildTajweedForSurah. Mirrors the SurahPage
 * render pipeline exactly:
 *   - 'light' → returns html unchanged (QCF V4 COLRv1 default palette).
 *   - 'dark'  → rewrites font-family to the COLRv2 dark palette variant and
 *               lazily ensures the dark fonts are registered for the surah.
 */
export function applyTajweedMode(
  html: string,
  surahNumber: number | undefined,
  mode: 'dark' | 'light',
  opts: ApplyOpts = {},
): string {
  if (!html) return html;
  if (mode !== 'dark' || opts.forceLight) return html;
  if (typeof surahNumber === 'number' && surahNumber > 0 && !ensuredSurahs.has(surahNumber)) {
    ensuredSurahs.add(surahNumber);
    ensureColrv2TajweedForSurah(surahNumber).catch(() => {
      ensuredSurahs.delete(surahNumber);
    });
  }
  return toColrv2TajweedHtml(html);
}
