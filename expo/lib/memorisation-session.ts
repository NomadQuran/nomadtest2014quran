/**
 * Daily 6446 memorisation session state machine (pure transitions + AsyncStorage helpers).
 *
 * Driven completely by learner taps:
 * - Prepare (listen & read today's portion)
 * - Learn (6446: 6 looking, 4 memory, 4 looking, 6 memory per ayah)
 * - Join (3x3: 3 looking, 3 memory joining all of today's ayahs so far)
 * - Seal (whole portion from memory)
 * - Close (marks the plan day completed)
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

export type RoundMode = "look" | "memory";

export type Round = {
  mode: RoundMode;
  target: number;
};

/** 6446: 6 looking, 4 from memory, 4 looking, 6 from memory. */
export const LEARN_ROUNDS: readonly Round[] = [
  { mode: "look", target: 6 },
  { mode: "memory", target: 4 },
  { mode: "look", target: 4 },
  { mode: "memory", target: 6 },
];

/** 3x3 joining: 3 looking, then 3 from memory. */
export const JOIN_ROUNDS: readonly Round[] = [
  { mode: "look", target: 3 },
  { mode: "memory", target: 3 },
];

export type DayRange = {
  from: number;
  to: number;
};

export type Step =
  | { kind: "prepare" }
  | { kind: "learn"; ayah: number }
  | { kind: "join"; from: number; to: number }
  | { kind: "seal" }
  | { kind: "close" };

export const STAGES = ["Prepare", "Learn", "Seal", "Close"] as const;

export type SessionState = {
  step: number;
  round: number;
  count: number;
  grading: boolean;
  tries: number;
  /** 0-based word indices flagged as slips, keyed by ayah number string. */
  flags: Record<string, number[]>;
  /** Number of "Needed help" marks per step key. */
  misses: Record<string, number>;
};

export function freshSession(): SessionState {
  return {
    step: 0,
    round: 0,
    count: 0,
    grading: false,
    tries: 0,
    flags: {},
    misses: {},
  };
}

export function buildSteps({ from, to }: DayRange): Step[] {
  const safeFrom = Math.max(1, Math.round(from));
  const safeTo = Math.max(safeFrom, Math.round(to));
  const steps: Step[] = [{ kind: "prepare" }];
  for (let ayah = safeFrom; ayah <= safeTo; ayah++) {
    steps.push({ kind: "learn", ayah });
    if (ayah > safeFrom) steps.push({ kind: "join", from: safeFrom, to: ayah });
  }
  steps.push({ kind: "seal" }, { kind: "close" });
  return steps;
}

export function roundsFor(step: Step): readonly Round[] {
  if (step.kind === "learn") return LEARN_ROUNDS;
  if (step.kind === "join") return JOIN_ROUNDS;
  return [];
}

export function stageOf(step: Step): number {
  if (step.kind === "prepare") return 0;
  if (step.kind === "seal") return 2;
  if (step.kind === "close") return 3;
  return 1;
}

export function stepKey(step: Step): string {
  if (step.kind === "learn") return `learn:${step.ayah}`;
  if (step.kind === "join") return `join:${step.from}-${step.to}`;
  return step.kind;
}

export function focusRange(step: Step, day: DayRange): DayRange {
  if (step.kind === "learn") return { from: step.ayah, to: step.ayah };
  if (step.kind === "join") return { from: step.from, to: step.to };
  return day;
}

export function hiddenRange(step: Step, state: SessionState, day: DayRange): DayRange | null {
  if (state.grading) return null;
  if (step.kind === "seal") return day;
  const round = roundsFor(step)[state.round];
  if (!round || round.mode !== "memory") return null;
  return focusRange(step, day);
}

export function tapRep(state: SessionState, step: Step): SessionState {
  const round = roundsFor(step)[state.round];
  if (!round || state.grading || state.count >= round.target) return state;
  return { ...state, count: state.count + 1 };
}

export function undoRep(state: SessionState, step: Step): SessionState {
  const rounds = roundsFor(step);
  if (rounds.length === 0) return state.grading ? { ...state, grading: false } : state;
  if (state.grading) return { ...state, grading: false, count: Math.max(0, rounds[state.round]!.target - 1) };
  if (state.count > 0) return { ...state, count: state.count - 1 };
  if (state.round > 0) {
    const prevRound = rounds[state.round - 1]!;
    return { ...state, round: state.round - 1, count: Math.max(0, prevRound.target - 1) };
  }
  return state;
}

export function roundDone(state: SessionState, step: Step): boolean {
  const round = roundsFor(step)[state.round];
  return Boolean(round && state.count >= round.target);
}

