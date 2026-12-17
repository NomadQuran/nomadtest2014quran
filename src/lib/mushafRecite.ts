/** Word IDs come from the exact source used to compose the New Madina vectors.
 * Source: DigitalKhatt/digitalkhatt-js quran_text_madina.ts (vendored attribution
 * and licenses under scripts/mushaf-builder/digitalkhatt).
 */
export interface MushafReciteWord { surah: number; ayah: number; word: number; text: string }
export const reciteWordKey = (s: number, a: number, w: number) => `${s}:${a}:${w}`;

export async function loadRecitePages(): Promise<MushafReciteWord[][]> {
  const { default: pages } = await import('@/data/mushafReciteWords.json');
  return pages;
}

export async function loadReciteWords(page: number): Promise<MushafReciteWord[]> {
  const pages = await loadRecitePages();
  const words = pages[page - 1];
  if (!words?.length) throw new Error('Recitation words unavailable for this page.');
  return words;
}

/** Speech confirmation or an explicit hint reveals; highlighting alone never reveals. */
export function reciteWordHidden(words: ReadonlySet<string>, s: number, a: number, w: number): boolean {
  return w > 0 && !words.has(reciteWordKey(s, a, w));
}

export function revealReciteHint(words: readonly MushafReciteWord[], revealed: ReadonlySet<string>, wholeAyah: boolean): Set<string> {
  const next = new Set(revealed);
  const first = words.find(w => !next.has(reciteWordKey(w.surah, w.ayah, w.word)));
  if (!first) return next;
  for (const w of words) {
    if (wholeAyah ? w.surah === first.surah && w.ayah === first.ayah : w === first) {
      next.add(reciteWordKey(w.surah, w.ayah, w.word));
    }
  }
  return next;
}