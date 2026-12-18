/** A standalone Basmala is identified by its source text, even across page boundaries.
 * Al-Fatiha's numbered first ayah and the existing opening-page styling stay unchanged.
 */
export function isStandaloneBasmala(pages: readonly (readonly string[])[], pageIndex: number, lineIndex: number): boolean {
  return pageIndex > 1 && pages[pageIndex]?.[lineIndex] === 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
}
