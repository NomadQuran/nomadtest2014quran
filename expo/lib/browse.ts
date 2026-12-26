import { surahByNumber, surahs, type Surah } from "./surahs";

export type Place = { surah: number; ayah: number };

/** Where each of the 30 Juz begins, copied from the website's list. */
export const JUZ_STARTS: (Place & { juz: number })[] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
].map(([surah, ayah], index) => ({ juz: index + 1, surah: surah as number, ayah: ayah as number }));

/** The Juz a verse belongs to, 1 to 30. */
export function juzOf(place: Place): number {
  for (let i = JUZ_STARTS.length - 1; i >= 0; i -= 1) {
    const start = JUZ_STARTS[i]!;
    if (place.surah > start.surah || (place.surah === start.surah && place.ayah >= start.ayah)) return start.juz;
  }
  return 1;
}

/** Latin text as people type it: no case, spaces, hyphens or apostrophes. */
function fold(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Arabic text without vowel marks, with the alef forms written alike. */
function foldArabic(text: string): string {
  return text
    .replace(/[\u064b-\u065f\u0670\u0640\s]+/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627");
}

const index = surahs.map((surah) => ({
  surah,
  name: fold(surah.name),
  // The same name without its leading article, so "baqarah" ranks like "al-baqarah".
  bare: fold(surah.name.replace(/^(al|an|ar|as|ash|at|az|ad|adh)[-\s]/i, "")),
  meaning: fold(surah.meaning),
  arabic: foldArabic(surah.arabic),
}));

/** Surahs matching a number, a name, a meaning or Arabic lettering, the closest first. */
export function searchSurahs(query: string): Surah[] {
  const latin = fold(query);
  const arabic = foldArabic(query.replace(/[^\u0600-\u06ff]+/g, ""));
  if (!latin && !arabic) return surahs;
  const ranked: { surah: Surah; rank: number }[] = [];
  for (const entry of index) {
    let rank = -1;
    if (latin) {
      if (/^\d+$/.test(latin)) {
        const number = String(entry.surah.number);
        rank = number === String(Number(latin)) ? 0 : number.startsWith(latin) ? 1 : -1;
      } else if (entry.name === latin || entry.bare === latin) rank = 0;
      else if (entry.name.startsWith(latin) || entry.bare.startsWith(latin)) rank = 1;
      else if (entry.name.includes(latin)) rank = 2;
      else if (entry.meaning.includes(latin)) rank = 3;
    }
    if (rank < 0 && arabic && entry.arabic.includes(arabic)) rank = 1;
    if (rank >= 0) ranked.push({ surah: entry.surah, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank || a.surah.number - b.surah.number).map((entry) => entry.surah);
}

/**
 * A verse typed as "2:255", "2 255" or "kahf 10". Nothing when the surah is unknown or it has no such verse.
 */
export function parseReference(query: string): Place | null {
  const match = /^\s*(.+?)\s*[:.,\s]\s*(\d{1,3})\s*$/.exec(query);
  if (!match) return null;
  const [, first, last] = match;
  const surah = /^\d+$/.test(first!) ? surahByNumber(Number(first)) : fold(first!) ? searchSurahs(first!)[0] : undefined;
  const ayah = Number(last);
  if (!surah || ayah < 1 || ayah > surah.ayahs) return null;
  return { surah: surah.number, ayah };
}

/** The verse number someone typed, when the surah has that verse. */
export function parseAyah(text: string, surah: Surah): number | null {
  const digits = text.replace(/[^\d]+/g, "");
  if (!digits) return null;
  const ayah = Number(digits);
  return ayah >= 1 && ayah <= surah.ayahs ? ayah : null;
}

type Listener = (place: Place) => void;
const listeners = new Set<Listener>();

/** Asks the open surah to move to a verse. */
export function requestJump(place: Place) {
  listeners.forEach((listener) => listener(place));
}

export function onJump(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
