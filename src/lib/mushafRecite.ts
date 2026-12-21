import type { DigitalKhattEdition } from './mushafCatalog';

/** Word IDs come from the exact source used to compose each edition's vectors.
 * Source: DigitalKhatt/digitalkhatt-js quran_text_madina.ts and quran_text_old_madinah.ts (vendored attribution
 * and licenses under scripts/mushaf-builder/digitalkhatt).
 */
export interface MushafReciteWord { surah: number; ayah: number; word: number; text: string }
export const reciteWordKey = (s: number, a: number, w: number) => `${s}:${a}:${w}`;

let oldMadinaPages: Promise<MushafReciteWord[][]> | undefined;
/** Each edition follows the words of its own pages, so page turns land where that edition breaks. */
export async function loadRecitePages(edition: DigitalKhattEdition = 'madani_1421'): Promise<MushafReciteWord[][]> {
  if (edition === 'madani_1405') {
    oldMadinaPages ??= import('@/data/mushafReciteWordsOldMadina.json').then(({ default: pages }) =>
      (pages as [number, number, number, string][][]).map(page => page.map(([surah, ayah, word, text]) => ({ surah, ayah, word, text }))));
    oldMadinaPages.catch(() => { oldMadinaPages = undefined; });
    return oldMadinaPages;
  }
  const { default: pages } = await import('@/data/mushafReciteWords.json');
  return pages;
}

export async function loadReciteWords(page: number, edition: DigitalKhattEdition = 'madani_1421'): Promise<MushafReciteWord[]> {
  const pages = await loadRecitePages(edition);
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