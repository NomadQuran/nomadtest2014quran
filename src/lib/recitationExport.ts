/**
 * Getting review recordings out of the browser and back in again.
 *
 * Clearing browser data wipes everything a web app stores on the device, so a
 * recording only becomes permanent once it is saved into the phone's own files.
 * Two shapes are supported:
 *
 *  - a plain `.wav` — plays in any music or voice app;
 *  - a `.nomadrec` backup — the same audio plus the verse timings and the
 *    pass / needs-work marks, so importing it restores the whole review.
 */
import { surahMap } from "@/data/surahs";
import {
  saveReviewResult,
  type AyahMark,
  type AyahTiming,
  type FinalReviewResult,
} from "@/lib/lessonPlanReview";

const MAGIC = "NOMADREC1";
export const PACKAGE_EXTENSION = ".nomadrec";

interface PackageMeta {
  surahNumber: number;
  completedAt: string;
  durationSeconds: number;
  totalAyahs: number;
  marks: Record<number, AyahMark>;
  ayahTimings?: Record<number, AyahTiming>;
}

const safeName = (surahNumber: number): string => {
  const name = surahMap.get(surahNumber)?.englishName ?? `Surah-${surahNumber}`;
  return `Nomad-${String(surahNumber).padStart(3, "0")}-${name.replace(/[^A-Za-z0-9]+/g, "-")}`;
};

/** Wraps the audio and the review details into one portable file. */
export const buildReviewPackage = async (
  result: FinalReviewResult,
  audio: Blob,
): Promise<Blob> => {
  const meta: PackageMeta = {
    surahNumber: result.surahNumber,
    completedAt: result.completedAt,
    durationSeconds: result.durationSeconds,
    totalAyahs: result.totalAyahs,
    marks: result.marks,
    ayahTimings: result.ayahTimings,
  };
  const header = new TextEncoder().encode(JSON.stringify(meta));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.byteLength);
  return new Blob([new TextEncoder().encode(MAGIC), length, header, audio], {
    type: "application/octet-stream",
  });
};

/** Reads a `.nomadrec` backup back into its review details and audio. */
export const readReviewPackage = async (
  file: Blob,
): Promise<{ meta: PackageMeta; audio: Blob } | null> => {
  try {
    const head = new Uint8Array(await file.slice(0, MAGIC.length + 4).arrayBuffer());
    if (new TextDecoder().decode(head.slice(0, MAGIC.length)) !== MAGIC) return null;
    const metaLength = new DataView(head.buffer).getUint32(MAGIC.length);
    const start = MAGIC.length + 4;
    const metaText = await file.slice(start, start + metaLength).text();
    const meta = JSON.parse(metaText) as PackageMeta;
    if (!meta?.surahNumber) return null;
    const audio = file.slice(start + metaLength);
    return { meta, audio: new Blob([audio], { type: "audio/wav" }) };
  } catch {
    return null;
  }
};

/** Saves a file into the phone's own storage (share sheet) or downloads it. */
const deliverFile = async (blob: Blob, filename: string): Promise<"shared" | "downloaded"> => {
  const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
  const canShare =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  if (canShare) {
    try {
      await navigator.share({ files: [file], title: filename });
      return "shared";
    } catch (err) {
      // A cancelled share sheet should not fall through to a download.
      if (err instanceof Error && err.name === "AbortError") return "shared";
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return "downloaded";
};

/** Exports the recording as plain audio the phone can play anywhere. */
export const exportRecordingAudio = (result: FinalReviewResult, audio: Blob) =>
  deliverFile(audio, `${safeName(result.surahNumber)}.wav`);

/** Exports audio + verse timings + marks as a restorable backup. */
export const exportReviewPackage = async (result: FinalReviewResult, audio: Blob) =>
  deliverFile(
    await buildReviewPackage(result, audio),
    `${safeName(result.surahNumber)}${PACKAGE_EXTENSION}`,
  );

/**
 * Restores a file picked from the phone. A backup brings its review back with
 * timings and marks; a plain audio file is stored against the surah given.
 */
export const importRecordingFile = async (
  file: File,
  fallbackSurah?: number,
): Promise<FinalReviewResult | null> => {
  const pkg = await readReviewPackage(file);
  if (pkg) {
    const result: FinalReviewResult = {
      surahNumber: pkg.meta.surahNumber,
      completedAt: pkg.meta.completedAt || new Date().toISOString(),
      durationSeconds: pkg.meta.durationSeconds || 0,
      totalAyahs: pkg.meta.totalAyahs || surahMap.get(pkg.meta.surahNumber)?.numberOfAyahs || 0,
      marks: pkg.meta.marks ?? {},
      hasRecording: true,
      ayahTimings: pkg.meta.ayahTimings,
    };
    return saveReviewResult(result, pkg.audio);
  }

  if (!fallbackSurah) return null;
  const audio = new Blob([await file.arrayBuffer()], { type: file.type || "audio/wav" });
  return saveReviewResult(
    {
      surahNumber: fallbackSurah,
      completedAt: new Date().toISOString(),
      durationSeconds: 0,
      totalAyahs: surahMap.get(fallbackSurah)?.numberOfAyahs ?? 0,
      marks: {},
      hasRecording: true,
    },
    audio,
  );
};
