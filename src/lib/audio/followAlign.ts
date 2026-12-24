/**
 * Pure helpers for live following with the small Quran phoneme model.
 * Model ids: 0 blank, 2–28 consonants in Arabic alphabetical order (ب..ي),
 * 29 hamza, 30 a, 31 i, 32 u, 33 long a. Other ids are ignored.
 */

const CONSONANTS = "بتثجحخدذرزسشصضطظعغفقكلمنهوي";
const A = 30, I = 31, U = 32, HAMZA = 29;

function letterId(c: string): number | null {
  if ("ءأإؤئآ".includes(c)) return HAMZA;
  if (c === "ة") return 3;
  const k = CONSONANTS.indexOf(c);
  return k >= 0 ? k + 2 : null;
}

/** Ayah words → model token ids (consonants + short vowels), with the word each token belongs to. */
export function textToTokens(words: string[]): { tokens: number[]; wordOf: number[] } {
  const tokens: number[] = [];
  const wordOf: number[] = [];
  words.forEach((word, wi) => {
    let lastCons = -1;
    for (const c of word.replace(/\u0671/g, "ا")) {
      let id: number | null = null;
      if (c === "\u064E") id = A;
      else if (c === "\u0650") id = I;
      else if (c === "\u064F") id = U;
      else if (c === "\u064B") { tokens.push(A, 25); wordOf.push(wi, wi); continue; }
      else if (c === "\u064D") { tokens.push(I, 25); wordOf.push(wi, wi); continue; }
      else if (c === "\u064C") { tokens.push(U, 25); wordOf.push(wi, wi); continue; }
      else if (c === "\u0670") id = A; // dagger alif = long a
      else if (c === "\u0651" && lastCons >= 0) id = lastCons;
      else {
        id = letterId(c);
        if (id !== null) lastCons = id;
      }
      if (id !== null) { tokens.push(id); wordOf.push(wi); }
    }
  });
  return { tokens, wordOf };
}

/** Pronounced, not written, carriers for the live model's short/long-vowel alphabet. */
export function followerWordTokens(word: string): number[] {
  const pronounced = word.replace(/\u034f/g, '')
    // The article's lam is silent before sun letters, including Allah's doubled lam.
    .replace(/[ٱا]ل(?=[تثدذرزسشصضطظلن])/g, 'ا')
    .replace(/َٰ/g, 'َ')
    .replace(/ِي(?=$|[^\u064B-\u0652])/g, 'ِ')
    .replace(/ُو(?=$|[^\u064B-\u0652])/g, 'ُ');
  return textToTokens([pronounced]).tokens;
}

/** Greedy CTC decode of argmax ids, mapped into the target alphabet. */
export function collapseIds(ids: ArrayLike<number>): number[] {
  const out: number[] = [];
  let prev = -1;
  for (let i = 0; i < ids.length; i++) {
    const v = ids[i];
    if (v !== prev && v !== 0) {
      const m = v === 33 ? A : v;
      if (m! >= 2 && m! <= 32) out.push(m!);
    }
    prev = v!;
  }
  return out;
}

/**
 * Forward-only progress: local-aligns recently heard tokens against the ayah,
 * starting just before the current word, and returns words reached.
 */
export function advance(heard: number[], tokens: number[], wordOf: number[], pos: number, minScore?: number): number {
  if (!heard.length || !tokens.length) return pos;
  let start = 0;
  while (start < tokens.length && wordOf[start]! < pos - 1) start++;
  const end = Math.min(tokens.length, start + 90);
  const n = heard.length, m = end - start;
  let prevRow = new Float32Array(m + 1);
  let best = 0, bestJ = -1;
  for (let i = 1; i <= n; i++) {
    const row = new Float32Array(m + 1);
    for (let j = 1; j <= m; j++) {
      const sub = prevRow[j - 1]! + (heard[i - 1] === tokens[start + j - 1] ? 2 : -1);
      const v = Math.max(0, sub, prevRow[j]! - 1, row[j - 1]! - 1);
      row[j] = v;
      // Only trust endings near the latest audio.
      if (i >= n - 2 && v > best) { best = v; bestJ = j; }
    }
    prevRow = row;
  }
  if (bestJ < 0) return pos;
  // Short words (wa, fi, min) can't reach a fixed score, so scale by word length.
  const w = wordOf[start + bestJ - 1];
  let len = 0; for (const x of wordOf) if (x === w) len++;
  const need = minScore ?? Math.min(6, Math.max(3, Math.ceil(len * 1.2)));
  if (best < need) return pos;
  return Math.max(pos, wordOf[start + bestJ - 1]! + 1);
}

/** Conservative whole-word matching for hidden text: never skip an unread word.
 * Returns consumed audio tokens so a sliding microphone window cannot reveal twice.
 */
export function confirmWords(heard: number[], words: number[][], pos: number): { position: number; consumed: number } {
  let cursor = 0, position = pos;
  while (position < words.length) {
    const target = words[position];
    if (!target?.length) break;
    const tolerance = Math.floor(target.length * .2);
    let found = -1;
    for (let start = cursor; start < heard.length && found < 0; start++) {
      for (let length = Math.max(1, target.length - tolerance); length <= target.length + tolerance && start + length <= heard.length; length++) {
        let row = Array.from({ length: target.length + 1 }, (_, i) => i);
        for (let i = 1; i <= length; i++) {
          const next = [i];
          for (let j = 1; j <= target.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (heard[start + i - 1] === target[j - 1] ? 0 : 1));
          row = next;
        }
        if (row[target.length]! <= tolerance) { found = start + length; break; }
      }
    }
    if (found < 0) break;
    cursor = found; position++;
  }
  return { position, consumed: cursor };
}

/** Revisit unconfirmed context, but never consume the same audio frame twice. */
export function confirmFrameWords(ids: readonly number[], words: number[][], pos: number, startFrame: number): { position: number; consumedFrame: number } {
  const heard: number[] = [], ends: number[] = [];
  let previous = startFrame > 0 ? ids[startFrame - 1] : 0;
  for (let frame = startFrame; frame < ids.length; frame++) {
    const id = ids[frame];
    if (id !== previous && id !== 0) {
      for (const token of collapseIds([id!])) { heard.push(token); ends.push(frame + 1); }
    }
    previous = id;
  }
  const result = confirmWords(heard, words, pos);
  return { position: result.position, consumedFrame: (result.consumed ? ends[result.consumed - 1] : startFrame)! };
}
