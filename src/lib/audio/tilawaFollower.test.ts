// @ts-ignore -- Tests run with Bun.
import { describe, it, expect, mock } from 'bun:test';
mock.module('@tilawa/core/web', () => ({ createTilawa: () => undefined, prepareMicrophone: () => undefined }));
const { advanceTo, surahSegment, matchPagePosition, followPage } = await import('./tilawaFollower');
import type { PositionEvent, PositionCandidate } from '@tilawa/core';
const w = (surah: number, ayah: number, word: number) => ({ surah, ayah, word, text: '' });
const page = [w(96, 19, 1), w(96, 19, 2), w(97, 1, 1), w(97, 1, 2), w(97, 2, 1)];
const candidate = (surah: number, ayah: number, word: number, from = word): PositionCandidate => ({
  word: { surah, ayah, word }, span: { start: { surah, ayah, word: from }, end: { surah, ayah, word } }, confidence: 0.9, cost: 0.02, per: 0.02,
});
const event = (...observed: PositionCandidate[]): PositionEvent => ({
  type: 'position', v: 1, timeMs: 1000, referenceVersion: 'test', expected: null, state: 'locked', observed,
});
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
  it('acquires the second surah without revealing the first surah', () => {
    expect(matchPagePosition(page, event(candidate(97, 1, 2, 1)))).toEqual({ index: 3, from: 2, surah: 97 });
  });
  it('starts at any ayah without revealing earlier unread ayahs', () => {
    expect(matchPagePosition(page, event(candidate(97, 2, 1)))).toEqual({ index: 4, from: 4, surah: 97 });
  });
  it('ignores other surahs while focused', () => {
    expect(matchPagePosition(page, event(candidate(96, 19, 2, 1)), 97)).toBeUndefined();
  });
  it('resolves a shared opening only when one fitting page location remains', () => {
    const ambiguous = { ...event(candidate(97, 1, 2, 1), candidate(10, 10, 2, 1)), state: 'ambiguous' as const };
    expect(matchPagePosition(page, ambiguous)).toEqual({ index: 3, from: 2, surah: 97 });
    expect(matchPagePosition(page, { ...ambiguous, observed: [candidate(97, 1, 2, 1), candidate(96, 19, 2, 1)] })).toBeUndefined();
  });
  it('does not reveal words for uncertain, poor-fit or off-page speech', () => {
    expect(matchPagePosition(page, { ...event(candidate(97, 1, 2, 1)), state: 'acquiring' })).toBeUndefined();
    expect(matchPagePosition(page, event({ ...candidate(97, 1, 2, 1), per: 0.9 }))).toBeUndefined();
    expect(matchPagePosition(page, event(candidate(99, 1, 2, 1)))).toBeUndefined();
  });
  it('keeps one microphone across surahs and ignores events after stopping', async () => {
    let receive: (e: PositionEvent) => void = () => undefined;
    let listens = 0, stops = 0, disposed = 0;
    const engine = {
      startFreeRecitation: () => ({ subscribe: (fn: typeof receive) => { receive = fn; }, dispose: () => { disposed++; } }),
      listen: async () => { listens++; return { stop: async () => { stops++; receive(event(candidate(97, 2, 1))); } }; },
    };
    const read: number[] = [];
    const follow = await followPage(engine as unknown as Parameters<typeof followPage>[0], page, index => { read.push(index); }, () => undefined);
    receive(event(candidate(96, 19, 1)));
    receive(event(candidate(97, 1, 1))); // another surah before the focused one ends
    receive(event(candidate(96, 19, 2, 1)));
    receive(event(candidate(97, 1, 2, 1)));
    receive(event(candidate(96, 19, 1))); // no backward jump
    await follow.stop(); await follow.stop();
    expect(read).toEqual([0, 1, 3]);
    expect(listens).toBe(1); expect(stops).toBe(1); expect(disposed).toBe(1);
  });
});
