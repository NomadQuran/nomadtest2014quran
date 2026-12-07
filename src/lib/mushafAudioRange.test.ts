// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import { AUDIO_SPEEDS, AUDIO_REPEATS, pageAudioRange, divisionAudioRange, surahsInAudioRange, normalizeAudioRange } from './mushafAudioRange';

test('Play speed offers all six requested rates including 1.75x', () => {
  expect([...AUDIO_SPEEDS]).toEqual([0.5, 0.75, 1, 1.25, 1.5, 1.75]);
});
test('Verse and range repetition offer one, two, three and an unlimited loop', () => {
  expect([...AUDIO_REPEATS]).toEqual([1, 2, 3, Infinity]);
});
test('PG.594 includes Al-Fajr and Al-Balad, with exact page endpoints', () => {
  expect(pageAudioRange(594)).toEqual({ start: { surah: 89, ayah: 23 }, end: { surah: 90, ayah: 18 } });
  expect(surahsInAudioRange(pageAudioRange(594))).toEqual([89, 90]);
});
test('A verse split across pages is playable from either page', () => {
  expect(pageAudioRange(593).end).toEqual(pageAudioRange(594).start);
  expect(pageAudioRange(594).end).toEqual(pageAudioRange(595).start);
});
test('Final page and final divisions end at An-Nas 114:6', () => {
  expect(pageAudioRange(604)).toEqual({ start: { surah: 112, ayah: 1 }, end: { surah: 114, ayah: 6 } });
  expect(divisionAudioRange('juz', 30)).toEqual({ start: { surah: 78, ayah: 1 }, end: { surah: 114, ayah: 6 } });
  expect(divisionAudioRange('hizb', 60)).toEqual({ start: { surah: 87, ayah: 1 }, end: { surah: 114, ayah: 6 } });
});
test('An end before the start cannot create a reversed playback range', () => {
  expect(normalizeAudioRange({ surah: 90, ayah: 5 }, { surah: 89, ayah: 1 })).toEqual({ start: { surah: 90, ayah: 5 }, end: { surah: 90, ayah: 5 } });
});