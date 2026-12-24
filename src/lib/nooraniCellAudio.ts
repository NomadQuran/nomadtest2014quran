/**
 * Audio for the printed Qa'idah cells.
 *
 * A cell is a specific printed exercise (a letter in a given position, a
 * syllable, a joined word). Qur'an word-by-word or ayah recitation is NOT a
 * valid substitute: the sound would not match what the learner is pointing at.
 * So resolution is exact-only — a cell either resolves to a recording verified
 * for that exact page/row/column, or it plays nothing and the reader says so.
 *
 * Two shapes are supported:
 *  - a page track sliced per cell (`nooraniCellAudio.generated.ts`), which is
 *    how per-lesson recitations are attached, and
 *  - a standalone per-cell file, for one-off recordings.
 *
 * Admin timing corrections are stored per page in localStorage and always win
 * over the generated slices, so a mis-marked page can be fixed in place.
 */

import { hostedUrl, playableUrl } from "@/lib/qaidaAudioHost";
import {
  QAIDA_CELL_SLICES,
  QAIDA_PAGE_TRACKS,
  type QaidaCellSlice,
  type QaidaPageTrack,
} from "@/data/nooraniCellAudio.generated";

export type { QaidaPageTrack, QaidaCellSlice };

/** A playable cell recording: a whole file, or a window inside a page track. */
export interface QaidaCellAudio {
  url: string;
  /** Start second inside the file; 0 for standalone clips. */
  start: number;
  /** End second inside the file; undefined plays to the end of the file. */
  end?: number | undefined;
  source?: string | undefined;
}

/** Standalone per-cell recordings, keyed by `cell:{page}:{row}:{col}`. */
export const QAIDA_CELL_AUDIO: Record<string, { url: string; source?: string | undefined }> = {};

// ── Admin overrides ─────────────────────────────────────────────────────────

const SLICE_KEY = "qaida-cell-slices-v1";
const TRACK_KEY = "qaida-page-tracks-v1";

type SliceMap = Record<string, QaidaCellSlice>;
type TrackMap = Record<string, QaidaPageTrack>;

const read = <T,>(key: string): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") as T;
  } catch {
    return {} as T;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent("qaida-audio-changed"));
};

/** Track for a page: admin override first, then the committed baseline. */
export function getPageTrack(page: number): QaidaPageTrack | null {
  return read<TrackMap>(TRACK_KEY)[String(page)] ?? QAIDA_PAGE_TRACKS[page] ?? null;
}

export function setPageTrack(page: number, track: QaidaPageTrack | null): void {
  const map = read<TrackMap>(TRACK_KEY);
  if (track) map[String(page)] = track;
  else delete map[String(page)];
  write(TRACK_KEY, map);
}

export function getCellSlice(key: string): QaidaCellSlice | null {
  return read<SliceMap>(SLICE_KEY)[key] ?? QAIDA_CELL_SLICES[key] ?? null;
}

export function setCellSlice(key: string, slice: QaidaCellSlice | null): void {
  const map = read<SliceMap>(SLICE_KEY);
  if (slice) map[key] = slice;
  else delete map[key];
  write(SLICE_KEY, map);
}

/** Everything an admin has marked, ready to paste into the generated file. */
export function exportAudioOverrides(): { tracks: TrackMap; slices: SliceMap } {
  return { tracks: read<TrackMap>(TRACK_KEY), slices: read<SliceMap>(SLICE_KEY) };
}

export function clearPageAudioOverrides(page: number): void {
  const tracks = read<TrackMap>(TRACK_KEY);
  delete tracks[String(page)];
  try {
    localStorage.setItem(TRACK_KEY, JSON.stringify(tracks));
  } catch {
    /* ignore */
  }
  const slices = read<SliceMap>(SLICE_KEY);
  const prefix = `cell:${page}:`;
  for (const k of Object.keys(slices)) if (k.startsWith(prefix)) delete slices[k];
  write(SLICE_KEY, slices);
}

// ── Resolution ──────────────────────────────────────────────────────────────

const pageOfKey = (key: string): number => Number(key.split(":")[1]);

