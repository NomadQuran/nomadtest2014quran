// @ts-ignore bun test runner types (matches the project's existing test convention)
import { describe, test, expect } from 'bun:test';
import { UMAL_LESSONS, findUmalLesson } from './umalTafsir';

describe('Complete Sheikh Umal Tafsir collection', () => {
  test('contains every cashar from 1 through 250 exactly once', () => {
    expect(UMAL_LESSONS.map(l => l.lesson)).toEqual(Array.from({ length: 250 }, (_, i) => i + 1));
    expect(new Set(UMAL_LESSONS.map(l => l.url)).size).toBe(250);
  });
  test('lesson 209 covers the missing Jaathiyah and Ahqaf source range', () => {
    expect(findUmalLesson(45, 32)?.lesson).toBe(209);
    expect(findUmalLesson(45, 37)?.lesson).toBe(209);
    expect(findUmalLesson(46, 1)?.lesson).toBe(209);
    expect(findUmalLesson(46, 20)?.lesson).toBe(209);
    expect(findUmalLesson(46, 21)?.lesson).toBe(210);
  });
  test('lesson 223 covers the missing Waqiah and Hadid source range', () => {
    expect(findUmalLesson(56, 75)?.lesson).toBe(223);
    expect(findUmalLesson(56, 96)?.lesson).toBe(223);
    expect(findUmalLesson(57, 1)?.lesson).toBe(223);
    expect(findUmalLesson(57, 15)?.lesson).toBe(223);
    expect(findUmalLesson(57, 16)?.lesson).toBe(224);
  });
  test('uncertain source labels do not assign unrelated recordings', () => {
    expect(findUmalLesson(49, 1)).toBeNull();
    expect(findUmalLesson(49, 3)).toBeNull();
    expect(findUmalLesson(64, 10)).toBeNull();
    expect(findUmalLesson(65, 1)).toBeNull();
    expect(findUmalLesson(65, 6)).toBeNull();
    expect(findUmalLesson(49, 4)?.lesson).toBe(214);
    expect(findUmalLesson(50, 1)?.lesson).toBe(215);
    expect(findUmalLesson(65, 7)?.lesson).toBe(231);
  });
  test('includes both the opening and final Quran passages', () => {
    expect(findUmalLesson(1, 1)?.lesson).toBe(1);
    expect(findUmalLesson(114, 6)?.lesson).toBe(250);
    expect(findUmalLesson(114, 7)).toBeNull();
  });
});