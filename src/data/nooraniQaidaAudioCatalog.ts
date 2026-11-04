/**
 * Openly downloadable lesson recordings discovered in the Internet Archive's
 * `NuraniQaida` item. These are full teaching tracks, not cell recordings.
 * They are therefore available for download and admin timing, but are never
 * played for an individual cell until its exact start/end has been verified.
 *
 * The item has no formal license field. Treat it as free to stream/download from
 * Archive.org with redistribution status unclear; keep attribution visible.
 */

import { hqLessonUrl } from "@/lib/qaidaAudioHost";

export interface QaidaLessonAudioTrack {
  lesson: number;
  label: string;
  /** Our own hosted copy, served on a stable URL and cacheable for offline use. */
  url: string;
  /** Original Archive.org location, kept for attribution and re-verification. */
  archiveUrl: string;
  durationSeconds: number;
  source: string;
  license: "unclear";
}

const archive = (file: string) =>
  `https://archive.org/download/e2888565_rmqkr_001/${encodeURIComponent(file)}`;

const source = "Markaz al-Furqan studio recording — Internet Archive e2888565_rmqkr_001";


export const QAIDA_LESSON_AUDIO: QaidaLessonAudioTrack[] = (
  [
  [1, "001.mp3", 73.82],
  [2, "002.mp3", 373.52],
  [3, "003.mp3", 164.68],
  [4, "004.mp3", 269.82],
  [5, "005.mp3", 294.95],
  [6, "006.mp3", 370.08],
  [7, "007.mp3", 113.11],
  [8, "008.mp3", 805.56],
  [9, "009.mp3", 980.48],
  [10, "010.mp3", 397.11],
  [11, "011.mp3", 1056.76],
  [12, "012.mp3", 249.73],
  [13, "013.mp3", 603.3],
  [14, "014.mp3", 215.69],
  [15, "015.mp3", 291.74],
  [16, "016.mp3", 315.61],
  [17, "017.mp3", 740.13],
  ] as const
).map(([lesson, file, durationSeconds]) => ({
  lesson,
  label: `Lesson ${lesson}`,
  url: hqLessonUrl(lesson),
  archiveUrl: archive(file),
  durationSeconds,
  source,
  license: "unclear" as const,
}));

export const allQaidaLessonAudioUrls = () => QAIDA_LESSON_AUDIO.map((track) => track.url);
