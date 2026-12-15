/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import type { CheckerEvent, Tilawa } from '@tilawa/core';
import { evaluateTajweed, tajweedFindings, TAJWEED_CLASSES } from './tilawaTajweed';
const event = (errorClass: CheckerEvent['errorClass'], state: CheckerEvent['state'] = 'confirmed', id = errorClass): CheckerEvent => ({ type: 'checker', v: 1, id, timeMs: 1, state, errorClass, location: { surah: 1, ayah: 1, word: 1 }, confidence: .9 });
describe('Tajweed-only checks', () => {
  for (const rule of TAJWEED_CLASSES) test(`reports confirmed ${rule}`, () => {
    expect(tajweedFindings([event(rule)], 1, 1).findings.map(f => f.errorClass)).toEqual([rule]);
  });
  test('excludes separate pronunciation and memorization errors', () => {
    expect(tajweedFindings([event('short_vowel'), event('consonant_qaf_kaf'), event('wrong_word')], 1, 1).findings).toEqual([]);
  });
  test('withdraws resolved findings and keeps uncertain evidence separate', () => {
    const result = tajweedFindings([event('ghunna'), event('ghunna', 'resolved'), event('qalqalah', 'uncertain')], 1, 1);
    expect(result.findings).toEqual([]);
    expect(result.uncertain.map(f => f.errorClass)).toEqual(['qalqalah']);
  });
  test('ignores findings outside the chosen ayah', () => {
    expect(tajweedFindings([event('ghunna')], 112, 1).findings).toEqual([]);
  });
  test('runs local chunks and flushes final events before disposing', async () => {
    let callback: (e: any) => void; let disposed = false; const rates: number[] = [];
    const fake = { startMemorization: (passage: unknown, policy: any) => {
      expect(passage).toEqual({ surah: 1, fromAyah: 1, toAyah: 1 });
      expect(policy.pronunciation.classes).toEqual(TAJWEED_CLASSES);
      return { subscribe: (fn: any) => { callback = fn; return () => {}; }, pushAudio: async (_s: Float32Array, rate: number) => { rates.push(rate); }, end: async () => { callback(event('ghunna')); }, dispose: () => { disposed = true; } };
    } } as unknown as Tilawa;
    const result = await evaluateTajweed(fake, 1, 1, new Float32Array(6000), 4);
    expect(rates).toEqual([16000, 16000]);
    expect(result.findings).toHaveLength(1);
    expect(result.coverage).toBe(0);
    expect(disposed).toBe(true);
  });
  test('cancellation disposes the session without analyzing more audio', async () => {
    let disposed = false; let pushed = false;
    const fake = { startMemorization: () => ({ subscribe: () => () => {}, pushAudio: async () => { pushed = true; }, dispose: () => { disposed = true; } }) } as unknown as Tilawa;
    const controller = new AbortController(); controller.abort();
    await expect(evaluateTajweed(fake, 1, 1, new Float32Array(6000), 4, controller.signal)).rejects.toThrow();
    expect(pushed).toBe(false); expect(disposed).toBe(true);
  });
  test('coverage counts only observed words in the selected ayah, not an unread prefix', async () => {
    let callback: (e: any) => void;
    const fake = { startMemorization: () => ({
      subscribe: (fn: any) => { callback = fn; return () => {}; },
      pushAudio: async () => {
        callback({ type: 'position', state: 'locked', observed: [{ span: {
          start: { surah: 1, ayah: 1, word: 3 }, end: { surah: 1, ayah: 1, word: 4 },
        } }] });
        callback({ type: 'position', state: 'locked', observed: [{ span: {
          start: { surah: 2, ayah: 1, word: 1 }, end: { surah: 2, ayah: 1, word: 10 },
        } }] });
      }, end: async () => [], dispose: () => {},
    }) } as unknown as Tilawa;
    expect((await evaluateTajweed(fake, 1, 1, new Float32Array(6000), 4)).coverage).toBe(2);
  });
});

import { toRecitationReport } from './tilawaTajweed';
describe('Scorecard from Tilawa evidence', () => {
  const expected = { surah: 1, ayah: 1, phonemes: [], rules: [], words: [0, 1, 2, 3].map(i => ({ text: `w${i}`, index: i, segments: [], phonemes: [], rules: [] })) } as never;
  const ev = (word: number, state: 'confirmed' | 'uncertain') => ({ type: 'checker', v: 1, id: `${word}${state}`, timeMs: 0, state, errorClass: 'ghunna', location: { surah: 1, ayah: 1, word }, confidence: 1 }) as never;
  test('followed words score letters; confirmed alerts lower Tajweed; unfollowed words are missed', () => {
    const r = toRecitationReport(expected, { findings: [ev(2, 'confirmed')], uncertain: [ev(3, 'uncertain')], coverage: 3, totalWords: 4, coveredWords: [1, 2, 3] });
    expect(r.letterScore).toBe(75);
    expect(r.ruleScore).toBe(67);
    expect(r.words.map(w => w.verdict)).toEqual(['correct', 'wrong', 'unsure', 'wrong']);
    expect(r.missedWords).toBe(1);
  });
});
