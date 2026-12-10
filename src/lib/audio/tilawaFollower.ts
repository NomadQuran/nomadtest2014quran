/**
 * Live Mushaf following with Tilawa's on-device streaming model (MIT, yazinsai/tilawa).
 * Model + reference download once from tilawa.dev and stay in Cache Storage.
 * Words are matched by {surah, ayah, word} (1-based), the same keys as the Mushaf vectors.
 */
import { createTilawa, prepareMicrophone, type Tilawa, type Microphone, type PreparedMicrophone } from '@tilawa/core/web';
import type { MushafReciteWord } from '@/lib/mushafRecite';

const ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
let engine: Promise<Tilawa> | null = null;

export function loadTilawa(onProgress?: (fraction: number) => void): Promise<Tilawa> {
  if (!engine) {
    engine = createTilawa({ tier: 'lite', wasmPaths: ORT_WASM, telemetry: false,
      onProgress: p => onProgress?.(p.stage === 'model' ? p.fraction : p.stage === 'warmup' ? 1 : 0) });
    engine.catch(() => { engine = null; });
  }
  return engine;
}

export { prepareMicrophone, type PreparedMicrophone };

/** Contiguous same-surah run starting at `from`: Tilawa memorization passages cover one surah. */
export function surahSegment(words: readonly MushafReciteWord[], from: number) {
  const first = words[from];
  let end = from;
  while (end + 1 < words.length && words[end + 1].surah === first.surah) end++;
  return { end, passage: { surah: first.surah, fromAyah: first.ayah, toAyah: words[end].ayah } };
}

/** Index of the furthest recited page word, never moving backward. */
export function advanceTo(words: readonly MushafReciteWord[], current: number, ref: { surah: number; ayah: number; word: number }) {
  const i = words.findIndex(w => w.surah === ref.surah && w.ayah === ref.ayah && w.word === ref.word);
  return i > current ? i : current;
}

export interface TilawaFollow { stop(): Promise<void> }

/** Follows one surah segment; `onWord(index)` fires with the furthest recited page index. */
export async function followSegment(tilawa: Tilawa, words: readonly MushafReciteWord[], from: number,
  onWord: (index: number) => void, onError: (e: unknown) => void, prepared?: PreparedMicrophone): Promise<TilawaFollow & { end: number }> {
  const { end, passage } = surahSegment(words, from);
  const session = tilawa.startMemorization(passage);
  let pos = from - 1;
  session.subscribe(e => {
    if (e.type !== 'position' || e.state !== 'locked') return;
    const best = e.observed[0];
    if (!best) return;
    const next = advanceTo(words, pos, best.word);
    if (next > pos && next <= end) { pos = next; onWord(next); }
  });
  let mic: Microphone | undefined;
  try { mic = await tilawa.listen(session, { prepared, onError }); }
  catch (e) { session.dispose(); throw e; }
  return { end, stop: async () => { await mic?.stop().catch(() => undefined); session.dispose(); } };
}
