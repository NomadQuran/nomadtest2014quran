// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import {
  LEARN_ROUNDS, JOIN_ROUNDS, advance, buildSteps, freshSession, grade, hiddenRange,
  roundDone, stageOf, tapRep, toggleFlag, undoRep, type SessionState, type Step,
} from './memorisationSession';

const day = { from: 5, to: 7 };
const steps = buildSteps(day);
const taps = (state: SessionState, step: Step, n: number) => {
  for (let i = 0; i < n; i++) state = tapRep(state, step);
  return state;
};
/** Fills every round of the current step and stops at marking. */
const finishRounds = (state: SessionState) => {
  while (!state.grading) {
    const step = steps[state.step];
    state = advance(taps(state, step!, 99), steps);
  }
  return state;
};

test('6446 is 6 looking, 4 from memory, 4 looking, 6 from memory: 20 in total', () => {
  expect(LEARN_ROUNDS.map((r) => `${r.mode}:${r.target}`)).toEqual(['look:6', 'memory:4', 'look:4', 'memory:6']);
  expect(LEARN_ROUNDS.reduce((sum, r) => sum + r.target, 0)).toBe(20);
});

test('joining is 3 looking then 3 from memory', () => {
  expect(JOIN_ROUNDS.map((r) => `${r.mode}:${r.target}`)).toEqual(['look:3', 'memory:3']);
});

test('each new ayah is joined to all of today\'s earlier ayahs, inside four stages', () => {
  expect(steps).toEqual([
    { kind: 'prepare' },
    { kind: 'learn', ayah: 5 },
    { kind: 'learn', ayah: 6 },
    { kind: 'join', from: 5, to: 6 },
    { kind: 'learn', ayah: 7 },
    { kind: 'join', from: 5, to: 7 },
    { kind: 'seal' },
    { kind: 'close' },
  ]);
  expect(steps.map(stageOf)).toEqual([0, 1, 1, 1, 1, 1, 2, 3]);
});

test('a tap counts one recitation and Next does nothing until the round is full', () => {
  let state = advance(freshSession(), steps); // Prepare → Learn ayah 5
  const step = steps[state.step];
  state = taps(state, step!, 5);
  expect(state.count).toBe(5);
  expect(advance(state, steps)).toBe(state);
  state = tapRep(state, step!);
  expect(roundDone(state, step!)).toBe(true);
  expect(tapRep(state, step!).count).toBe(6); // never past the target
  state = advance(state, steps);
  expect([state.round, state.count]).toEqual([1, 0]);
});

test('undo takes back one tap, also across rounds', () => {
  let state = advance(freshSession(), steps);
  const step = steps[state.step];
  state = advance(taps(state, step!, 6), steps);
  state = undoRep(state, step!);
  expect([state.round, state.count]).toEqual([0, 5]);
});

test('marking appears only after the last from-memory round', () => {
  let state = advance(freshSession(), steps);
  const step = steps[state.step];
  for (let round = 0; round < 3; round++) {
    state = advance(taps(state, step!, 99), steps);
    expect(state.grading).toBe(false);
  }
  state = advance(taps(state, step!, 99), steps);
  expect(state.grading).toBe(true);
  expect(state.step).toBe(1);
});

test('"Needed help" repeats the last from-memory round for as long as it takes', () => {
  let state = finishRounds(advance(freshSession(), steps));
  for (let attempt = 1; attempt <= 5; attempt++) {
    state = grade(state, steps, false);
    expect([state.step, state.round, state.count, state.grading]).toEqual([1, 3, 0, false]);
    expect(state.tries).toBe(attempt);
    state = finishRounds(state);
  }
  expect(state.misses['learn:5']).toBe(5);
  state = grade(state, steps, true);
  expect([state.step, state.round, state.count, state.tries]).toEqual([2, 0, 0, 0]);
});

test('only the right ayahs are covered', () => {
  const at = (step: number, round: number, grading = false) =>
    hiddenRange(steps[step]!, { ...freshSession(), step, round, grading }, day);
  expect(at(1, 0)).toBeNull(); // looking
  expect(at(1, 1)).toEqual({ from: 5, to: 5 }); // 6446 from memory: just this ayah
  expect(at(4, 3)).toEqual({ from: 7, to: 7 });
  expect(at(5, 0)).toBeNull();
  expect(at(5, 1)).toEqual({ from: 5, to: 7 }); // joining from memory: all of today's so far
  expect(at(3, 1)).toEqual({ from: 5, to: 6 });
  expect(at(6, 0)).toEqual({ from: 5, to: 7 }); // seal: the whole portion
  expect(at(6, 0, true)).toBeNull(); // shown again while marking
});

test('the seal is marked by the learner and a miss keeps them at the seal', () => {
  let state: SessionState = { ...freshSession(), step: 6 };
  state = advance(state, steps);
  expect(state.grading).toBe(true);
  state = grade(state, steps, false);
  expect([state.step, state.grading, state.tries]).toEqual([6, false, 1]);
  state = grade(advance(state, steps), steps, true);
  expect(steps[state.step]!.kind).toBe('close');
});

test('tapping a word flags it and tapping again clears it', () => {
  let state = toggleFlag(toggleFlag(freshSession(), 5, 3), 5, 1);
  expect(state.flags).toEqual({ 5: [1, 3] });
  state = toggleFlag(toggleFlag(state, 5, 3), 5, 1);
  expect(state.flags).toEqual({});
});
