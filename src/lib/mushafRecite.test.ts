// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import { loadReciteWords, reciteWordHidden, revealReciteHint } from './mushafRecite';
import { confirmWords, confirmFrameWords, textToTokens, followerWordTokens } from './audio/followAlign';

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
test('The single arrow reveals exactly the next hidden word without speech', async () => {
  const words = await loadReciteWords(604);
  const revealed = revealReciteHint(words, new Set(['112:1:1']), false);
  expect([...revealed]).toEqual(['112:1:1', '112:1:2']);
  expect(reciteWordHidden(revealed, 112, 1, 3)).toBe(true);
});
test('The double arrow reveals the remaining full ayah, not the following ayah', async () => {
  const words = await loadReciteWords(604);
  const revealed = revealReciteHint(words, new Set(['112:1:1']), true);
  expect([...revealed]).toEqual(['112:1:1', '112:1:2', '112:1:3', '112:1:4']);
  expect(reciteWordHidden(revealed, 112, 2, 1)).toBe(true);
  expect([...revealReciteHint(words, revealed, false)]).toContain('112:2:1');
});
test('Manual hints do not confirm skipped words to the speech follower', () => {
  const first = [2, 31, 12, 24, 31], second = [5, 30, 6, 32, 7];
  expect(confirmWords(second, [first, second], 0).position).toBe(0);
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
test('Printed silent article letters and vowel carriers do not block spoken Bismillah words', () => {
  expect(followerWordTokens('ٱللَّهِ')).toEqual([23, 23, 30, 26, 31]);
  expect(followerWordTokens('ٱلرَّحْمَٰنِ')).toEqual([10, 10, 30, 6, 24, 30, 25, 31]);
  expect(followerWordTokens('ٱلرَّحِيمِ')).toEqual([10, 10, 30, 6, 31, 24, 31]);
  const spoken = [2,31,12,24,31, 30,23,23,30,26,31, 30,10,10,30,6,24,30,25,31, 10,10,30,6,31,24,31];
  expect(confirmWords(spoken, ['بِسْمِ','ٱللَّهِ','ٱلرَّحْمَٰنِ','ٱلرَّحِيمِ'].map(followerWordTokens), 0).position).toBe(4);
});
test('Overlapping microphone frames cannot reveal an identical next word twice', () => {
  const word = [2,31,12,24,31];
  const frames = [0,2,2,31,31,12,24,31,0];
  const first = confirmFrameWords(frames, [word,word], 0, 0);
  expect(first.position).toBe(1);
  expect(confirmFrameWords(frames, [word,word], 1, first.consumedFrame).position).toBe(1);
  expect(confirmFrameWords([...frames,2,31,12,24,31,0], [word,word], 1, first.consumedFrame).position).toBe(2);
});