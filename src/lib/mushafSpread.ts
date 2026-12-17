/** Open-book pairing for the 604-page Mushaf: the odd page sits on the right, the following even page on the left. */
export const MUSHAF_LAST_PAGE = 604;

// Check both dimensions: a wide phone in landscape must still stay single-page.
export const MUSHAF_LARGE_SCREEN = '(min-width: 580px) and (min-height: 580px)';
export const MUSHAF_WIDE_SCREEN = '(min-width: 900px) and (min-height: 580px) and (min-aspect-ratio: 11/10)';

export function shouldShowMushafSpread(mode: 'auto' | 'single' | 'double', largeScreen: boolean, wideScreen: boolean): boolean {
  return largeScreen && (mode === 'double' || (mode === 'auto' && wideScreen));
}

export function spreadPages(page: number): { right: number; left: number } {
  const right = page % 2 === 1 ? page : page - 1;
  return { right, left: Math.min(right + 1, MUSHAF_LAST_PAGE) };
}

/** Next page to open: one page forward, or the first page of the following pair in book view. */
export function nextMushafPage(page: number, spread: boolean): number {
  if (!spread) return Math.min(page + 1, MUSHAF_LAST_PAGE);
  const { right } = spreadPages(page);
  return right + 2 > MUSHAF_LAST_PAGE ? page : right + 2;
}

/** Previous page to open: one page back, or the first page of the preceding pair in book view. */
export function prevMushafPage(page: number, spread: boolean): number {
  if (!spread) return Math.max(page - 1, 1);
  const { right } = spreadPages(page);
  return right - 2 < 1 ? page : right - 2;
}
