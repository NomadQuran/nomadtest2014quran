/**
 * Recitation tracks for the printed Qa'idah pages, plus the timing marks that
 * cut each track into single cells.
 *
 * A Qa'idah cell is a specific printed exercise (a letter in a given position, a
 * harakah syllable, a joined word). Qur'anic word audio is NOT a substitute for
 * it, so this file only ever holds recordings that were checked against the
 * exact page they are attached to.
 *
 * `QAIDA_PAGE_TRACKS` maps a printed page number to one continuous recording of
 * that page. `QAIDA_CELL_SLICES` maps a cell key (`cell:{page}:{row}:{col}`) to
 * the start/end seconds of that cell inside its page track. Timings are produced
 * with the admin timing tool at `/admin/noorani-audio` and pasted back here.
 */

export interface QaidaPageTrack {
  /** Direct URL of a continuous recitation of this printed page. */
  url: string;
  /** Where the recording came from, for attribution and re-verification. */
  source: string;
  /** Licensing note, when the source states one. */
  license?: string | undefined;
}

export interface QaidaCellSlice {
  /** Seconds into the page track where this cell begins. */
  start: number;
  /** Seconds into the page track where this cell ends. */
  end: number;
}

/** Page number → continuous recording of that page. */
export const QAIDA_PAGE_TRACKS: Record<number, QaidaPageTrack> = {
  // 7: { url: "https://.../qaida-lesson-03.mp3", source: "…", license: "…" },
};

/** `cell:{page}:{row}:{col}` → slice inside that page's track. */
export const QAIDA_CELL_SLICES: Record<string, QaidaCellSlice> = {
  // "cell:7:1:1": { start: 0, end: 1.8 },
};

/** Pages that have a track attached, ascending. */
export const tracksPages = (): number[] =>
  Object.keys(QAIDA_PAGE_TRACKS)
    .map(Number)
    .sort((a, b) => a - b);
