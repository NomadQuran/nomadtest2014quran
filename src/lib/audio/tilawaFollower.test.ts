// @ts-ignore -- Tests run with Bun.
import { describe, it, expect, mock } from 'bun:test';
mock.module('@tilawa/core/web', () => ({ createTilawa: () => undefined, prepareMicrophone: () => undefined }));
const { advanceTo, surahSegment, matchPagePosition, followPage, followMushafPages } = await import('./tilawaFollower');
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


describe('continuous Mushaf page following', () => {
  function fakeEngine() {
    let receive: (e: PositionEvent) => void = () => undefined;
    const counts = { microphones: 0, sessions: 0, stops: 0, disposed: 0 };
    const engine = {
      startFreeRecitation: () => { counts.sessions++; return { subscribe: (fn: typeof receive) => { receive = fn; }, dispose: () => { counts.disposed++; } }; },
      listen: async () => { counts.microphones++; return { stop: async () => { counts.stops++; } }; },
    };
    return { engine: engine as unknown as Parameters<typeof followMushafPages>[0], counts, emit: (c: PositionCandidate) => receive(event(c)) };
  }
  it('turns immediately, follows across a split ayah and never restarts the microphone', async () => {
    const fake = fakeEngine();
    const pages = [[w(2, 1, 1), w(2, 1, 2)], [w(2, 1, 3), w(2, 2, 1)]];
    const read: number[][] = [], turns: number[] = [];
    const follower = await followMushafPages(fake.engine, pages, 1, (p, i, from) => read.push([p, i, from]), p => turns.push(p), () => { throw Error('premature completion'); }, e => { throw e; });
    fake.emit(candidate(2, 1, 2)); // Mid-page start must not reveal the unread prefix.
    expect(turns).toEqual([2]);
    expect(fake.counts.stops).toBe(0);
    fake.emit(candidate(2, 1, 2)); // Stale last-page position cannot confirm a new-page word.
    fake.emit(candidate(2, 1, 3, 1));
    expect(read).toEqual([[1, 1, 1], [2, 0, 0]]);
    expect(fake.counts.microphones).toBe(1); expect(fake.counts.sessions).toBe(1);
    await follower.stop(); fake.emit(candidate(2, 2, 1));
    expect(read).toHaveLength(2); expect(fake.counts.stops).toBe(1);
  });
  it('advances exactly one printed page across the facing page and then the next spread', async () => {
    const fake = fakeEngine();
    const pages = Array.from({ length: 6 }, (_, i) => [w(2, i + 1, 1)]);
    const turns: number[] = [];
    const follower = await followMushafPages(fake.engine, pages, 3, () => undefined, p => turns.push(p), () => undefined, e => { throw e; });
    fake.emit(candidate(2, 3, 1)); fake.emit(candidate(2, 4, 1));
    expect(turns).toEqual([4, 5]); expect(fake.counts.stops).toBe(0);
    await follower.stop();
  });
  it('completes only at the final word on page 604 and releases the session once', async () => {
    const fake = fakeEngine();
    const pages = Array.from({ length: 604 }, () => [w(114, 6, 1), w(114, 6, 3)]);
    let completed = 0;
    const turns: number[] = [];
    let follower: Awaited<ReturnType<typeof followMushafPages>>;
    follower = await followMushafPages(fake.engine, pages, 604, () => undefined, p => turns.push(p), () => { completed++; void follower.stop(); }, e => { throw e; });
    fake.emit(candidate(114, 6, 1)); expect(completed).toBe(0);
    fake.emit(candidate(114, 6, 3)); await follower.stop();
    expect(completed).toBe(1); expect(turns).toEqual([]);
    expect(fake.counts.stops).toBe(1); expect(fake.counts.disposed).toBe(1);
    fake.emit(candidate(114, 6, 3)); expect(completed).toBe(1);
  });
  it('changes surah focus at a page boundary without inventing an unread prefix', async () => {
    const fake = fakeEngine();
    const pages = [[w(96, 19, 2)], [w(97, 1, 1), w(97, 1, 2), w(97, 2, 1)]];
    const read: number[][] = [];
    const follower = await followMushafPages(fake.engine, pages, 1, (p, i, from) => read.push([p, i, from]), () => undefined, () => undefined, e => { throw e; });
    fake.emit(candidate(96, 19, 2)); fake.emit(candidate(97, 1, 2));
    expect(read).toEqual([[1, 0, 0], [2, 1, 1]]);
    await follower.stop();
  });
});
