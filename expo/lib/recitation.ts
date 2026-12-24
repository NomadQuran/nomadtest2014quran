import { surahByNumber } from "./surahs";

export type Reciter = { id: string; name: string; style: "Murattal" | "Mujawwad"; folder: string };

// The same nine reciters as the website, in the same order, from the same per-verse recordings.
export const reciters: Reciter[] = [
  { id: "mishary", name: "Mishary Rashid Alafasy", style: "Murattal", folder: "Alafasy_128kbps" },
  { id: "sudais", name: "Abdul Rahman Al-Sudais", style: "Murattal", folder: "Abdurrahmaan_As-Sudais_192kbps" },
  { id: "shuraym", name: "Saud Ash-Shuraym", style: "Murattal", folder: "Saood_ash-Shuraym_128kbps" },
  { id: "shatri", name: "Abu Bakr Ash-Shatri", style: "Murattal", folder: "Abu_Bakr_Ash-Shaatree_128kbps" },
  { id: "hanirifai", name: "Hani Ar-Rifai", style: "Murattal", folder: "Hani_Rifai_192kbps" },
  { id: "husary", name: "Mahmoud Khalil Al-Husary", style: "Murattal", folder: "Husary_128kbps" },
  { id: "minshawi", name: "Mohamed Siddiq Al-Minshawi", style: "Mujawwad", folder: "Minshawy_Murattal_128kbps" },
  { id: "abdulbasit", name: "Abdul Basit Abdul Samad", style: "Mujawwad", folder: "Abdul_Basit_Mujawwad_128kbps" },
  { id: "abdulbasitmurattal", name: "Abdul Basit Abdul Samad", style: "Murattal", folder: "Abdul_Basit_Murattal_192kbps" },
];

export const DEFAULT_RECITER_ID = "mishary";

/** The chosen reciter, or the default when the stored choice is no longer offered. */
export function reciterById(id: string | null | undefined): Reciter {
  return reciters.find((r) => r.id === id) ?? (reciters[0] as Reciter);
}

const pad = (n: number) => String(n).padStart(3, "0");

/** One verse's recording by one reciter. */
export function verseUrl(reciter: Reciter, surah: number, ayah: number): string {
  return `https://everyayah.com/data/${reciter.folder}/${pad(surah)}${pad(ayah)}.mp3`;
}

/**
 * A surah's recordings in playing order. `opening` is true when the Bismillah is recited before verse 1: the
 * per-verse recordings leave it out everywhere except Al-Fatihah, where it is verse 1, and At-Tawbah has none.
 */
export type Queue = { surah: number; reciterId: string; opening: boolean; urls: string[] };

/** Verse 0 stands for the opening Bismillah. */
export const OPENING = 0;

export function queueFor(surah: number, reciterId: string): Queue | null {
  const info = surahByNumber(surah);
  if (!info) return null;
  const reciter = reciterById(reciterId);
  const opening = surah !== 1 && surah !== 9;
  const urls = Array.from({ length: info.ayahs }, (_, i) => verseUrl(reciter, surah, i + 1));
  if (opening) urls.unshift(verseUrl(reciter, 1, 1));
  return { surah, reciterId: reciter.id, opening, urls };
}

/** Where a verse sits in the queue. Asking for the opening of a surah without one starts at verse 1. */
export function indexOfAyah(queue: Queue, ayah: number): number {
  const last = queue.urls.length - 1;
  if (ayah <= OPENING) return 0;
  return Math.min(last, queue.opening ? ayah : ayah - 1);
}

/** The verse at a place in the queue; `OPENING` for the Bismillah. */
export function ayahAtIndex(queue: Queue, index: number): number {
  const clamped = Math.max(0, Math.min(queue.urls.length - 1, index));
  return queue.opening ? clamped : clamped + 1;
}

/** The verse one step forward or back, or null past either end of the surah. */
export function stepAyah(queue: Queue, ayah: number, by: 1 | -1): number | null {
  const index = indexOfAyah(queue, ayah) + by;
  if (index < 0 || index > queue.urls.length - 1) return null;
  return ayahAtIndex(queue, index);
}
