import { AUDIO_HIZB_STARTS } from '@/data/mushafAudioBoundaries';
import { mushafPageRanges } from './mushafEditionPages';
import type { MushafType } from './mushafCatalog';
import { JUZ_STARTS } from '@/data/juzStarts';
import { surahMap } from '@/data/surahs';

export interface VerseRef { surah: number; ayah: number }
export interface AudioRange { start: VerseRef; end: VerseRef }
export const AUDIO_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75] as const;
export const AUDIO_REPEATS = [1, 2, 3, Infinity] as const;
export const verseOrder = (v: VerseRef) => v.surah * 1000 + v.ayah;
export const quranEnd = (): VerseRef => ({ surah: 114, ayah: 6 });
const ref = (pair: readonly [number, number]): VerseRef => ({ surah: pair[0], ayah: pair[1] });
const previous = (v: VerseRef): VerseRef => v.ayah > 1
  ? { surah: v.surah, ayah: v.ayah - 1 }
  : { surah: v.surah - 1, ayah: surahMap.get(v.surah - 1)?.numberOfAyahs ?? 1 };

export function pageAudioRange(page: number, type?: MushafType): AudioRange {
  const index = Math.min(604, Math.max(1, page)) - 1;
  const bounds = mushafPageRanges(type)[index];
  return { start: { surah: bounds![0], ayah: bounds![1] }, end: { surah: bounds![2], ayah: bounds![3] } };
}
export function divisionAudioRange(kind: 'juz' | 'hizb', number: number): AudioRange {
  const starts = kind === 'juz' ? JUZ_STARTS : AUDIO_HIZB_STARTS.map(ref);
  const index = Math.min(starts.length, Math.max(1, number)) - 1;
  const start = starts[index];
  const next = starts[index + 1];
  return { start: { surah: start!.surah, ayah: start!.ayah }, end: next ? previous(next) : quranEnd() };
}
export function surahsInAudioRange(range: AudioRange): number[] {
  return Array.from({ length: range.end.surah - range.start.surah + 1 }, (_, i) => range.start.surah + i);
}
export function normalizeAudioRange(start: VerseRef, end: VerseRef): AudioRange {
  return { start, end: verseOrder(end) < verseOrder(start) ? start : end };
}