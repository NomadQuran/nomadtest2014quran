/**
 * Calibrated whole-take feedback engine following Quran Lab's documented spec:
 * https://sdk.quranlab.ai/skills/quranlab-sdk/ref/engine.md
 *
 * Computes in double precision strictly from the loaded `model.calibration`,
 * `model.reference` (and optional dataset lengthening/gemination metadata), and
 * the five whole-take heads returned by `session.finish()`.
 * No hardcoded thresholds, no decoded-text diffing, no live-chunk flags.
 */

export interface EngineHead {
  frames: number;
  classes: number;
  values: Float32Array | Float64Array;
}

export interface EngineHeads {
  log_probs: EngineHead;
  inter1_log_probs: EngineHead;
  timing_log_probs: EngineHead;
  attr_qalqalah?: EngineHead | null;
  gem?: EngineHead | null;
}

export interface LengtheningEntry {
  unit: number;
  class: string;
  scoring: number[];
}

export interface EngineInput {
  /** Unit token IDs including word bars (id 1). */
  units: readonly number[];
  /** Word index for each entry in `units` (parallel array). */
  words: readonly number[];
  /** Lengthening entries keyed by index in `path` (units without word bars). */
  lengthening?: readonly LengtheningEntry[];
  /** Indices in `path` (units without word bars) of expected geminate consonants. */
  geminate?: readonly number[];
}

export type SitePreset = "strict" | "balanced" | "sensitive" | "very_sensitive";
export type LengtheningPreset = "strict" | "balanced";
export type WordPreset = "strict" | "general" | "beginner";

export interface SiteClassResult {
  alternative: number[];
  label: string;
  llr_log_probs: number;
  llr_inter1: number;
  fused: number;
}

export interface SiteFlagSet {
  classes: string[];
  site_class: string | null;
}

export interface SiteResult {
  i: number;
  window: number[];
  word: number;
  classes: Record<string, SiteClassResult>;
  flagged: Record<SitePreset, SiteFlagSet>;
}

export interface WordReadoutResult {
  word: number;
  fused: number;
  label: string;
  class: string;
  flagged: Record<WordPreset, boolean>;
}

