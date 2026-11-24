import { fetchQcfV4Data } from './tajweedOverlay';
import { loadQcfFont } from './qcfPage';

export interface QcfAyahWord {
  code: string;
  family: string;
  end: boolean;
}

/** Both modes use the same official page-specific glyph stream, never Unicode text. */
export async function loadQcfAyah(surah: number, ayah: number, tajweed: boolean): Promise<QcfAyahWord[]> {
  const verses = await fetchQcfV4Data(surah);
  const verse = verses?.find(v => v.verse_number === ayah);
  if (!verse?.words.length) throw new Error('Ayah glyph data unavailable');
  const words = verse.words.filter(w => w.char_type_name === 'word' || w.char_type_name === 'end');
  if (!words.length || words.some(w => !w.code_v2 || !Number.isInteger(w.page_number) || w.page_number < 1 || w.page_number > 604)) {
    throw new Error('Incomplete ayah glyph data');
  }
  const families = new Map<number, string>();
  await Promise.all([...new Set(words.map(w => w.page_number))].map(async page => {
    families.set(page, await loadQcfFont(page, tajweed));
  }));
  return words.map(w => {
    const family = families.get(w.page_number);
    if (!family) throw new Error('Ayah font unavailable');
    return { code: w.code_v2, family, end: w.char_type_name === 'end' };
  });
}