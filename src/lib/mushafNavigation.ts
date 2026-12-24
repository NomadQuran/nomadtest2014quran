import { mushafPageRanges } from './mushafEditionPages';
import type { MushafType } from './mushafCatalog';
import { REVELATION_ORDER } from '@/data/mushafRevelationOrder';
import { type SurahInfo } from '@/types/quran';

export type ChapterSort = 'ascending' | 'descending' | 'revelation';
export interface RecentMushafPage { page: number; surah: number; ayah: number }
const HISTORY_KEY = 'mushaf-recent-pages';

/** Use the selected edition's own boundaries, the same ones playback uses. */
export function pageForVerse(surah: number, ayah = 1, type?: MushafType): number | undefined {
  const key = surah * 1000 + ayah;
  const index = mushafPageRanges(type).findIndex(([s, a, es, ea]) => key >= s * 1000 + a && key <= es * 1000 + ea);
  return index < 0 ? undefined : index + 1;
}

export function sortedChapters(chapters: readonly SurahInfo[], order: ChapterSort): SurahInfo[] {
  return [...chapters].sort((a, b) => order === 'revelation'
    ? REVELATION_ORDER[a.number]! - REVELATION_ORDER[b.number]!
    : order === 'descending' ? b.number - a.number : a.number - b.number);
}

export function recentMushafPages(): RecentMushafPage[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(items) ? items.filter((item): item is RecentMushafPage =>
      typeof item?.page === 'number' && item.page >= 1 && item.page <= 604 &&
      typeof item?.surah === 'number' && item.surah >= 1 && item.surah <= 114 && typeof item?.ayah === 'number') : [];
  } catch { return []; }
}

export function recordMushafPage(entry: RecentMushafPage) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...recentMushafPages().filter(item => item.page !== entry.page)].slice(0, 20)));
  } catch { /* Reading remains available when device storage is full. */ }
}