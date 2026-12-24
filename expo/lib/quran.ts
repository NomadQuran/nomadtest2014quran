import AsyncStorage from "@react-native-async-storage/async-storage";

import { surahByNumber } from "./surahs";

/** The family name the KFGQPC Hafs lettering is registered under. */
export const QURAN_FONT = "KFGQPCHafs";

// KFGQPC Hafs v18 text, one list of verses per surah; its encoding is made for the KFGQPC font.
const hafs = require("../assets/quran/hafs.json") as string[][];

/** A surah's verses in order, each ending with its verse-number mark. */
export function arabicVerses(surah: number): string[] {
  return hafs[surah - 1] ?? [];
}

/** The verse without its trailing verse-number mark. */
export function withoutVerseMark(text: string): string {
  return text.replace(/[\s\u00a0]*[\u0660-\u0669]+$/, "");
}

export const BISMILLAH = withoutVerseMark(hafs[0]?.[0] ?? "");

export const TRANSLATION = { id: "eng-mustafakhattaba", name: "The Clear Quran", author: "Dr. Mustafa Khattab" } as const;

const SOURCES = [
  "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions",
  "https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions",
];

const memory = new Map<number, string[]>();

/** Places each translated verse by its own verse number, so a gap in the source never shifts the rest. */
export function alignTranslation(rows: unknown, count: number): string[] | null {
  if (!Array.isArray(rows)) return null;
  const out = Array.from({ length: count }, () => "");
  let found = 0;
  for (const row of rows as { verse?: unknown; text?: unknown }[]) {
    const verse = Number(row?.verse);
    if (!Number.isInteger(verse) || verse < 1 || verse > count || typeof row.text !== "string") continue;
    out[verse - 1] = row.text.trim();
    found += 1;
  }
  return found > 0 ? out : null;
}

/** A surah's translation, one entry per verse; kept on the phone after the first load. */
export async function loadTranslation(surah: number): Promise<string[]> {
  const cached = memory.get(surah);
  if (cached) return cached;
  const count = surahByNumber(surah)?.ayahs ?? 0;
  const key = `nomad.translation.${TRANSLATION.id}.${surah}`;
  try {
    const stored = await AsyncStorage.getItem(key);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (Array.isArray(parsed) && parsed.length === count && parsed.every((v) => typeof v === "string")) {
      memory.set(surah, parsed as string[]);
      return parsed as string[];
    }
  } catch {
    // An unreadable copy is fetched again below.
  }
  for (const base of SOURCES) {
    try {
      const response = await fetch(`${base}/${TRANSLATION.id}/${surah}.json`);
      if (!response.ok) continue;
      const json = (await response.json()) as { chapter?: unknown };
      const verses = alignTranslation(json.chapter, count);
      if (!verses) continue;
      memory.set(surah, verses);
      void AsyncStorage.setItem(key, JSON.stringify(verses)).catch(() => undefined);
      return verses;
    } catch {
      // Try the next source.
    }
  }
  throw new Error("translation unavailable");
}
