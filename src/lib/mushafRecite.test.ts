// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import { loadReciteWords, reciteWordHidden, previousVerseStart } from './mushafRecite';
import { confirmWords, textToTokens } from './audio/followAlign';

test('Unread words stay hidden; only a confirmed exact word ID reveals', () => {
  const read = new Set(['112:1:1']);
  expect(reciteWordHidden(read, 112, 1, 1)).toBe(false);
  expect(reciteWordHidden(read, 112, 1, 2)).toBe(true);
  expect(reciteWordHidden(read, 113, 1, 1)).toBe(true);
});
test('Ayah rosettes and Bismillah word-zero groups stay visible', () => {
  expect(reciteWordHidden(new Set(), 112, 1, 0)).toBe(false);
});
test('Final page source IDs match the SVG word numbering across three surahs', async () => {
  const words = await loadReciteWords(604);
  expect(words[0]).toMatchObject({ surah: 112, ayah: 1, word: 1 });
  expect(words[words.length - 1]).toMatchObject({ surah: 114, ayah: 6, word: 3 });
  expect(new Set(words.map(w => w.surah))).toEqual(new Set([112, 113, 114]));
});
test('Previous verse and rewind return to the first visible word of that verse', async () => {
  const words = await loadReciteWords(604);
  expect(previousVerseStart(words, 3)).toBe(0);
  const second = words.findIndex(w => w.ayah === 2);
  expect(previousVerseStart(words, second + 2)).toBe(second);
});
test('Silence and only part of a word do not reveal that word', () => {
  const target = textToTokens(['بِسْمِ']).tokens;
  expect(confirmWords([], [target], 0).position).toBe(0);
  expect(confirmWords(target.slice(0, 2), [target], 0).position).toBe(0);
  expect(confirmWords(target, [target], 0).position).toBe(1);
});
test('Reading a later word cannot reveal a skipped unread word', () => {
  const first = [2, 31, 12, 24, 31], second = [5, 30, 6, 32, 7];
  expect(confirmWords(second, [first, second], 0).position).toBe(0);
  expect(confirmWords([...first, ...second], [first, second], 0)).toEqual({ position: 2, consumed: 10 });
});