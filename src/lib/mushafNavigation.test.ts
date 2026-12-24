/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { pageForVerse, sortedChapters } from './mushafNavigation';
import { surahList } from '@/data/surahs';

describe('Mushaf chapter navigation', () => {
  it('maps every chapter to its actual New Madina opening page', () => {
    expect(surahList.filter(s => pageForVerse(s.number) === undefined)).toEqual([]);
    expect(pageForVerse(1)).toBe(1);
    expect(pageForVerse(2)).toBe(2);
    expect(pageForVerse(114)).toBe(604);
  });
  it('opens verse bookmarks on the page containing that verse', () => {
    expect(pageForVerse(99, 1)).toBe(599);
    expect(pageForVerse(1, 2)).toBe(1);
    expect(pageForVerse(115, 1)).toBeUndefined();
  });
  it('follows the Madani 1405 page breaks when that edition is read', () => {
    // 1405 keeps At-Tin and Al-'Alaq whole on page 597; 1421 runs Al-'Alaq onto 598.
    expect(pageForVerse(95, 1, 'madani_1405')).toBe(597);
    expect(pageForVerse(96, 19, 'madani_1405')).toBe(597);
    expect(pageForVerse(96, 19, 'madani_1421')).toBe(598);
    expect(pageForVerse(94, 8, 'madani_1405')).toBe(596);
    expect(surahList.filter(s => pageForVerse(s.number, 1, 'madani_1405') === undefined)).toEqual([]);
  });
  it('sorts chapters in either direction without changing the source list', () => {
    expect(sortedChapters(surahList, 'ascending')[0]!.number).toBe(1);
    expect(sortedChapters(surahList, 'descending')[0]!.number).toBe(114);
    expect(surahList[0]!.number).toBe(1);
  });
  it('uses sourced revelation order rather than Meccan/Medinan grouping', () => {
    expect(sortedChapters(surahList, 'revelation')[0]!.number).toBe(96);
    expect(sortedChapters(surahList, 'revelation')[113]!.number).toBe(110);
  });
});