/** Verified recording for a cell, or null when none exists. */
export function resolveCellAudio(key: string | null | undefined): QaidaCellAudio | null {
  if (!key) return null;

  const standalone = QAIDA_CELL_AUDIO[key];
  if (standalone) return { url: standalone.url, start: 0, source: standalone.source };

  const slice = getCellSlice(key);
  if (!slice) return null;
  const track = getPageTrack(pageOfKey(key));
  if (!track) return null;
  if (!(slice.end > slice.start)) return null;
  return { url: track.url, start: slice.start, end: slice.end, source: track.source };
}

export const hasCellAudio = (key: string | null | undefined) => resolveCellAudio(key) !== null;

/** True when the page has a track or at least one standalone cell recording. */
export function pageHasAnyCellAudio(page: number): boolean {
  if (getPageTrack(page)) {
    const prefix = `cell:${page}:`;
    const slices = { ...QAIDA_CELL_SLICES, ...read<SliceMap>(SLICE_KEY) };
    if (Object.keys(slices).some((k) => k.startsWith(prefix))) return true;
  }
  const prefix = `cell:${page}:`;
  return Object.keys(QAIDA_CELL_AUDIO).some((k) => k.startsWith(prefix));
}

/** How many cells on the page have usable audio. */
export function pageAudioCoverage(page: number, keys: string[]): number {
  return keys.filter((k) => hasCellAudio(k)).length;
}

/** Every distinct recording URL, for offline download. */
export function allCellAudioUrls(): string[] {
  const urls = Object.values(QAIDA_CELL_AUDIO).map((a) => a.url);
  const tracks: QaidaPageTrack[] = [
    ...Object.values(QAIDA_PAGE_TRACKS),
    ...Object.values(read<TrackMap>(TRACK_KEY)),
  ];
  for (const t of tracks) urls.push(t.url);
  return [...new Set(urls.map(hostedUrl))];
}


// ── Playback ────────────────────────────────────────────────────────────────
// One element so overlapping taps never stack voices.

let element: HTMLAudioElement | null = null;
let token = 0;

export function stopCellAudio() {
  token++;
  if (!element) return;
  try {
    element.pause();
    element.ontimeupdate = null;
    element.onended = null;
    element.onerror = null;
  } catch {
    /* ignore */
  }
}

const ensureElement = (): HTMLAudioElement => {
  if (!element) {
    element = new Audio();
    element.preload = "auto";
  }
  return element;
};

/**
 * Plays a cell recording (a whole clip, or its window inside a page track).
 * Resolves when it ends, is superseded, or fails.
 */
export async function playCellAudio(
  audio: QaidaCellAudio | null,
  opts: { rate?: number | undefined } = {},
): Promise<boolean> {
  if (!audio) return false;
  stopCellAudio();
  const mine = ++token;
  const el = ensureElement();
  el.playbackRate = opts.rate ?? 1;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (value: boolean) => {
      if (settled) return;
      settled = true;
      el.ontimeupdate = null;
      el.onended = null;
      el.onerror = null;
      if (mine === token && audio.end !== undefined) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
      resolve(value && mine === token);
    };

    el.onended = () => done(true);
    el.onerror = () => done(false);
    if (audio.end !== undefined) {
      // A repeat re-plays the same window, so the element can still report the
      // previous pass's position for a tick or two after the seek. Wait until
      // playback is actually back inside the window before watching for the end.
      let entered = false;
      el.ontimeupdate = () => {
        if (mine !== token) return done(false);
        const t = el.currentTime;
        if (!entered) {
          if (t < (audio.end as number)) entered = true;
          return;
        }
        if (t >= (audio.end as number)) done(true);
      };
    }

    const start = () => {
      try {
        el.currentTime = audio.start || 0;
      } catch {
        /* seeking before metadata — the loadedmetadata path retries */
      }
      el.play().catch(() => done(false));
    };

    // Prefers a downloaded copy, so a saved lesson plays with no connection.
    playableUrl(audio.url).then((src) => {
      if (mine !== token) return done(false);
      if (el.src !== src) {
        el.src = src;
        el.onloadedmetadata = () => {
          el.onloadedmetadata = null;
          start();
        };
        el.load();
      } else {
        start();
      }
    });
  });
}


/** Duration of a cell slice in seconds, for echo-back pacing. */
export const cellAudioDuration = (audio: QaidaCellAudio | null): number | null =>
  audio && audio.end !== undefined ? Math.max(0, audio.end - audio.start) : null;
