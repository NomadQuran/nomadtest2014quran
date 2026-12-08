/** Word IDs come from the exact source used to compose the New Madina vectors.
 * Source: DigitalKhatt/digitalkhatt-js quran_text_madina.ts (vendored attribution
 * and licenses under scripts/mushaf-builder/digitalkhatt).
 */
export interface MushafReciteWord { surah: number; ayah: number; word: number; text: string }
export const reciteWordKey = (s: number, a: number, w: number) => `${s}:${a}:${w}`;

export async function loadReciteWords(page: number): Promise<MushafReciteWord[]> {
  const { default: pages } = await import('@/data/mushafReciteWords.json');
  const words = pages[page - 1];
  if (!words?.length) throw new Error('Recitation words unavailable for this page.');
  return words;
}

/** Only speech-confirmed words reveal; a current-word indicator alone is not confirmation. */
export function reciteWordHidden(words: ReadonlySet<string>, s: number, a: number, w: number): boolean {
  return w > 0 && !words.has(reciteWordKey(s, a, w));
}

export function previousVerseStart(words: MushafReciteWord[], confirmed: number): number {
  const current = words[Math.max(0, Math.min(confirmed - 1, words.length - 1))];
  if (!current) return 0;
  const start = words.findIndex(w => w.surah === current.surah && w.ayah === current.ayah);
  if (confirmed > start + 1) return Math.max(0, start);
  const previous = words[start - 1];
  return previous ? words.findIndex(w => w.surah === previous.surah && w.ayah === previous.ayah) : 0;
}