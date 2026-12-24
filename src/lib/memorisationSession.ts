/**
 * The daily memorisation session, as pure steps and transitions.
 *
 * Everything is driven by the learner's taps: a tap counts one recitation,
 * Next moves on, and the learner grades themselves. Nothing here listens to
 * the microphone, and nothing advances by itself.
 */

export type RoundMode = "look" | "memory";

export interface Round {
  mode: RoundMode;
  target: number;
}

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

export interface DayRange {
  from: number;
  to: number;
}

export type Step =
  | { kind: "prepare" }
  | { kind: "learn"; ayah: number }
  /** The new ayah joined to every ayah learned earlier today. */
  | { kind: "join"; from: number; to: number }
  | { kind: "seal" }
  | { kind: "close" };

export const STAGES = ["Prepare", "Learn", "Seal", "Close"] as const;

export interface SessionState {
  step: number;
  round: number;
  count: number;
  /** True once the last from-memory round is done and the learner is marking it. */
  grading: boolean;
  /** "Needed help" answers on the current step. */
  tries: number;
  /** Word positions (0-based) the learner flagged, per ayah. */
  flags: Record<string, number[]>;
  /** How often each step was marked "Needed help", for repair later. */
  misses: Record<string, number>;
}

export const freshSession = (): SessionState => ({
  step: 0,
  round: 0,
  count: 0,
  grading: false,
  tries: 0,
  flags: {},
  misses: {},
});

/** Prepare, then each ayah followed by a join with all of today's earlier ayahs, then Seal and Close. */
export function buildSteps({ from, to }: DayRange): Step[] {
  const steps: Step[] = [{ kind: "prepare" }];
  for (let ayah = from; ayah <= to; ayah++) {
    steps.push({ kind: "learn", ayah });
    if (ayah > from) steps.push({ kind: "join", from, to: ayah });
  }
  steps.push({ kind: "seal" }, { kind: "close" });
  return steps;
}

export function roundsFor(step: Step): readonly Round[] {
  if (step.kind === "learn") return LEARN_ROUNDS;
  if (step.kind === "join") return JOIN_ROUNDS;
  return [];
}

/** Which of the four stages a step belongs to (0–3). */
export function stageOf(step: Step): number {
  if (step.kind === "prepare") return 0;
  if (step.kind === "seal") return 2;
  if (step.kind === "close") return 3;
  return 1;
}

export const stepKey = (step: Step): string =>
  step.kind === "learn" ? `learn:${step.ayah}` : step.kind === "join" ? `join:${step.from}-${step.to}` : step.kind;

/** The ayahs a step is about. */
export function focusRange(step: Step, day: DayRange): DayRange {
  if (step.kind === "learn") return { from: step.ayah, to: step.ayah };
  if (step.kind === "join") return { from: step.from, to: step.to };
  return day;
}

/**
 * The ayahs to cover right now: only the current ayah in a from-memory round
 * of 6446, all of today's joined ayahs in a from-memory round of joining, and
 * the whole portion at the seal. Nothing is covered while marking.
 */
export function hiddenRange(step: Step, state: SessionState, day: DayRange): DayRange | null {
  if (state.grading) return null;
  if (step.kind === "seal") return day;
  const round = roundsFor(step)[state.round];
  if (!round || round.mode !== "memory") return null;
  return focusRange(step, day);
}

/** One recitation counted. Never goes past the round's target. */
export function tapRep(state: SessionState, step: Step): SessionState {
  const round = roundsFor(step)[state.round];
  if (!round || state.grading || state.count >= round.target) return state;
  return { ...state, count: state.count + 1 };
}

/** Takes back the last tap, stepping into the previous round when needed. */
export function undoRep(state: SessionState, step: Step): SessionState {
  const rounds = roundsFor(step);
  if (!rounds.length) return state.grading ? { ...state, grading: false } : state;
  if (state.grading) return { ...state, grading: false, count: rounds[state.round]!.target - 1 };
  if (state.count > 0) return { ...state, count: state.count - 1 };
  if (state.round > 0) return { ...state, round: state.round - 1, count: rounds[state.round - 1]!.target - 1 };
  return state;
}

