/**
 * Compares a transcript of the learner's recitation against the phonemizer's
 * expected phonemes and produces a per-word report.
 *
 * Deliberately conservative: a transcript from a general speech model carries
 * words, not Tajweed detail, so anything we cannot see clear evidence for is
 * reported as "unsure" rather than wrong.
 */

import {
  phonemeClass,
  phonemizeTranscript,
  type PhonemizedAyah,
  type TajweedRuleId,
  TAJWEED_RULES,
} from './phonemizer';

export type WordVerdict = 'correct' | 'unsure' | 'wrong';

export interface WordReport {
  index: number;
  text: string;
  verdict: WordVerdict;
  /** Plain-language reasons, ready to display. */
  reasons: string[];
  rules: TajweedRuleId[];
  /** Rules we could not verify from the transcript. */
  unverifiedRules: TajweedRuleId[];
  accuracy: number;
}

export interface RecitationReportData {
  letterScore: number;
  ruleScore: number;
  advice: string;
  words: WordReport[];
  transcript: string;
  missedWords: number;
}

type Op = 'match' | 'sub' | 'del' | 'ins';

interface AlignedStep {
  op: Op;
  expectedIndex: number;
}

/** Needleman–Wunsch alignment over phoneme classes. */
function align(expected: string[], actual: string[]): AlignedStep[] {
  const n = expected.length;
  const m = actual.length;
  const GAP = -1;
  const MATCH = 2;
  const MISMATCH = -1;

  const score: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) score[i]![0] = i * GAP;
  for (let j = 1; j <= m; j++) score[0]![j] = j * GAP;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const same = expected[i - 1] === actual[j - 1];
      score[i]![j] = Math.max(
        score[i - 1]![j - 1]! + (same ? MATCH : MISMATCH),
        score[i - 1]![j]! + GAP,
        score[i]![j - 1]! + GAP,
      );
    }
  }

  const steps: AlignedStep[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const same = expected[i - 1] === actual[j - 1];
      if (score[i]![j] === score[i - 1]![j - 1]! + (same ? MATCH : MISMATCH)) {
        steps.push({ op: same ? 'match' : 'sub', expectedIndex: i - 1 });
        i--; j--;
        continue;
      }
    }
    if (i > 0 && score[i]![j] === score[i - 1]![j]! + GAP) {
      steps.push({ op: 'del', expectedIndex: i - 1 });
      i--;
      continue;
    }
    steps.push({ op: 'ins', expectedIndex: Math.max(0, i - 1) });
    j--;
  }
  return steps.reverse();
}

/** Rules we can genuinely judge from a word-level transcript. */
const VERIFIABLE: ReadonlySet<TajweedRuleId> = new Set([
  'idgham_ghunnah',
  'idgham_no_ghunnah',
  'idgham_mutamathilayn',
  // iqlāb is deliberately excluded: a word-level transcript writes the nūn it
  // is spelled with, so grading it would flag correct recitations as wrong.
  'lam_shamsiyyah',
  'lam_qamariyyah',
]);

export function scoreRecitation(
  expectedAyah: PhonemizedAyah,
  transcript: string,
): RecitationReportData {
  const actual = phonemizeTranscript(transcript).map(phonemeClass).filter(Boolean);

  // Expected phonemes, flattened but remembering which word each came from.
  const flat: { cls: string; word: number }[] = [];
  expectedAyah.words.forEach((word) => {
    word.phonemes.forEach((symbol) => {
      const cls = phonemeClass(symbol);
      if (cls) flat.push({ cls, word: word.index });
    });
  });

  const steps = align(flat.map((f) => f.cls), actual);

  const stats = new Map<number, { hit: number; total: number; sub: number; del: number }>();
  expectedAyah.words.forEach((w) => stats.set(w.index, { hit: 0, total: 0, sub: 0, del: 0 }));

  steps.forEach((step) => {
    const slot = flat[step.expectedIndex];
    if (!slot) return;
    const s = stats.get(slot.word);
    if (!s) return;
    if (step.op === 'ins') return;
    s.total++;
    if (step.op === 'match') s.hit++;
    else if (step.op === 'sub') s.sub++;
    else if (step.op === 'del') s.del++;
  });

  const empty = actual.length === 0;
  let missedWords = 0;

  const words: WordReport[] = expectedAyah.words.map((word) => {
    const s = stats.get(word.index) ?? { hit: 0, total: 0, sub: 0, del: 0 };
    const accuracy = s.total === 0 ? 0 : s.hit / s.total;
    const unverifiedRules = word.rules.filter((r) => !VERIFIABLE.has(r));
    const reasons: string[] = [];

    let verdict: WordVerdict;
    if (empty) {
      verdict = 'unsure';
      reasons.push('Nothing was picked up from the recording for this word.');
    } else if (accuracy >= 0.85) {
      verdict = 'correct';
    } else if (accuracy >= 0.55) {
      verdict = 'unsure';
      reasons.push('Some letters here came through unclearly.');
    } else {
      verdict = 'wrong';
      missedWords++;
      reasons.push(s.del > s.sub ? 'This word sounds skipped or cut short.' : 'Some letters here sound different from the expected reading.');
    }

    if (verdict !== 'correct') {
      word.rules
        .filter((r) => VERIFIABLE.has(r))
        .forEach((r) => reasons.push(`Check the ${TAJWEED_RULES[r].name}: ${TAJWEED_RULES[r].hint}`));
    }

    return { index: word.index, text: word.text, verdict, reasons, rules: word.rules, unverifiedRules, accuracy };
  });

  const totalPhonemes = flat.length || 1;
  const hits = Array.from(stats.values()).reduce((sum, s) => sum + s.hit, 0);
  const letterScore = empty ? 0 : Math.round((hits / totalPhonemes) * 100);

  const ruleWords = words.filter((w) => w.rules.some((r) => VERIFIABLE.has(r)));
  const ruleScore = empty
    ? 0
    : ruleWords.length === 0
      ? letterScore
      : Math.round((ruleWords.filter((w) => w.verdict === 'correct').length / ruleWords.length) * 100);

  return {
    letterScore,
    ruleScore,
    advice: buildAdvice(letterScore, ruleScore, missedWords, empty),
    words,
    transcript,
    missedWords,
  };
}

function buildAdvice(letter: number, rule: number, missed: number, empty: boolean): string {
  if (empty) return 'The recording came back silent — record again a little closer to the microphone.';
  if (letter >= 90 && rule >= 90) return 'Excellent — clear letters throughout. Keep this pace.';
  if (missed > 0) return `Slow down and give each word its full sound — ${missed} word${missed === 1 ? '' : 's'} need another attempt.`;
  if (rule < letter - 10) return 'Letters are solid; focus next on the Tajweed rules highlighted below.';
  if (letter >= 70) return 'Close. Re-listen to the reciter for the highlighted words, then try once more.';
  return 'Take it one word at a time with the reciter before recording the full ayah.';
}
