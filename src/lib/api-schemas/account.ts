// Schemas and pure helpers for the phone app's account and saved-verse operations. Imports no server module.
import { z } from "zod/v4";

import { surahMap } from "@/data/surahs";

export const Verse = z.object({ surah: z.number().int().min(1).max(114), ayah: z.number().int().min(1).max(286) });
export type VerseInput = z.infer<typeof Verse>;

export const Account = z.object({
  username: z.string().nullable(),
  level: z.number(),
  xp: z.number(),
  // True when the account was suspended on the website; the phone signs out.
  suspended: z.boolean(),
});

export const SavedVerses = z.object({ saved: z.array(Verse) });
export const SavedVersesChange = z.object({ add: z.array(Verse).max(1000), remove: z.array(Verse).max(1000) });

export const Links = z.object({ signUpUrl: z.string() });

type Bookmark = { surahNumber: number; ayahNumber: number; timestamp: number };

function isRealVerse(surah: unknown, ayah: unknown): boolean {
  if (typeof surah !== "number" || typeof ayah !== "number" || !Number.isInteger(ayah)) return false;
  const info = surahMap.get(surah);
  return info !== undefined && ayah >= 1 && ayah <= info.numberOfAyahs;
}

function asBookmark(entry: unknown): Bookmark | null {
  if (typeof entry !== "object" || entry === null) return null;
  const { surahNumber, ayahNumber, timestamp } = entry as Record<string, unknown>;
  if (!isRealVerse(surahNumber, ayahNumber)) return null;
  return {
    surahNumber: surahNumber as number,
    ayahNumber: ayahNumber as number,
    timestamp: typeof timestamp === "number" ? timestamp : 0,
  };
}

function readPins(pins: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (typeof pins !== "object" || pins === null || Array.isArray(pins)) return out;
  for (const [surah, ayahs] of Object.entries(pins as Record<string, unknown>)) {
    if (Array.isArray(ayahs)) out[surah] = ayahs.filter((a): a is number => typeof a === "number");
  }
  return out;
}

/**
 * The website keeps a saved verse in two places on the profile: the bookmark list its menu shows and the per-surah
 * pins its reading page shows, and its reading page rebuilds a surah's bookmarks from that surah's pins. A verse
 * saved or removed on the phone is therefore written to both, so neither website view drops it.
 */
export function applySavedChanges(
  current: { bookmarks: unknown; pins: unknown },
  change: { add: VerseInput[]; remove: VerseInput[] },
  now: number,
): { bookmarks: unknown[]; pins: Record<string, number[]>; saved: VerseInput[]; changed: boolean } {
  let bookmarks: unknown[] = Array.isArray(current.bookmarks) ? [...current.bookmarks] : [];
  const pins = readPins(current.pins);
  let changed = false;
  const matches = (entry: unknown, v: VerseInput) => {
    const b = asBookmark(entry);
    return b !== null && b.surahNumber === v.surah && b.ayahNumber === v.ayah;
  };

  for (const verse of change.add) {
    if (!isRealVerse(verse.surah, verse.ayah)) continue;
    if (!bookmarks.some((entry) => matches(entry, verse))) {
      bookmarks.unshift({ surahNumber: verse.surah, ayahNumber: verse.ayah, timestamp: now });
      changed = true;
    }
    const key = String(verse.surah);
    if (!pins[key]?.includes(verse.ayah)) {
      pins[key] = [...(pins[key] ?? []), verse.ayah];
      changed = true;
    }
  }

  for (const verse of change.remove) {
    const kept = bookmarks.filter((entry) => !matches(entry, verse));
    if (kept.length !== bookmarks.length) {
      bookmarks = kept;
      changed = true;
    }
    const key = String(verse.surah);
    const ayahs = pins[key];
    if (ayahs?.includes(verse.ayah)) {
      const rest = ayahs.filter((a) => a !== verse.ayah);
      if (rest.length > 0) pins[key] = rest;
      else delete pins[key];
      changed = true;
    }
  }

  // What the phone shows: every bookmark, newest first, then any pin the bookmark list does not have.
  const saved: VerseInput[] = [];
  const seen = new Set<string>();
  const push = (surah: number, ayah: number) => {
    const id = `${surah}:${ayah}`;
    if (seen.has(id) || !isRealVerse(surah, ayah)) return;
    seen.add(id);
    saved.push({ surah, ayah });
  };
  for (const entry of bookmarks) {
    const b = asBookmark(entry);
    if (b) push(b.surahNumber, b.ayahNumber);
  }
  for (const [surah, ayahs] of Object.entries(pins)) for (const ayah of ayahs) push(Number(surah), ayah);

  return { bookmarks, pins, saved, changed };
}