export const roundDone = (state: SessionState, step: Step): boolean => {
  const round = roundsFor(step)[state.round];
  return !!round && state.count >= round.target;
};

const nextStep = (state: SessionState, steps: Step[]): SessionState => ({
  ...state,
  step: Math.min(state.step + 1, steps.length - 1),
  round: 0,
  count: 0,
  grading: false,
  tries: 0,
});

/**
 * The explicit Next. Moves to the next round once the current one is full;
 * after the last from-memory round (and at the seal) it opens marking instead
 * of moving on.
 */
export function advance(state: SessionState, steps: Step[]): SessionState {
  const step = steps[state.step];
  if (state.grading || step!.kind === "close") return state;
  if (step!.kind === "prepare") return nextStep(state, steps);
  if (step!.kind === "seal") return { ...state, grading: true };
  if (!roundDone(state, step!)) return state;
  const rounds = roundsFor(step!);
  if (state.round < rounds.length - 1) return { ...state, round: state.round + 1, count: 0 };
  return { ...state, grading: true };
}

/**
 * The learner's own mark. "I got through" moves on. "Needed help" repeats the
 * last from-memory round (or the seal) as many times as it takes.
 */
export function grade(state: SessionState, steps: Step[], passed: boolean): SessionState {
  const step = steps[state.step];
  if (!state.grading) return state;
  if (passed) return nextStep(state, steps);
  const key = stepKey(step!);
  return {
    ...state,
    grading: false,
    round: Math.max(0, roundsFor(step!).length - 1),
    count: 0,
    tries: state.tries + 1,
    misses: { ...state.misses, [key]: (state.misses[key] ?? 0) + 1 },
  };
}

/** Flags or clears one word of an ayah as a slip. */
export function toggleFlag(state: SessionState, ayah: number, word: number): SessionState {
  const current = state.flags[ayah] ?? [];
  const next = current.includes(word) ? current.filter((w) => w !== word) : [...current, word].sort((a, b) => a - b);
  const flags = { ...state.flags };
  if (next.length) flags[ayah] = next;
  else delete flags[ayah];
  return { ...state, flags };
}

/* ── Saved on this device, so a session can be picked up where it stopped ── */

export const sessionKey = (surah: number, day: number, leaguePlanId?: string | null): string =>
  `learn-session-v1:${leaguePlanId ?? "me"}:${surah}:${day}`;

export function loadSession(key: string, day: DayRange): SessionState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const steps = buildSteps(day);
    if (
      saved &&
      saved.from === day.from &&
      saved.to === day.to &&
      Number.isInteger(saved.state?.step) &&
      saved.state.step >= 0 &&
      saved.state.step < steps.length
    ) {
      return { ...freshSession(), ...saved.state };
    }
  } catch {
    /* unreadable or unavailable storage — start the day from the top */
  }
  return freshSession();
}

export function saveSession(key: string, day: DayRange, state: SessionState) {
  try {
    localStorage.setItem(key, JSON.stringify({ from: day.from, to: day.to, state }));
  } catch {
    /* storage full or unavailable — the session still works until the screen closes */
  }
}

export function clearSession(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing to clear */
  }
}

export type SessionView = "page" | "card";

/** Page or Card, remembered per plan. The mushaf page is the default. */
export function getSessionView(surah: number, leaguePlanId?: string | null): SessionView {
  try {
    return localStorage.getItem(`learn-session-view:${leaguePlanId ?? "me"}:${surah}`) === "card" ? "card" : "page";
  } catch {
    return "page";
  }
}

export function setSessionView(surah: number, leaguePlanId: string | null | undefined, view: SessionView) {
  try {
    localStorage.setItem(`learn-session-view:${leaguePlanId ?? "me"}:${surah}`, view);
  } catch {
    /* the choice just lasts for this visit */
  }
}
