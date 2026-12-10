// @ts-ignore -- Tests run with Bun.
import { describe, it, expect, mock } from 'bun:test';
mock.module('@tilawa/core/web', () => ({ createTilawa: () => undefined, prepareMicrophone: () => undefined }));
const { advanceTo, surahSegment } = await import('./tilawaFollower');
const w = (surah: number, ayah: number, word: number) => ({ surah, ayah, word, text: '' });
const page = [w(96, 19, 1), w(96, 19, 2), w(97, 1, 1), w(97, 1, 2), w(97, 2, 1)];
describe('tilawa follower helpers', () => {
  it('splits a page into one-surah passages', () => {
    expect(surahSegment(page, 0)).toEqual({ end: 1, passage: { surah: 96, fromAyah: 19, toAyah: 19 } });
    expect(surahSegment(page, 2)).toEqual({ end: 4, passage: { surah: 97, fromAyah: 1, toAyah: 2 } });
  });
  it('only moves forward to recited page words', () => {
    expect(advanceTo(page, 2, { surah: 97, ayah: 2, word: 1 })).toBe(4);
    expect(advanceTo(page, 3, { surah: 96, ayah: 19, word: 1 })).toBe(3);
    expect(advanceTo(page, 1, { surah: 2, ayah: 1, word: 1 })).toBe(1);
  });
});