export interface MaddItemResult {
  i: number;
  class: string;
  scoring: number[];
  aared_at_stop: boolean;
  ratio: number | null;
  count: Record<LengtheningPreset, number | null>;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface MaddResult {
  short_vowel_median_frames: number | null;
  items: MaddItemResult[];
}

export interface QalqalahResult {
  i: number;
  p_burst: number | null;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface GeminationResult {
  i: number;
  p_held: number | null;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface EngineResult {
  path: number[];
  path_word: number[];
  spans: [number, number, number][];
  sites: SiteResult[];
  words: WordReadoutResult[];
  madd: MaddResult;
  qalqalah: QalqalahResult[];
  gemination: GeminationResult[];
  must_flag: Record<SitePreset, [number, string][]>;
}

const SITE_PRESETS: readonly SitePreset[] = [
  "strict",
  "balanced",
  "sensitive",
  "very_sensitive",
];
const LENGTH_PRESETS: readonly LengtheningPreset[] = ["strict", "balanced"];
const WORD_PRESETS: readonly WordPreset[] = ["strict", "general", "beginner"];

const QALQALAH_IDS = new Set([3, 6, 9, 17, 22]); // ب ج د ط ق

const DEFAULT_TOKEN_NAMES: readonly string[] = [
  "",
  "|",
  "ء",
  "ب",
  "ت",
  "ث",
  "ج",
  "ح",
  "خ",
  "د",
  "ذ",
  "ر",
  "ز",
  "س",
  "ش",
  "ص",
  "ض",
  "ط",
  "ظ",
  "ع",
  "غ",
  "ف",
  "ق",
  "ك",
  "ل",
  "م",
  "ن",
  "ه",
  "و",
  "ي",
  "N",
  "a",
  "i",
  "u",
  "aa",
  "ii",
  "uu",
  "<unk>",
];

const isConsonant = (id: number) => id >= 2 && id <= 29;
const isConsOrNasal = (id: number) => id >= 2 && id <= 30;
const isVowel = (id: number) => id >= 31 && id <= 36;
const isShortVowel = (id: number) => id >= 31 && id <= 33;
const isLongVowel = (id: number) => id >= 34 && id <= 36;

function logAddExp(a: number, b: number): number {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  if (a >= b) return a + Math.log1p(Math.exp(b - a));
  return b + Math.log1p(Math.exp(a - b));
}

function clip(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value)) return lo;
  return value < lo ? lo : value > hi ? hi : value;
}

function isCheckEnabled(
  status: unknown,
  name: string,
  optIn: ReadonlySet<string>,
): boolean {
  if (status === "validated") return true;
  if (status === "experimental" || status === "unverified")
    return optIn.has(name);
  return false;
}

function classifyAlternative(
  original: number,
  replacement?: number,
  inserted?: number,
): string {
  if (inserted !== undefined) return "vowel_ins";
  if (replacement === undefined)
    return isVowel(original) ? "vowel_del" : "cons_del";
  if (isVowel(original) && isVowel(replacement)) {
    if (original === 31 && replacement === 34) return "short_to_long";
    if (original === 32 && replacement === 35) return "short_to_long";
    if (original === 33 && replacement === 36) return "short_to_long";
    if (original === 34 && replacement === 31) return "long_to_short";
    if (original === 35 && replacement === 32) return "long_to_short";
    if (original === 36 && replacement === 33) return "long_to_short";
    return "vowel_sub";
  }
  return "cons_sub";
}

interface AlternativeSpec {
  window: number[];
  cls: string;
  label: string;
}

function generateAlternatives(
  win: readonly number[],
  tokenName: (id: number) => string,
  dropEmpty: boolean,
): AlternativeSpec[] {
  const out: AlternativeSpec[] = [];
  for (let pos = 0; pos < win.length; pos++) {
    const unit = win[pos]!;
    // 1. Substitutions in ascending id order
    if (isConsOrNasal(unit)) {
      for (let sub = 2; sub <= 30; sub++) {
        if (sub === unit) continue;
        const alt = win.slice();
        alt[pos] = sub;
        out.push({
          window: alt,
          cls: classifyAlternative(unit, sub),
          label: `sub${pos}:${tokenName(sub)}`,
        });
      }
    } else if (isVowel(unit)) {
      for (let sub = 31; sub <= 36; sub++) {
        if (sub === unit) continue;
        const alt = win.slice();
        alt[pos] = sub;
        out.push({
          window: alt,
          cls: classifyAlternative(unit, sub),
          label: `sub${pos}:${tokenName(sub)}`,
        });
      }
    }

    // 2. Deletion
    if (!dropEmpty || win.length > 1) {
      const alt = win.slice(0, pos).concat(win.slice(pos + 1));
      out.push({
        window: alt,
        cls: classifyAlternative(unit),
        label: `del${pos}`,
      });
    }

    // 3. Vowel insertion after consonant/ikhfa nasal with no vowel right after inside window
    const next = pos + 1 < win.length ? win[pos + 1]! : -1;
    if (isConsOrNasal(unit) && !isVowel(next)) {
      for (let v = 31; v <= 36; v++) {
        const alt = win.slice(0, pos + 1).concat([v], win.slice(pos + 1));
        out.push({
          window: alt,
          cls: classifyAlternative(unit, undefined, v),
          label: `ins${pos}:${tokenName(v)}`,
        });
      }
    }
  }
  return out;
}

/**
 * Prepares `inter1_log_probs` by folding word bar (id 1) into blank (id 0).
 */
export function prepareInter1(head: EngineHead): EngineHead {
  const { frames, classes, values } = head;
  const out = new Float64Array(frames * classes);
  for (let t = 0; t < frames; t++) {
    const base = t * classes;
    for (let c = 0; c < classes; c++) out[base + c] = values[base + c]!;
    if (classes > 1) {
      out[base] = logAddExp(out[base]!, out[base + 1]!);
      out[base + 1] = -Infinity;
    }
  }
  return { frames, classes, values: out };
}

/**
 * Naive full-sequence double-precision CTC forward log-likelihood (reference & small checks).
 */
export function ctcFullLogLikelihood(
  head: EngineHead,
  seq: readonly number[],
): number {
  const { frames, classes, values } = head;
  if (frames === 0) return -Infinity;
  const S = 2 * seq.length + 1;
  const tok = new Int32Array(S);
  for (let k = 0; k < seq.length; k++) tok[2 * k + 1] = seq[k]!;

  let prev = new Float64Array(S);
  let curr = new Float64Array(S);
  prev.fill(-Infinity);
  prev[0] = values[0]!;
  if (seq.length > 0) prev[1] = values[tok[1]!]!;

  for (let t = 1; t < frames; t++) {
    const base = t * classes;
    for (let s = 0; s < S; s++) {
      let v = prev[s]!;
      if (s > 0) v = logAddExp(v, prev[s - 1]!);
      if (s > 1 && tok[s]! !== 0 && tok[s]! !== tok[s - 2]!) {
        v = logAddExp(v, prev[s - 2]!);
      }
      curr[s] = v === -Infinity ? -Infinity : v + values[base + tok[s]!]!;
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return S === 1 ? prev[0]! : logAddExp(prev[S - 1]!, prev[S - 2]!);
}

/**
 * Precomputed forward/backward tables for a fixed base path `P` on one CTC head,
 * enabling exact O(window * frames) likelihood evaluation for any window replacement.
 */
class CtcWindowEvaluator {
  readonly frames: number;
  readonly classes: number;
  readonly values: Float32Array | Float64Array;
  readonly path: readonly number[];
  readonly S: number;
  readonly tok: Int32Array;
  readonly alpha: Float64Array; // [frames * S], inclusive of emission at t
  readonly beta: Float64Array; // [frames * S], strictly after emission at t
  readonly baseLL: number;

  constructor(head: EngineHead, path: readonly number[]) {
    this.frames = head.frames;
    this.classes = head.classes;
    this.values = head.values;
    this.path = path;
    const T = head.frames;
    const C = head.classes;
    const S = 2 * path.length + 1;
    this.S = S;
    const tok = new Int32Array(S);
    for (let k = 0; k < path.length; k++) tok[2 * k + 1] = path[k]!;
    this.tok = tok;

    const alpha = new Float64Array(T * S);
    alpha.fill(-Infinity);
    if (T > 0) {
      alpha[0] = this.values[0]!;
      if (path.length > 0) alpha[1] = this.values[tok[1]!]!;
      for (let t = 1; t < T; t++) {
        const row = t * S;
        const pRow = (t - 1) * S;
        const eRow = t * C;
        for (let s = 0; s < S; s++) {
          let v = alpha[pRow + s]!;
          if (s > 0) v = logAddExp(v, alpha[pRow + s - 1]!);
          if (s > 1 && tok[s]! !== 0 && tok[s]! !== tok[s - 2]!) {
            v = logAddExp(v, alpha[pRow + s - 2]!);
          }
          alpha[row + s] =
            v === -Infinity ? -Infinity : v + this.values[eRow + tok[s]!]!;
        }
      }
    }
    this.alpha = alpha;

    const beta = new Float64Array(T * S);
    beta.fill(-Infinity);
    if (T > 0) {
      const last = (T - 1) * S;
      beta[last + S - 1] = 0;
      if (S > 1) beta[last + S - 2] = 0;
      for (let t = T - 2; t >= 0; t--) {
        const row = t * S;
        const nRow = (t + 1) * S;
        const neRow = (t + 1) * C;
        for (let s = 0; s < S; s++) {
          let v = beta[nRow + s]! + this.values[neRow + tok[s]!]!;
          if (s + 1 < S) {
            v = logAddExp(
              v,
              beta[nRow + s + 1]! + this.values[neRow + tok[s + 1]!]!,
            );
          }
          if (s + 2 < S && tok[s + 2]! !== 0 && tok[s + 2]! !== tok[s]!) {
            v = logAddExp(
              v,
              beta[nRow + s + 2]! + this.values[neRow + tok[s + 2]!]!,
            );
          }
          beta[row + s] = v;
        }
      }
    }
    this.beta = beta;

    if (T === 0) {
      this.baseLL = -Infinity;
    } else {
      const last = (T - 1) * S;
      this.baseLL =
        S === 1
          ? alpha[last]!
          : logAddExp(alpha[last + S - 1]!, alpha[last + S - 2]!);
    }
  }

  /**
   * Exact CTC forward log-likelihood when `path[ws .. we)` is replaced by `mid`.
   * Splices precomputed prefix `alpha` and suffix `beta` without approximation.
   */
  likelihoodReplace(ws: number, we: number, mid: readonly number[]): number {
    const T = this.frames;
    if (T === 0) return -Infinity;
    const C = this.classes;
    const S = this.S;
    const vals = this.values;
    const alpha = this.alpha;
    const beta = this.beta;

    const preLast = ws > 0 ? this.path[ws - 1]! : 0;
    const hasPre = ws > 0;
    const hasSuf = we < this.path.length;
    const sufFirst = hasSuf ? this.path[we]! : 0;
    const pBlank = 2 * ws;
    const pLastUnit = 2 * ws - 1;
    const sBlank = 2 * we;
    const sFirstUnit = 2 * we + 1;

    // Fast case: empty replacement window (pure deletion of entire window)
    if (mid.length === 0) {
      if (!hasSuf) {
        const last = (T - 1) * S;
        return hasPre
          ? logAddExp(alpha[last + pBlank]!, alpha[last + pLastUnit]!)
          : alpha[last + pBlank]!;
      }
      const canSkipToSuf = hasPre && preLast !== sufFirst;
      let total = -Infinity;
      // Merged blank state between prefix's last unit and suffix's first unit
      let b = !hasPre ? vals[0]! : -Infinity;
      if (!hasPre) {
        // Paths starting directly in suffix's first unit at t = 0
        total = logAddExp(total, vals[sufFirst]! + beta[sFirstUnit]!);
      }
      for (let t = 1; t < T; t++) {
        const aPrev = (t - 1) * S;
        const bRow = t * S;
        const eRow = t * C;
        const aU = hasPre ? alpha[aPrev + pLastUnit]! : -Infinity;
        const toFirst = canSkipToSuf ? logAddExp(b, aU) : b;
        if (toFirst !== -Infinity) {
          total = logAddExp(
            total,
            toFirst + vals[eRow + sufFirst]! + beta[bRow + sFirstUnit]!,
          );
        }
        const toBlank = hasPre ? logAddExp(b, aU) : b;
        b = toBlank === -Infinity ? -Infinity : toBlank + vals[eRow]!;
      }
      return total;
    }

    // General case: mid.length >= 1.
    // Middle states are m = 0..2*M-1 representing:
    //   m = 2*k     -> unit mid[k]
    //   m = 2*k + 1 -> blank after mid[k] (for k = M - 1, this IS the blank right before suffix!)
    // Prefix blank (pBlank) is taken directly from alpha[t][pBlank].
    const M = mid.length;
    const mS = 2 * M;
    const mTok = new Int32Array(mS);
    for (let k = 0; k < M; k++) mTok[2 * k] = mid[k]!;

    const canSkipFromPre = hasPre && preLast !== mid[0]!;
    const lastMid = mid[M - 1]!;
    const canSkipToSuf = hasSuf && lastMid !== sufFirst;

    let prev = new Float64Array(mS);
    let curr = new Float64Array(mS);
    prev.fill(-Infinity);

    // Frame t = 0: only valid if ws == 0
    if (!hasPre) {
      prev[0] = vals[mid[0]!]!;
    }

    let total = -Infinity;
    for (let t = 1; t < T; t++) {
      const aPrev = (t - 1) * S;
      const bRow = t * S;
      const eRow = t * C;
      const aB = alpha[aPrev + pBlank]!;
      const aU = hasPre ? alpha[aPrev + pLastUnit]! : -Infinity;

      // m = 0 (first unit of mid): from prev[0] (stay), aB (move from preBlank), or aU (skip if different)
      {
        let v = prev[0]!;
        v = logAddExp(v, aB);
        if (canSkipFromPre) v = logAddExp(v, aU);
        curr[0] = v === -Infinity ? -Infinity : v + vals[eRow + mTok[0]!]!;
      }

      // m = 1..mS-1
      for (let m = 1; m < mS; m++) {
        let v = prev[m]!;
        v = logAddExp(v, prev[m - 1]!);
        if (mTok[m]! !== 0) {
          if (m >= 2) {
            if (mTok[m]! !== mTok[m - 2]!) v = logAddExp(v, prev[m - 2]!);
          }
        }
        curr[m] = v === -Infinity ? -Infinity : v + vals[eRow + mTok[m]!]!;
      }

      // Account for paths transitioning from mid's tail (at t - 1) into suffix's first unit (at t)
      // Note: the blank right after lastMid is curr[mS - 1] (which IS sBlank!),
      // so we must avoid double-counting sBlank — instead, fold ONLY the transition into sFirstUnit!
      if (hasSuf) {
        const lastMidPrev = prev[mS - 2]!;
        const tailBlankPrev = prev[mS - 1]!;
        const toFirst = canSkipToSuf
          ? logAddExp(tailBlankPrev, lastMidPrev)
          : tailBlankPrev;
        if (toFirst !== -Infinity) {
          total = logAddExp(
            total,
            toFirst + vals[eRow + sufFirst]! + beta[bRow + sFirstUnit]!,
          );
        }
      }

      const tmp = prev;
      prev = curr;
      curr = tmp;
    }

    if (!hasSuf) {
      total = logAddExp(prev[mS - 1]!, prev[mS - 2]!);
    } else if (T === 1 && !hasPre) {
      // Edge case for single-frame audio (cannot transition to t=1)
      return -Infinity;
    }
    return total;
  }
}

/**
 * Step 10: Viterbi forced alignment on `timing_log_probs` (20 ms frames).
 * States: `[blank, ...word0, blank, ...word1, blank, ..., blank]`.
 * Tie-break: stay > move > jump; final tie-break: last blank wins over last unit.
 */
function viterbiAlign(
  head: EngineHead,
  path: readonly number[],
  pathWord: readonly number[],
): [number, number, number][] {
  const T = head.frames;
  const C = head.classes;
  const vals = head.values;
  if (T === 0 || path.length === 0) return path.map((_, i) => [i, 0, 0]);

  const states: number[] = [0];
  const unitToState = new Int32Array(path.length);
  for (let i = 0; i < path.length; i++) {
    if (i > 0 && pathWord[i] !== pathWord[i - 1]) {
      states.push(0);
    }
    unitToState[i] = states.length;
    states.push(path[i]!);
  }
  states.push(0);

  const S = states.length;
  const back = new Int8Array(T * S); // 0=stay, 1=move, 2=jump
  let prev = new Float64Array(S);
  let curr = new Float64Array(S);
  prev.fill(-Infinity);
  prev[0] = vals[0]!;
  if (S > 1) prev[1] = vals[states[1]!]!;

  for (let t = 1; t < T; t++) {
    const eRow = t * C;
    const bRow = t * S;
    for (let s = 0; s < S; s++) {
      let best = prev[s]!;
      let from = 0;
      if (s > 0 && prev[s - 1]! > best) {
        best = prev[s - 1]!;
        from = 1;
      }
      if (
        s > 1 &&
        states[s]! !== 0 &&
        states[s - 1]! === 0 &&
        prev[s - 2]! > best
      ) {
        best = prev[s - 2]!;
        from = 2;
      }
      back[bRow + s] = from;
      curr[s] =
        best === -Infinity ? -Infinity : best + vals[eRow + states[s]!]!;
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  // Tie-break: last blank wins over last unit
  let s = S - 1;
  if (S > 1 && prev[S - 2]! > prev[S - 1]!) s = S - 2;

  const stateSeq = new Int32Array(T);
  for (let t = T - 1; t >= 0; t--) {
    stateSeq[t] = s;
    if (t > 0) s -= back[t * S + s]!;
  }

  const first = new Int32Array(S).fill(-1);
  const last = new Int32Array(S).fill(-1);
  for (let t = 0; t < T; t++) {
    const st = stateSeq[t]!;
    if (first[st] === -1) first[st] = t;
    last[st] = t;
  }

  return path.map((_, i) => {
    const st = unitToState[i]!;
    if (first[st] === -1) return [i, 0, 0];
    return [i, first[st]!, last[st]! + 1];
  });
}

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface RunEngineOptions {
  calibration: Record<string, unknown>;
  contextName: string;
  heads: EngineHeads;
  input: EngineInput;
  optIn?: readonly string[];
  tokenName?: (id: number) => string | null;
}

/**
 * Executes the complete calibrated TajweedFormer feedback engine on a whole take.
 */
export function runCalibratedEngine(options: RunEngineOptions): EngineResult {
  const { calibration, contextName, heads, input } = options;
  const optIn = new Set(options.optIn ?? []);
  const lookupToken = (id: number): string => {
    const custom = options.tokenName?.(id);
    if (custom) return custom;
    return DEFAULT_TOKEN_NAMES[id] ?? String(id);
  };

  const contexts = (calibration.contexts ?? {}) as Record<
    string,
    Record<string, unknown>
  >;
  const ctx = contexts[contextName];
  if (!ctx) throw new Error(`Calibration context "${contextName}" not found`);

  const calClasses = (calibration.classes ?? []) as string[];
  const fusion = (ctx.fusion ?? {}) as {
    a?: Record<string, number>;
    clip?: [number, number];
  };
  const fusionA = fusion.a ?? { default: 0.8 };
  const clipLo = fusion.clip?.[0] ?? -30;
  const clipHi = fusion.clip?.[1] ?? 30;
  const siteDefs = (ctx.sites ?? {}) as Record<
    string,
    { status?: string; thresholds?: Record<string, number> }
  >;

  // Step 1: Build path without word bars (id 1)
  const path: number[] = [];
  const pathWord: number[] = [];
  for (let i = 0; i < input.units.length; i++) {
    const u = input.units[i]!;
    if (u === 1) continue;
    path.push(u);
    pathWord.push(input.words[i] ?? 0);
  }

  // Step 2 & 3: Prepare heads and precompute forward/backward tables for P
  const headA = heads.log_probs;
  const headB = prepareInter1(heads.inter1_log_probs);
  const evalA = new CtcWindowEvaluator(headA, path);
  const evalB = new CtcWindowEvaluator(headB, path);

  const scoreAlt = (ws: number, we: number, altWin: number[], cls: string) => {
    const llA = evalA.likelihoodReplace(ws, we, altWin);
    const llB = evalB.likelihoodReplace(ws, we, altWin);
    const llrA = llA - evalA.baseLL;
    const llrB = llB - evalB.baseLL;
    const a = fusionA[cls] ?? fusionA.default ?? 0.8;
    const rawFused = a * llrA + (1 - a) * llrB;
    const fused = Number.isFinite(rawFused)
      ? clip(rawFused, clipLo, clipHi)
      : clipLo;
    return {
      llrA: Number.isFinite(llrA) ? clip(llrA, clipLo, clipHi) : clipLo,
      llrB: Number.isFinite(llrB) ? clip(llrB, clipLo, clipHi) : clipLo,
      fused,
    };
  };

  // Steps 4–9: Site analysis
  const sites: SiteResult[] = [];
  const mustFlag: Record<SitePreset, [number, string][]> = {
    strict: [],
    balanced: [],
    sensitive: [],
    very_sensitive: [],
  };

  for (let i = 0; i < path.length; i++) {
    const unit = path[i]!;
    if (!isConsonant(unit)) continue;
    const next = i + 1 < path.length ? path[i + 1]! : -1;
    const we = isVowel(next) ? i + 2 : i + 1;
    const win = path.slice(i, we);
    const alts = generateAlternatives(win, lookupToken, false);

    const bestByClass: Record<string, SiteClassResult> = {};
    for (const alt of alts) {
      const scored = scoreAlt(i, we, alt.window, alt.cls);
      const prev = bestByClass[alt.cls];
      if (!prev || scored.fused > prev.fused) {
        bestByClass[alt.cls] = {
          alternative: alt.window,
          label: alt.label,
          llr_log_probs: scored.llrA,
          llr_inter1: scored.llrB,
          fused: scored.fused,
        };
      }
    }

    const flagged = {} as Record<SitePreset, SiteFlagSet>;
    for (const preset of SITE_PRESETS) {
      const flaggedClasses: string[] = [];
      let bestCls: string | null = null;
      let bestVal = -Infinity;
      for (const cls of calClasses) {
        const res = bestByClass[cls];
        if (!res) continue;
        const def = siteDefs[cls];
        if (!def || !isCheckEnabled(def.status, cls, optIn)) continue;
        const tau = def.thresholds?.[preset];
        if (typeof tau !== "number" || !Number.isFinite(tau)) continue;
        if (res.fused > tau) {
          flaggedClasses.push(cls);
          if (res.fused > bestVal) {
            bestVal = res.fused;
            bestCls = cls;
          }
        }
      }
      if (bestCls !== null) {
        mustFlag[preset].push([i, bestCls]);
      }
      flagged[preset] = { classes: flaggedClasses, site_class: bestCls };
    }

    sites.push({
      i,
      window: win,
      word: pathWord[i] ?? 0,
      classes: bestByClass,
      flagged,
    });
  }

  // Step 10: Timing Viterbi spans
  const spans = viterbiAlign(heads.timing_log_probs, path, pathWord);

  // Step 11: Lengthening (madd)
  const maddDef = (ctx.madd ?? {}) as {
    status?: string;
    min_short_vowels?: number;
    cuts?: Record<string, { "2|4"?: number; "4|6"?: number; status?: string }>;
    preset_cuts?: Record<
      string,
      Record<string, { "2|4"?: number; "4|6"?: number; status?: string }>
    >;
  };
  const minSV = maddDef.min_short_vowels ?? 3;
  const shortLengths: number[] = [];
  for (let i = 0; i < path.length; i++) {
    if (isShortVowel(path[i]!)) {
      const sp = spans[i]!;
      shortLengths.push(sp[2] - sp[1]);
    }
  }
  const svMedian = shortLengths.length >= minSV ? median(shortLengths) : null;

  const maddByUnit = new Map<number, LengtheningEntry>();
  for (const entry of input.lengthening ?? []) {
    maddByUnit.set(entry.unit, entry);
  }
  const lastWord = pathWord.length > 0 ? pathWord[pathWord.length - 1]! : -1;
  const maddIndices = new Set<number>(maddByUnit.keys());
  // Stop rule: long vowel in last word followed by exactly one consonant
  if (path.length >= 2) {
    const idx = path.length - 2;
    if (
      pathWord[idx] === lastWord &&
      pathWord[idx + 1] === lastWord &&
      isLongVowel(path[idx]!) &&
      isConsonant(path[idx + 1]!)
    ) {
      maddIndices.add(idx);
    }
  }

  const maddItems: MaddItemResult[] = [];
  const maddEnabled = isCheckEnabled(maddDef.status, "madd", optIn);
  for (const idx of Array.from(maddIndices).sort((a, b) => a - b)) {
    const entry = maddByUnit.get(idx);
    const isAaredAtStop =
      idx === path.length - 2 &&
      pathWord[idx] === lastWord &&
      pathWord[idx + 1] === lastWord &&
      isLongVowel(path[idx]!) &&
      isConsonant(path[idx + 1]!) &&
      (!entry || entry.class === "fixed2");

    const cls = isAaredAtStop ? "free" : (entry?.class ?? "fixed2");
    const scoring = isAaredAtStop ? [2, 4, 6] : (entry?.scoring ?? [2]);
    const sp = spans[idx]!;
    const ratio =
      svMedian !== null && svMedian > 0 ? (sp[2] - sp[1]) / svMedian : null;

    const count = {} as Record<LengtheningPreset, number | null>;
    const flagged = {} as Record<LengtheningPreset, boolean>;
    const lazimStatus = maddDef.cuts?.lazim?.status;
    const classAllowed =
      maddEnabled &&
      (cls !== "lazim" || isCheckEnabled(lazimStatus, "lazim", optIn));

    for (const preset of LENGTH_PRESETS) {
      if (ratio === null) {
        count[preset] = null;
        flagged[preset] = false;
        continue;
      }
      const presetMap = maddDef.preset_cuts?.[preset];
      const cutObj =
        presetMap?.[cls] ??
        maddDef.cuts?.[cls] ??
        presetMap?.free ??
        maddDef.cuts?.free;
      const c24 = cutObj?.["2|4"] ?? Infinity;
      const raw46 = cutObj?.["4|6"] ?? Infinity;
      const c46 = raw46 > c24 ? raw46 : c24;
      const c = ratio < c24 ? 2 : ratio < c46 ? 4 : 6;
      count[preset] = c;
      flagged[preset] = classAllowed && !scoring.includes(c);
    }

    maddItems.push({
      i: idx,
      class: cls,
      scoring,
      aared_at_stop: isAaredAtStop,
      ratio,
      count,
      flagged,
    });
  }

  // Step 12: Qalqalah
  const qalDef = (ctx.qalqalah ?? {}) as {
    status?: string;
    tau?: number;
    preset_tau?: Record<string, number>;
  };
  const qalEnabled = isCheckEnabled(qalDef.status, "qalqalah", optIn);
  const qalqalah: QalqalahResult[] = [];
  const qHead = heads.attr_qalqalah;
  if (qHead) {
    for (let i = 0; i < path.length; i++) {
      if (!QALQALAH_IDS.has(path[i]!)) continue;
      const next = i + 1 < path.length ? path[i + 1]! : -1;
      if (isVowel(next)) continue;
      const e = spans[i]![2];
      let pBurst: number | null = null;
      if (e + 2 < qHead.frames && qHead.classes >= 3) {
        const end = Math.min(qHead.frames, e + 14);
        let sum = 0;
        for (let t = e + 2; t < end; t++) {
          const base = t * qHead.classes;
          sum += qHead.values[base + 1]! + qHead.values[base + 2]!;
        }
        pBurst = sum / (end - (e + 2));
      }
      const flagged = {} as Record<LengtheningPreset, boolean>;
      for (const preset of LENGTH_PRESETS) {
        const tau = qalDef.preset_tau?.[preset] ?? qalDef.tau;
        flagged[preset] = Boolean(
          qalEnabled &&
          pBurst !== null &&
          typeof tau === "number" &&
          pBurst < tau,
        );
      }
      qalqalah.push({ i, p_burst: pBurst, flagged });
    }
  }

  // Step 13: Gemination (shaddah)
  const gemDef = (ctx.gemination ?? {}) as {
    status?: string;
    tau?: number;
    preset_tau?: Record<string, number>;
  };
  const gemEnabled = isCheckEnabled(gemDef.status, "gemination", optIn);
  const gemination: GeminationResult[] = [];
  const gHead = heads.gem;
  if (gHead) {
    for (const idx of input.geminate ?? []) {
      const sp = spans[idx];
      let pHeld: number | null = null;
      if (sp && sp[1] < gHead.frames && gHead.classes >= 2) {
        const start = sp[1];
        const end = Math.min(gHead.frames, Math.max(start + 1, sp[2]));
        let sum = 0;
        for (let t = start; t < end; t++) {
          sum += gHead.values[t * gHead.classes + 1]!;
        }
        pHeld = sum / (end - start);
      }
      const flagged = {} as Record<LengtheningPreset, boolean>;
      for (const preset of LENGTH_PRESETS) {
        const tau = gemDef.preset_tau?.[preset] ?? gemDef.tau;
        flagged[preset] = Boolean(
          gemEnabled &&
          pHeld !== null &&
          typeof tau === "number" &&
          pHeld < tau,
        );
      }
      gemination.push({ i: idx, p_held: pHeld, flagged });
    }
  }

  // Step 14: Per-word readout
  const wordDef = ctx.word as
    | {
        status?: string;
        floor?: number;
        presets?: Record<string, { tau?: number }>;
      }
    | undefined;
  const words: WordReadoutResult[] = [];
  if (wordDef && path.length > 0) {
    const wordEnabled = isCheckEnabled(wordDef.status, "word", optIn);
    const floor = typeof wordDef.floor === "number" ? wordDef.floor : -Infinity;
    let start = 0;
    while (start < path.length) {
      const w = pathWord[start]!;
      let end = start + 1;
      while (end < path.length && pathWord[end] === w) end++;
      const win = path.slice(start, end);
      const alts = generateAlternatives(win, lookupToken, true);
      let bestFused = -Infinity;
      let bestLabel = "";
      let bestClass = "";
      for (const alt of alts) {
        const scored = scoreAlt(start, end, alt.window, alt.cls);
        if (scored.fused > bestFused) {
          bestFused = scored.fused;
          bestLabel = alt.label;
          bestClass = alt.cls;
        }
      }
      const flagged = {} as Record<WordPreset, boolean>;
      for (const preset of WORD_PRESETS) {
        const tau = wordDef.presets?.[preset]?.tau;
        const limit = typeof tau === "number" ? Math.max(tau, floor) : Infinity;
        flagged[preset] = wordEnabled && bestFused >= limit;
      }
      words.push({
        word: w,
        fused: bestFused,
        label: bestLabel,
        class: bestClass,
        flagged,
      });
      start = end;
    }
  }

  return {
    path,
    path_word: pathWord,
    spans,
    sites,
    words,
    madd: { short_vowel_median_frames: svMedian, items: maddItems },
    qalqalah,
    gemination,
    must_flag: mustFlag,
  };
}
