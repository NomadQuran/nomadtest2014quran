import type { CheckerEvent, PronunciationErrorClass, Tilawa } from '@tilawa/core';
import type { PhonemizedAyah } from './phonemizer';
import type { RecitationReportData, WordReport } from './recitationScore';

/** Only Tajweed classes, not short vowels, consonant substitutions or memorization grading. */
export const TAJWEED_CLASSES: readonly PronunciationErrorClass[] = ['madd_natural', 'missing_shadda', 'tafkheem', 'ghunna', 'qalqalah'];
export const TAJWEED_LABELS: Record<string, string> = {
  madd_natural: 'Madd — check the obligatory stretch',
  missing_shadda: 'Shaddah — hold the doubled letter',
  tafkheem: 'Tafkheem — check heavy/light articulation',
  ghunna: 'Ghunnah — check the nasal sound',
  qalqalah: 'Qalqalah — check the echo',
};
export interface TajweedCheckReport {
  findings: CheckerEvent[];
  uncertain: CheckerEvent[];
  coverage: number;
  totalWords: number;
  /** 1-based words of the ayah the engine followed. */
  coveredWords?: number[] | undefined;
}
export function tajweedFindings(events: readonly CheckerEvent[], surah: number, ayah: number) {
  // Last state wins: never keep an alert later withdrawn by the engine.
  const latest = new Map(events.map(e => [e.id, e]));
  const relevant = [...latest.values()].filter(e => e.location.surah === surah && e.location.ayah === ayah && TAJWEED_CLASSES.includes(e.errorClass as PronunciationErrorClass));
  return { findings: relevant.filter(e => e.state === 'confirmed'), uncertain: relevant.filter(e => e.state === 'uncertain') };
}
export async function evaluateTajweed(engine: Tilawa, surah: number, ayah: number, samples: Float32Array, totalWords: number, signal?: AbortSignal): Promise<TajweedCheckReport> {
  const session = engine.startMemorization({ surah, fromAyah: ayah, toAyah: ayah }, { pronunciation: { classes: TAJWEED_CLASSES } });
  const events: CheckerEvent[] = [];
  const covered = new Set<number>();
  const unsubscribe = session.subscribe(e => {
    if (e.type === 'checker') events.push(e);
    if (e.type === 'position' && e.state === 'locked') {
      const span = e.observed[0]?.span;
      if (span?.start.surah === surah && span.start.ayah === ayah && span.end.surah === surah && span.end.ayah === ayah) {
        for (let w = Math.max(1, span.start.word); w <= Math.min(totalWords, span.end.word); w++) covered.add(w);
      }
    }
  });
  try {
    for (let offset = 0; offset < samples.length; offset += 5120) {
      signal?.throwIfAborted();
      await session.pushAudio(samples.subarray(offset, offset + 5120), 16000);
    }
    signal?.throwIfAborted();
    await session.end();
    return { ...tajweedFindings(events, surah, ayah), coverage: covered.size, totalWords, coveredWords: [...covered].sort((a, b) => a - b) };
  } finally { unsubscribe(); session.dispose(); }
}

/**
 * Turns Tilawa's evidence into the scorecard sheet: a followed word with no alert is correct,
 * a confirmed Tajweed alert is wrong, an uncertain one is unsure, and an unfollowed word is missed.
 */
export function toRecitationReport(expected: PhonemizedAyah, check: TajweedCheckReport): RecitationReportData {
  const covered = new Set(check.coveredWords ?? []);
  const words: WordReport[] = expected.words.map(word => {
    const n = word.index + 1;
    const confirmed = check.findings.filter(f => f.location.word === n);
    const unsure = check.uncertain.filter(f => f.location.word === n);
    const reasons: string[] = [];
    let verdict: WordReport['verdict'] = 'correct';
    if (!covered.has(n)) { verdict = 'wrong'; reasons.push('This word was not heard clearly or was skipped.'); }
    if (confirmed.length) { verdict = 'wrong'; confirmed.forEach(f => reasons.push(TAJWEED_LABELS[f.errorClass] ?? f.errorClass)); }
    if (unsure.length && verdict === 'correct') verdict = 'unsure';
    unsure.forEach(f => reasons.push(`Unclear: ${TAJWEED_LABELS[f.errorClass] ?? f.errorClass}`));
    return { index: word.index, text: word.text, verdict, reasons, rules: word.rules, unverifiedRules: [], accuracy: verdict === 'correct' ? 1 : verdict === 'unsure' ? 0.7 : 0 };
  });
  const total = words.length || 1;
  const heard = words.filter(w => covered.has(w.index + 1)).length;
  const letterScore = Math.round((heard / total) * 100);
  const followed = words.filter(w => covered.has(w.index + 1));
  const ruleScore = followed.length ? Math.round((followed.filter(w => !check.findings.some(f => f.location.word === w.index + 1)).length / followed.length) * 100) : 0;
  const missedWords = total - heard;
  const advice = !heard ? 'Nothing clear was picked up — record again a little closer to the microphone.'
    : letterScore >= 90 && ruleScore >= 90 ? 'Excellent — clear words and Tajweed throughout. Keep this pace.'
    : missedWords > 0 ? `Slow down and give each word its full sound — ${missedWords} word${missedWords === 1 ? '' : 's'} need another attempt.`
    : 'Words are solid; focus next on the Tajweed rules highlighted below.';
  const transcript = followed.map(w => w.text).join(' ');
  return { letterScore, ruleScore, advice, words, transcript, missedWords };
}
