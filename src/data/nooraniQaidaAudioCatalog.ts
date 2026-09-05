/**
 * Openly downloadable lesson recordings discovered in the Internet Archive's
 * `NuraniQaida` item. These are full teaching tracks, not cell recordings.
 * They are therefore available for download and admin timing, but are never
 * played for an individual cell until its exact start/end has been verified.
 *
 * The item has no formal license field. Treat it as free to stream/download from
 * Archive.org with redistribution status unclear; keep attribution visible.
 */

import { hostedLessonUrl } from "@/lib/qaidaAudioHost";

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
  `https://archive.org/download/NuraniQaida/${encodeURIComponent(file)}`;

const source = "Internet Archive — NuraniQaida";


export const QAIDA_LESSON_AUDIO: QaidaLessonAudioTrack[] = [
  [1, "02 - Tape # 1 - qnorania-2A - lesson 1.mp3", 73.77],
  [2, "03 - Tape # 1 - qnorania-2A - lesson 2.mp3", 373.47],
  [3, "04 - Tape # 1 - qnorania-2A - lesson 3.mp3", 164.62],
  [4, "05 - Tape # 1 - qnorania-2A - lesson 4.mp3", 269.74],
  [5, "06 - Tape # 1 - qnorania-2A - lesson 5.mp3", 294.9],
  [6, "07 - Tape # 1 - qnorania-2A - lesson 6.mp3", 370],
  [7, "08 - Tape # 1 - qnorania-2A - lesson 7.mp3", 113.06],
  [8, "01 - Tape # 1 - qnorania-2B - lesson 8.mp3", 606.17],
  [9, "02 - Tape # 1 - qnorania-2B - lesson 9.mp3", 980.43],
  [10, "03 - Tape # 1 - qnorania-2B - lesson 10.mp3", 397.06],
  [11, "02 - Tape # 2 - qnorania-1A - lesson 11.mp3", 1056.7],
  [12, "03 - Tape # 2 - qnorania-1A - lesson 12.mp3", 249.65],
  [13, "04 - Tape # 2 - qnorania-1A - lesson 13.mp3", 402.31],
  [14, "02 - Tape # 2 - qnorania-1B - lesson 14.mp3", 215.61],
  [15, "03 - Tape # 2 - qnorania-1B - lesson 15.mp3", 291.68],
  [16, "04 - Tape # 2 - qnorania-1B - lesson 16.mp3", 315.56],
  [17, "05 - Tape # 2 - qnorania-1B - lesson 17 - last lesson.mp3", 740.07],
].map(([lesson, file, durationSeconds]) => ({
  lesson: lesson as number,
  label: file as string,
  url: hostedLessonUrl(lesson as number),
  archiveUrl: archive(file as string),
  durationSeconds: durationSeconds as number,
  source,
  license: "unclear" as const,
}));


export const allQaidaLessonAudioUrls = () => QAIDA_LESSON_AUDIO.map((track) => track.url);
