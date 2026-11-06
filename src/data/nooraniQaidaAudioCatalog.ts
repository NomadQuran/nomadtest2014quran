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
  `https://archive.org/download/ahlam_11_201604/${encodeURIComponent(file)}`;

const source = "Markaz al-Furqan CD (Sheikh Mohammad Farooq Al-Raa'i) — Internet Archive ahlam_11_201604";


export const QAIDA_LESSON_AUDIO: QaidaLessonAudioTrack[] = (
  [
  [1, "1 الدرس الأول حروف 1الهجاء المفرده.mp3", 97.99],
  [2, "2 الدرس الثاني حروف الهجاء المركبة.mp3", 421.02],
  [3, "3 الدرس الثالث الحروف المقطعة.mp3", 212.65],
  [4, "4 الدرس الرابع الحروف المتحركة.mp3", 188.7],
  [5, "5 الدرس الخامس الحروف المنونة التنوين.mp3", 248.46],
  [6, "6 الدرس السادس تدريبات على الحركات والتنوين.mp3", 436.42],
  [7, "7 الدرس السابع الألف الصغيرة والياء الصغيرة والواو الصغيرة.mp3", 128.97],
  [8, "8 الدرس الثامن حروف المد واللين.mp3", 730.7],
  [9, "9 الدرس التاسع تدريبات على التنوين وأحرف المد الثلاثة وحرفي اللين.mp3", 967.92],
  [10, "10 الدرس العاشر السكون.mp3", 423.97],
  [11, "11 الدرس الحادي عشر تدريبات على السكون.mp3", 1131.51],
  [12, "12 الدرس الثاني عشر التشديد.mp3", 253.75],
  [13, "13 الدرس الثالث عشر تدريبات على الشدة.mp3", 605.28],
  [14, "14 الدرس الرابع عشر تدريبات على الشدة مع السكون.mp3", 220.65],
  [15, "15 الدرس الخامس عشر تدريبات شدتين فأكثر.mp3", 298.79],
  [16, "16 الدرس السادس عشر تدريبات الشدة مع المد.mp3", 363.4],
  [17, "17 الدرس الاخير.mp3", 804.92],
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
