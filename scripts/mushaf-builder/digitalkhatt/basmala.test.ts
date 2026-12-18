import { expect, test } from 'bun:test';
import { quranText } from './source/quran_text_madina';
import { isStandaloneBasmala } from './basmala';
import recitePages from '../../../src/data/mushafReciteWords.json';
test('Yunus Bismillah is standalone on page 208 after its page 207 banner', () => {
  expect(quranText[206][14]).toBe('سُورَةُ يُونُسَ');
  expect(isStandaloneBasmala(quranText,207,0)).toBe(true);
  expect(recitePages[207][0]).toMatchObject({ surah:10, ayah:1, word:1, text:'الٓرۚ' });
});
test('all 18 cross-page openings are standalone, not ayah words', () => {
  let total=0;
  quranText.forEach((page,pi) => {
    if (pi && quranText[pi-1].at(-1)?.startsWith('سُورَةُ')) {
      total++;
      expect(isStandaloneBasmala(quranText,pi,0)).toBe(true);
      expect(recitePages[pi][0].word).toBe(1);
      expect(recitePages[pi][0].text).not.toBe('بِسْمِ');
    }
  });
  expect(total).toBe(18);
});
test('ordinary openings still classify, numbered Fatiha and Tawbah content do not', () => {
  expect(isStandaloneBasmala(quranText,603,1)).toBe(true);
  expect(isStandaloneBasmala(quranText,0,1)).toBe(false);
  expect(isStandaloneBasmala(quranText,187,1)).toBe(false);
});
test('Tawbah first ayah is content, not an assumed Bismillah', () => {
  expect(isStandaloneBasmala(quranText,186,1)).toBe(false);
  expect(recitePages[186][0]).toMatchObject({ surah:9, ayah:1, word:1, text:'بَرَا͏ٓءَةࣱ' });
  expect(recitePages[186].find(w=>w.ayah===2&&w.word===1)?.text).toBe('فَسِيحُوا۟');
});
