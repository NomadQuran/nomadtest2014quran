/**
 * Live Mushaf following with Tilawa's on-device streaming model (MIT, yazinsai/tilawa).
 * Model + reference download once from tilawa.dev and stay in Cache Storage.
 * Words are matched by {surah, ayah, word} (1-based), the same keys as the Mushaf vectors.
 */
import { createTilawa, prepareMicrophone, type Tilawa, type Microphone, type PreparedMicrophone } from '@tilawa/core/web';
import type { PositionEvent } from '@tilawa/core';
import type { MushafReciteWord } from '@/lib/mushafRecite';

const ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
let engine: Promise<Tilawa> | null = null;
const progressListeners = new Set<(fraction: number) => void>();

export function loadTilawa(onProgress?: (fraction: number) => void): Promise<Tilawa> {
  if (onProgress) progressListeners.add(onProgress);
  if (!engine) {
    engine = createTilawa({ tier: 'lite', wasmPaths: ORT_WASM, telemetry: false,
      onProgress: p => {
        const fraction = p.stage === 'model' ? p.fraction : p.stage === 'warmup' ? 1 : 0;
        progressListeners.forEach(listener => listener(fraction));
      } });
    engine.catch(() => { engine = null; });
  }
  const pending = engine;
  return pending.finally(() => { if (onProgress) progressListeners.delete(onProgress); });
}

export { prepareMicrophone, type PreparedMicrophone };

/** Contiguous same-surah run starting at `from`: Tilawa memorization passages cover one surah. */
export function surahSegment(words: readonly MushafReciteWord[], from: number) {
  const first = words[from];
  let end = from;
  while (end + 1 < words.length && words[end + 1]!.surah === first!.surah) end++;
  return { end, passage: { surah: first!.surah, fromAyah: first!.ayah, toAyah: words[end]!.ayah } };
}

/** Index of the furthest recited page word, never moving backward. */
export function advanceTo(words: readonly MushafReciteWord[], current: number, ref: { surah: number; ayah: number; word: number }) {
  const i = words.findIndex(w => w.surah === ref.surah && w.ayah === ref.ayah && w.word === ref.word);
  return i > current ? i : current;
}

export interface TilawaFollow { stop(): Promise<void> }

/** Resolve global ambiguity only when there is one well-fitting location on this page. */
export function matchPagePosition(words: readonly MushafReciteWord[], event: PositionEvent, focusedSurah?: number) {
  if (event.state !== 'locked' && event.state !== 'ambiguous') return undefined;
  const candidates = event.observed.flatMap(candidate => {
    if (candidate.per > 0.35 || candidate.cost > 0.35) return [];
    const index = words.findIndex(w => w.surah === candidate.word.surah && w.ayah === candidate.word.ayah && w.word === candidate.word.word);
    if (index < 0 || (focusedSurah !== undefined && candidate.word.surah !== focusedSurah)) return [];
    const start = words.findIndex(w => w.surah === candidate.span.start.surah && w.ayah === candidate.span.start.ayah && w.word === candidate.span.start.word);
    // A clipped span can begin on the previous page; never fill an unobserved page prefix.
    const from = start < 0 ? index : Math.min(start, index);
    return [{ index, from, surah: candidate.word.surah }];
  });
  if (!candidates.length) return undefined;
  const first = candidates[0];
  if (event.state === 'ambiguous' && (first!.index <= first!.from || candidates.some(c => c.index !== first!.index))) return undefined;
  return first;
}

/** One continuous microphone, acquisition anywhere on the page, then forward following within that surah. */
export async function followPage(tilawa: Tilawa, words: readonly MushafReciteWord[],
  onWord: (index: number, from: number) => void, onError: (e: unknown) => void,
  prepared?: PreparedMicrophone, onPageEnd?: () => readonly MushafReciteWord[] | undefined): Promise<TilawaFollow> {
  const session = tilawa.startFreeRecitation();
  let focusedSurah: number | undefined;
  let pos = -1;
  let stopped = false;
  session.subscribe(e => {
    if (stopped || e.type !== 'position') return;
    const match = matchPagePosition(words, e, focusedSurah);
    if (!match || match.index <= pos) return;
    focusedSurah = match.surah;
    const previous = pos;
    pos = match.index;
    onWord(pos, Math.max(match.from, previous + 1));
    if (!words[pos + 1] || words[pos + 1]!.surah !== focusedSurah) focusedSurah = undefined;
    if (pos === words.length - 1 && onPageEnd) {
      const next = onPageEnd();
      if (next?.length) { words = next; pos = -1; focusedSurah = undefined; }
    }
  });
  let mic: Microphone | undefined;
  try { mic = await tilawa.listen(session, { ...(prepared ? { prepared } : {}), onError }); }
  catch (e) { stopped = true; session.dispose(); throw e; }
  let stopping: Promise<void> | undefined;
  return { stop: () => {
    stopped = true;
    stopping ??= (async () => { await mic?.stop().catch(() => undefined); session.dispose(); })();
    return stopping;
  } };
}

/** Swap page targets synchronously; never restart the microphone at a printed page boundary. */
export function followMushafPages(tilawa: Tilawa, pages: readonly (readonly MushafReciteWord[])[], startPage: number,
  onWord: (page: number, index: number, from: number) => void,
  onAdvance: (page: number) => void, onComplete: () => void, onError: (e: unknown) => void,
  prepared?: PreparedMicrophone): Promise<TilawaFollow> {
  let page = startPage;
  return followPage(tilawa, pages[page - 1]!, (index, from) => onWord(page, index, from), onError, prepared, () => {
    if (page === 604) { onComplete(); return undefined; }
    const next = pages[page];
    if (!next?.length) { onError(new Error('Recitation words unavailable for the next page.')); return undefined; }
    page++;
    onAdvance(page);
    return next;
  });
}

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
  try { mic = await tilawa.listen(session, { ...(prepared ? { prepared } : {}), onError }); }
  catch (e) { session.dispose(); throw e; }
  return { end, stop: async () => { await mic?.stop().catch(() => undefined); session.dispose(); } };
}
