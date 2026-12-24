// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import { juzAyahTotals, juzOfAyah, juzProgress, pickTodayPlan } from './learnHub';

test('the 30 juz together hold all 6236 ayahs', () => {
  const totals = juzAyahTotals();
  expect(totals.length).toBe(30);
  expect(totals.reduce((a, b) => a + b, 0)).toBe(6236);
  expect(totals[0]).toBe(148); // Al-Fatihah 7 + Al-Baqarah 1–141
});

test('a verse belongs to the juz that starts at or before it', () => {
  expect(juzOfAyah(2, 141)).toBe(1);
  expect(juzOfAyah(2, 142)).toBe(2);
  expect(juzOfAyah(114, 6)).toBe(30);
});

test('Journey counts each learned ayah once and ignores unlearned ones', () => {
  const rows = juzProgress([
    { surahNumber: 1, ayahNumber: 1, level: 1 },
    { surahNumber: 1, ayahNumber: 1, level: 3 },
    { surahNumber: 1, ayahNumber: 2, level: 0 },
    { surahNumber: 114, ayahNumber: 1, level: 5 },
  ]);
  expect(rows[0]!.learned).toBe(1);
  expect(rows[29]!.learned).toBe(1);
});

test('Today shows one plan: the last opened surah if unfinished, else the newest unfinished', () => {
  const done = { surahNumber: 112, ayahsPerDay: 4, startDate: '2026-12-20', completedDays: [1] };
  const older = { surahNumber: 67, ayahsPerDay: 3, startDate: '2026-12-01', completedDays: [1] };
  const newer = { surahNumber: 78, ayahsPerDay: 5, startDate: '2026-12-10', completedDays: [] };
  expect(pickTodayPlan([done], 112)).toBeNull();
  expect(pickTodayPlan([done, older, newer], 112)?.plan.surahNumber).toBe(78);
  const today = pickTodayPlan([done, older, newer], 67);
  expect(today?.plan.surahNumber).toBe(67);
  expect(today?.next.day).toBe(2);
  expect([today?.next.from, today?.next.to]).toEqual([4, 6]);
});
