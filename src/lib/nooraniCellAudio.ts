/**
 * Audio for the printed Qa'idah cells.
 *
 * A Qa'idah cell is a specific printed exercise (a letter in a given position,
 * a syllable, a joined word). Qur'an word-by-word or ayah recitation is NOT a
 * valid substitute for it: the sound would not match what the learner is
 * pointing at. So this map is intentionally exact-only — a cell either has a
 * recording verified against that exact page/row/column, or it plays nothing
 * and the reader says so.
 *
 * Keys are `cell:{page}:{row}:{col}` (see `cellKey` in `nooraniCellMap`).
 *
 * The Markaz al-Furqan edition we render is distributed as page scans only; no
 * rights-cleared recitation set aligned to these exact pages is available yet,
 * so the map starts empty and is filled in as verified audio is added.
 */

export interface QaidaCellAudio {
  /** Direct URL of a recording of exactly this printed cell. */
  url: string;
  /** Optional human note about the recording source. */
  source?: string;
}

export const QAIDA_CELL_AUDIO: Record<string, QaidaCellAudio> = {
  // e.g. "cell:7:1:1": { url: "https://.../qaida-07-r1-c1.mp3", source: "..." },
};

/** Verified recording for a cell, or null when none exists. */
export function resolveCellAudio(key: string | null | undefined): QaidaCellAudio | null {
  if (!key) return null;
  return QAIDA_CELL_AUDIO[key] ?? null;
}

export const hasCellAudio = (key: string | null | undefined) => resolveCellAudio(key) !== null;

/** True when at least one cell on the page has verified audio. */
export function pageHasAnyCellAudio(page: number): boolean {
  const prefix = `cell:${page}:`;
  return Object.keys(QAIDA_CELL_AUDIO).some((k) => k.startsWith(prefix));
}

/** Every distinct cell recording URL (for offline download). */
export const allCellAudioUrls = () =>
  [...new Set(Object.values(QAIDA_CELL_AUDIO).map((a) => a.url))];

// ── Playback ────────────────────────────────────────────────────────────────
// One element so overlapping taps never stack voices.

let element: HTMLAudioElement | null = null;
let token = 0;

export function stopCellAudio() {
  token++;
  if (!element) return;
  try {
    element.pause();
    element.removeAttribute("src");
  } catch {
    /* ignore */
  }
}

/** Plays a cell recording; resolves when it ends, is superseded, or fails. */
export async function playCellAudio(
  audio: QaidaCellAudio | null,
  opts: { rate?: number } = {},
): Promise<boolean> {
  if (!audio) return false;
  stopCellAudio();
  const mine = ++token;
  if (!element) {
    element = new Audio();
    element.preload = "auto";
  }
  const el = element;
  el.playbackRate = opts.rate ?? 1;

  return new Promise<boolean>((resolve) => {
    const done = (value: boolean) => {
      el.onended = null;
      el.onerror = null;
      resolve(value && mine === token);
    };
    el.onended = () => done(true);
    el.onerror = () => done(false);
    el.src = audio.url;
    el.play().catch(() => done(false));
  });
}
