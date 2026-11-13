/**
 * Pass 1 of the two-pass recitation system: lightweight live following.
 * Uses the device's own speech engine (0 MB download) and matches partial
 * transcripts against the known ayah words. Tajweed grading (pass 2) runs
 * only after the recording stops.
 */

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeArabic(s: string): string {
  return s
    .replace(/\u0671/g, "ا")
    .replace(TASHKEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[ؤئ]/g, "ء")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function lev(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Two words match if they're equal or close enough (speech engines spell loosely). */
export function wordsMatch(spoken: string, target: string): boolean {
  if (!spoken || !target) return false;
  if (spoken === target) return true;
  const max = Math.max(spoken.length, target.length);
  return lev(spoken, target) / max <= 0.34;
}

/**
 * Given the spoken words so far and the target words, return how many target
 * words have been reached (index of last matched word + 1). Moves forward only,
 * tolerates skipped/misheard words by looking ahead a few positions.
 */
export function followProgress(spoken: string[], target: string[], lookahead = 3): number {
  let pos = 0;
  for (const w of spoken) {
    for (let k = 0; k < lookahead && pos + k < target.length; k++) {
      if (wordsMatch(w, target[pos + k])) {
        pos = pos + k + 1;
        break;
      }
    }
    if (pos >= target.length) break;
  }
  return pos;
}

type SR = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: any) => void) | null; onend: (() => void) | null; onerror: ((e: any) => void) | null;
  start(): void; stop(): void; abort(): void;
};

export function liveFollowSupported(): boolean {
  const w = window as any;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface LiveFollower { stop(): void }

/** Starts live following. `onProgress(n)` reports words reached (0..targetWords.length). */
export function startLiveFollow(targetWords: string[], onProgress: (n: number) => void): LiveFollower | null {
  const w = window as any;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const target = targetWords.map(normalizeArabic);
  let finalText = "";
  let active = true;
  let best = 0;
  let rec: SR;

  const make = () => {
    rec = new Ctor() as SR;
    rec.lang = "ar-SA";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += " " + t;
        else interim += " " + t;
      }
      const spoken = normalizeArabic(finalText + " " + interim).split(" ").filter(Boolean);
      const n = followProgress(spoken, target);
      if (n > best) { best = n; onProgress(n); }
    };
    rec.onerror = () => {};
    // Mobile engines end after pauses — restart while still recording.
    rec.onend = () => { if (active) { try { make(); rec.start(); } catch { /* ignore */ } } };
  };
  make();
  try { rec!.start(); } catch { return null; }
  return {
    stop() {
      active = false;
      try { rec.abort(); } catch { /* ignore */ }
    },
  };
}
