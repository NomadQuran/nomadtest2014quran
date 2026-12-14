import type { CheckerEvent, PronunciationErrorClass, Tilawa } from '@tilawa/core';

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
    return { ...tajweedFindings(events, surah, ayah), coverage: covered.size, totalWords };
  } finally { unsubscribe(); session.dispose(); }
}