function nextStep(state: SessionState, steps: Step[]): SessionState {
  return {
    ...state,
    step: Math.min(state.step + 1, steps.length - 1),
    round: 0,
    count: 0,
    grading: false,
    tries: 0,
  };
}

export function advance(state: SessionState, steps: Step[]): SessionState {
  const step = steps[state.step];
  if (!step || state.grading || step.kind === "close") return state;
  if (step.kind === "prepare") return nextStep(state, steps);
  if (step.kind === "seal") return { ...state, grading: true };
  if (!roundDone(state, step)) return state;
  const rounds = roundsFor(step);
  if (state.round < rounds.length - 1) return { ...state, round: state.round + 1, count: 0 };
  return { ...state, grading: true };
}

export function grade(state: SessionState, steps: Step[], passed: boolean): SessionState {
  const step = steps[state.step];
  if (!step || !state.grading) return state;
  if (passed) return nextStep(state, steps);
  const key = stepKey(step);
  return {
    ...state,
    grading: false,
    round: Math.max(0, roundsFor(step).length - 1),
    count: 0,
    tries: state.tries + 1,
    misses: { ...state.misses, [key]: (state.misses[key] ?? 0) + 1 },
  };
}

export function toggleFlag(state: SessionState, ayah: number, wordIndex: number): SessionState {
  const key = String(ayah);
  const current = state.flags[key] ?? [];
  const next = current.includes(wordIndex)
    ? current.filter((w) => w !== wordIndex)
    : [...current, wordIndex].sort((a, b) => a - b);
  const flags = { ...state.flags };
  if (next.length > 0) flags[key] = next;
  else delete flags[key];
  return { ...state, flags };
}

/* ── AsyncStorage session persistence ── */

export function sessionStorageKey(surah: number, day: number): string {
  return `nomad.session.v1.${surah}.${day}`;
}

export async function loadSession(surah: number, dayNumber: number, day: DayRange): Promise<SessionState> {
  try {
    const raw = await AsyncStorage.getItem(sessionStorageKey(surah, dayNumber));
    if (!raw) return freshSession();
    const parsed = JSON.parse(raw) as { from?: number; to?: number; state?: Partial<SessionState> };
    const steps = buildSteps(day);
    if (
      parsed &&
      parsed.from === day.from &&
      parsed.to === day.to &&
      typeof parsed.state?.step === "number" &&
      Number.isInteger(parsed.state.step) &&
      parsed.state.step >= 0 &&
      parsed.state.step < steps.length
    ) {
      return { ...freshSession(), ...parsed.state };
    }
  } catch {
    // Unreadable copy starts fresh.
  }
  return freshSession();
}

export async function saveSession(surah: number, dayNumber: number, day: DayRange, state: SessionState): Promise<void> {
  try {
    await AsyncStorage.setItem(
      sessionStorageKey(surah, dayNumber),
      JSON.stringify({ from: day.from, to: day.to, state, updatedAt: Date.now() }),
    );
  } catch {
    // Best effort.
  }
}

export async function clearSession(surah: number, dayNumber: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(sessionStorageKey(surah, dayNumber));
  } catch {
    // Best effort.
  }
}

/** Finds the most recently saved incomplete session so the Plans tab can offer one-tap Resume. */
export async function findActiveSessionSummary(): Promise<{ surah: number; day: number; stage: string } | null> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const sessionKeys = keys.filter((k) => k.startsWith("nomad.session.v1."));
    if (sessionKeys.length === 0) return null;
    const entries = await AsyncStorage.multiGet(sessionKeys);
    let newest: { surah: number; day: number; stage: string; updatedAt: number } | null = null;
    for (const [k, raw] of entries) {
      if (!raw) continue;
      const parts = k.split(".");
      const surah = Number(parts[3]);
      const day = Number(parts[4]);
      if (!Number.isInteger(surah) || !Number.isInteger(day)) continue;
      const parsed = JSON.parse(raw) as { from?: number; to?: number; state?: Partial<SessionState>; updatedAt?: number };
      if (typeof parsed.from !== "number" || typeof parsed.to !== "number") continue;
      const steps = buildSteps({ from: parsed.from, to: parsed.to });
      const idx = typeof parsed.state?.step === "number" ? parsed.state.step : 0;
      const step = steps[idx];
      if (!step || step.kind === "close") continue;
      const updatedAt = typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0;
      if (!newest || updatedAt > newest.updatedAt) {
        newest = { surah, day, stage: STAGES[stageOf(step)] ?? "Learn", updatedAt };
      }
    }
    return newest ? { surah: newest.surah, day: newest.day, stage: newest.stage } : null;
  } catch {
    return null;
  }
}
