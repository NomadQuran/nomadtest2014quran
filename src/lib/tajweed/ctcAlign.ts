/**
 * Pure helpers for the on-device Quran speech model: CTC greedy decoding,
 * forced alignment of the expected ayah text, and Madd duration checks.
 * No browser APIs here so it can run in a worker and in tests.
 */

export const FRAME_SECONDS = 0.02;
const BLANK = 0;
const MADDAH = '\u0653';
const DAGGER_ALIF = '\u0670';
const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SUKUN = '\u0652', SHADDA = '\u0651';
const HARAKAT = new Set(['\u064B', '\u064C', '\u064D', FATHA, DAMMA, KASRA, SHADDA, SUKUN, MADDAH, DAGGER_ALIF, '\u06E5', '\u06E6']);

export type Vocab = Record<string, number>;

/** Collapse repeats and drop blanks/specials (ids 0-3). `|` becomes a space. */
export function greedyDecode(ids: ArrayLike<number>, inv: Map<number, string>): string {
  let out = '';
  let prev = -1;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (id !== prev && id! > 3) out += inv.get(id!) ?? '';
    prev = id!;
  }
  return out.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Keep only characters the model knows; spaces become word separators. */
export function toModelText(text: string, vocab: Vocab): string {
  return text
    .normalize('NFC')
    .replace(/\s+/g, '|')
    .split('')
    .filter((c) => c in vocab)
    .join('')
    .replace(/\|+/g, '|')
    .replace(/^\||\|$/g, '');
}

/**
 * Viterbi CTC alignment. `logProbs` is frames × classes (log-softmax).
 * Returns, for each token of `tokens`, its [startFrame, endFrame] (inclusive) or null.
 */
export function ctcAlign(logProbs: Float32Array, classes: number, tokens: number[]): Array<[number, number] | null> {
  const T = logProbs.length / classes;
  const S: number[] = [BLANK];
  for (const t of tokens) S.push(t, BLANK);
  const N = S.length;
  const NEG = -1e30;
  let prev = new Float64Array(N).fill(NEG);
  let cur = new Float64Array(N);
  const back = new Uint8Array(T * N); // 0 stay, 1 from s-1, 2 from s-2
  prev[0] = logProbs[S[0]!]!;
  if (N > 1) prev[1] = logProbs[S[1]!]!;
  for (let t = 1; t < T; t++) {
    const row = t * classes;
    for (let s = 0; s < N; s++) {
      let best = prev[s], from = 0;
      if (s > 0 && prev[s - 1]! > best!) { best = prev[s - 1]; from = 1; }
      if (s > 1 && S[s] !== BLANK && S[s] !== S[s - 2] && prev[s - 2]! > best!) { best = prev[s - 2]; from = 2; }
      cur[s] = best! + logProbs[row + S[s]!]!;
      back[t * N + s] = from;
    }
    [prev, cur] = [cur, prev];
  }
  let s = N > 1 && prev[N - 2]! > prev[N - 1]! ? N - 2 : N - 1;
  const spans: Array<[number, number] | null> = tokens.map(() => null);
  for (let t = T - 1; t >= 0; t--) {
    if (s % 2 === 1) {
      const k = (s - 1) / 2;
      const sp = spans[k];
      if (sp) sp[0] = t; else spans[k] = [t, t];
    }
    const f = back[t * N + s];
    s -= f!;
  }
  return spans;
}

/** In-place log-softmax over each frame. */
export function logSoftmax(logits: Float32Array, classes: number): Float32Array {
  const out = new Float32Array(logits.length);
  for (let r = 0; r < logits.length; r += classes) {
    let max = -Infinity;
    for (let c = 0; c < classes; c++) max = Math.max(max, logits[r + c]!);
    let sum = 0;
    for (let c = 0; c < classes; c++) sum += Math.exp(logits[r + c]! - max);
    const lse = max + Math.log(sum);
    for (let c = 0; c < classes; c++) out[r + c] = logits[r + c]! - lse;
  }
  return out;
}

export interface MaddFinding {
  word: string;
  wordIndex: number;
  kind: 'natural' | 'long';
  expectedCounts: number;
  seconds: number;
  counts: number;
  verdict: 'ok' | 'rushed';
}

interface MaddSpot { charIndex: number; endIndex: number; kind: 'natural' | 'long'; wordIndex: number }

/** Find madd letters in model text (indexes into the model-text string). */
export function findMadds(text: string): MaddSpot[] {
  const spots: MaddSpot[] = [];
  let word = 0;
  const isBase = (c: string) => c !== '|' && !HARAKAT.has(c);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '|') { word++; continue; }
    let end = i;
    while (end + 1 < text.length && HARAKAT.has(text[end + 1]!)) end++;
    const marks = text.slice(i + 1, end + 1);
    const prevMark = (() => {
      for (let j = i - 1; j >= 0 && text[j] !== '|'; j--) if (!HARAKAT.has(text[j]!)) return text.slice(j + 1, i);
      return '';
    })();
    if (marks.includes(MADDAH) || c === 'آ') {
      spots.push({ charIndex: i, endIndex: end, kind: 'long', wordIndex: word });
    } else if (c === DAGGER_ALIF) {
      spots.push({ charIndex: i, endIndex: end, kind: 'natural', wordIndex: word });
    } else if (isBase(c!) && !marks.replace(SUKUN, '')) {
      const longVowel =
        (c === 'ا' && prevMark.endsWith(FATHA)) ||
        (c === 'و' && prevMark.endsWith(DAMMA)) ||
        (c === 'ي' && prevMark.endsWith(KASRA)) ||
        (c === 'ى' && prevMark.endsWith(FATHA));
      if (longVowel && i > 0) spots.push({ charIndex: i, endIndex: end, kind: 'natural', wordIndex: word });
    }
    i = end;
  }
  return spots;
}

/**
 * Measure each madd from the alignment. Spans cover the madd letter plus its marks.
 * The learner's own count length comes from their natural madds (2 counts).
 */
export function analyzeMadds(text: string, spans: Array<[number, number] | null>, words: string[]): MaddFinding[] {
  const spots = findMadds(text);
  const measured = spots.map((sp) => {
    let a = Infinity, b = -1;
    for (let k = sp.charIndex; k <= sp.endIndex; k++) {
      const s = spans[k];
      if (s) { a = Math.min(a, s[0]); b = Math.max(b, s[1]); }
    }
    return { sp, seconds: b >= 0 ? (b - a + 1) * FRAME_SECONDS : 0 };
  });
  const naturals = measured.filter((m) => m.sp.kind === 'natural' && m.seconds > 0).map((m) => m.seconds).sort((x, y) => x - y);
  const median = naturals.length ? naturals[Math.floor(naturals.length / 2)] : 0.36;
  const count = Math.max(0.12, median! / 2);
  return measured
    .filter((m) => m.seconds > 0)
    .map(({ sp, seconds }) => {
      const counts = seconds / count;
      const expectedCounts = sp.kind === 'long' ? 4 : 2;
      const verdict: MaddFinding['verdict'] = sp.kind === 'long' && counts < 3.2 ? 'rushed' : 'ok';
      return { word: words[sp.wordIndex] ?? '', wordIndex: sp.wordIndex, kind: sp.kind, expectedCounts, seconds, counts: Math.round(counts * 10) / 10, verdict };
    });
}
