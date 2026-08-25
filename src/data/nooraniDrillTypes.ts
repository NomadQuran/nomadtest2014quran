/**
 * Drill payloads for the Noorani course.
 *
 * These mirror the drill formats used by the established Qa'idah / tajweed
 * teaching method: letter recognition, the harakat matrix, positional joining
 * forms, mark-sound identification, madd timing, makhraj (articulation point)
 * practice, mistake spotting, tajweed-rule colour identification and waqf
 * (stopping) practice.
 */

export type HarakahName = "fatha" | "kasra" | "damma";

export interface DrillLetter {
  letter: string;
  name: string;
  audioKey?: string;
}

export interface JoiningFormSet {
  /** Base letter in isolation. */
  letter: string;
  name: string;
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  /** A real Qur'anic word that shows the letter joined. */
  word: string;
  wordAudioKey?: string;
}

export interface MarkSoundItem {
  arabic: string;
  /** The correct reading, e.g. "an" for tanween fath. */
  answer: string;
  options: string[];
  note?: string;
}

export interface MaddItem {
  arabic: string;
  counts: 2 | 4 | 6;
  label: string;
  audioKey?: string;
}

export interface MakhrajPoint {
  id: string;
  label: string;
  letters: string[];
  /** Position on the articulation diagram, in percent. */
  x: number;
  y: number;
}

export interface MistakeSegment {
  text: string;
  wrong: boolean;
  note?: string;
}

export interface TajweedColorItem {
  arabic: string;
  /** Rule id from `src/data/tajweedRules.ts`. */
  ruleId: string;
  ruleName: string;
  options: string[];
  reference?: string;
}

export interface WaqfToken {
  text: string;
  /** True when this token carries a valid stopping sign. */
  stop: boolean;
  sign?: string;
}

export type NooraniDrill =
  | { kind: "letter-recognition"; letters: DrillLetter[] }
  | { kind: "harakat-matrix"; letters: DrillLetter[]; harakat: HarakahName[] }
  | { kind: "joining-forms"; sets: JoiningFormSet[] }
  | { kind: "mark-sound"; items: MarkSoundItem[] }
  | { kind: "madd-duration"; items: MaddItem[] }
  | { kind: "makhraj-map"; points: MakhrajPoint[] }
  | { kind: "mistake-spotting"; prompt: string; segments: MistakeSegment[] }
  | { kind: "tajweed-color"; items: TajweedColorItem[] }
  | { kind: "waqf"; tokens: WaqfToken[]; reference?: string };

/** Stable review key for a drill item, used by the weak-item review queue. */
export const reviewKey = (kind: string, item: string) => `${kind}:${item}`;
