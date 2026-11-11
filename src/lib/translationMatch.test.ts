// @ts-ignore bun test runner types
import { describe, it, expect } from 'bun:test';
import { matchScore, PASS_THRESHOLD } from './translationMatch';

const ref = 'All praise is for Allah who gave us life after having taken it from us and unto Him is the resurrection.';
describe('matchScore', () => {
  it('passes a close paraphrase', () => {
    expect(matchScore('all praise to god who gave us life after taking it and to him is the resurrection', ref)).toBeGreaterThanOrEqual(PASS_THRESHOLD);
  });
  it('fails an unrelated answer', () => {
    expect(matchScore('I am going to the market today', ref)).toBeLessThan(0.3);
  });
});
