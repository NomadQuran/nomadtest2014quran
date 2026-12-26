import AsyncStorage from "@react-native-async-storage/async-storage";

import { R2_PUBLIC_BASE } from "./mushaf-data";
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

export type TranslationOption = {
  id: string;
  name: string;
  author: string;
  language: string;
};

export const TRANSLATIONS: readonly TranslationOption[] = [
  { id: "eng-mustafakhattaba", name: "The Clear Quran", author: "Dr. Mustafa Khattab", language: "English" },
  { id: "eng-abdelhaleem", name: "Oxford World's Classics", author: "M.A.S. Abdel Haleem", language: "English" },
  { id: "eng-ummmuhammad", name: "Saheeh International", author: "Saheeh International", language: "English" },
  { id: "eng-yusufali", name: "Abdullah Yusuf Ali", author: "Yusuf Ali", language: "English" },
  { id: "eng-pickthall", name: "Marmaduke Pickthall", author: "M. Pickthall", language: "English" },
  { id: "som-mahmudmuhammada", name: "Somali", author: "Mahmud Muhammad Abduh", language: "Somali" },
  { id: "fra-muhammadhameedu", name: "French", author: "Muhammad Hamidullah", language: "French" },
  { id: "spa-muhammadisagarc", name: "Spanish", author: "Muhammad Isa Garcia", language: "Spanish" },
  { id: "ind-indonesianminis", name: "Indonesian", author: "Ministry of Religious Affairs", language: "Indonesian" },
  { id: "tur-diyanetisleri", name: "Turkish", author: "Diyanet Isleri", language: "Turkish" },
];

export const TRANSLATION = TRANSLATIONS[0]!;

export function translationById(id: string | null | undefined): TranslationOption {
  return TRANSLATIONS.find((t) => t.id === id) ?? TRANSLATIONS[0]!;
}

export type WordGloss = {
  arabic: string;
  translation: string;
  transliteration: string;
};

const TRANSLATION_SOURCES = [
  `${R2_PUBLIC_BASE}/quran/editions`,
  "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions",
  "https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions",
];

const TRANSLITERATION_EDITION = "eng-latin-transliteration";
const QURAN_COM_API = "https://api.quran.com/api/v4";

const translationMemory = new Map<string, string[]>();
const wbwMemory = new Map<number, WordGloss[][]>();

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

/** A surah's translation for any supported edition, one entry per verse; cached on the phone after first load. */
export async function loadTranslation(surah: number, editionId: string = TRANSLATION.id): Promise<string[]> {
  const safeId = translationById(editionId).id;
  const cacheKey = `${safeId}:${surah}`;
  const cached = translationMemory.get(cacheKey);
  if (cached) return cached;
  const count = surahByNumber(surah)?.ayahs ?? 0;
  const storageKey = `nomad.translation.${safeId}.${surah}`;
  try {
    const stored = await AsyncStorage.getItem(storageKey);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (Array.isArray(parsed) && parsed.length === count && parsed.every((v) => typeof v === "string")) {
      translationMemory.set(cacheKey, parsed as string[]);
      return parsed as string[];
    }
  } catch {
    // Re-fetch corrupt copy.
  }

  for (const base of TRANSLATION_SOURCES) {
    try {
      const response = await fetch(`${base}/${safeId}/${surah}.json`);
      if (!response.ok) continue;
      const json = (await response.json()) as { chapter?: unknown };
      const verses = alignTranslation(json.chapter, count);
      if (!verses) continue;
      translationMemory.set(cacheKey, verses);
      void AsyncStorage.setItem(storageKey, JSON.stringify(verses)).catch(() => undefined);
      return verses;
    } catch {
      // Try next source.
    }
  }
  throw new Error("translation unavailable");
}

/** Latin transliteration per verse, preferring R2/CDN with Quran.com fallback. */
export async function loadTransliteration(surah: number): Promise<string[]> {
  const cacheKey = `translit:${surah}`;
  const cached = translationMemory.get(cacheKey);
  if (cached) return cached;
  const count = surahByNumber(surah)?.ayahs ?? 0;
  const storageKey = `nomad.translit.${surah}`;
  try {
    const stored = await AsyncStorage.getItem(storageKey);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (Array.isArray(parsed) && parsed.length === count && parsed.every((v) => typeof v === "string")) {
      translationMemory.set(cacheKey, parsed as string[]);
      return parsed as string[];
    }
  } catch {
    // Re-fetch corrupt copy.
  }

  // Try fawazahmed0 edition first.
  for (const base of TRANSLATION_SOURCES) {
    try {
      const response = await fetch(`${base}/${TRANSLITERATION_EDITION}/${surah}.json`);
      if (!response.ok) continue;
      const json = (await response.json()) as { chapter?: unknown };
      const verses = alignTranslation(json.chapter, count);
      if (!verses) continue;
      translationMemory.set(cacheKey, verses);
      void AsyncStorage.setItem(storageKey, JSON.stringify(verses)).catch(() => undefined);
      return verses;
    } catch {
      // Try next source.
    }
  }

  // Build verse transliteration from Quran.com word-by-word data as reliable fallback.
  const wbw = await loadWordByWord(surah);
  const built = wbw.map((words) =>
    words
      .map((w) => w.transliteration)
      .filter(Boolean)
      .join(" "),
  );
  if (built.some(Boolean)) {
    translationMemory.set(cacheKey, built);
    void AsyncStorage.setItem(storageKey, JSON.stringify(built)).catch(() => undefined);
    return built;
  }
  throw new Error("transliteration unavailable");
}

function normalizeWbwVerse(words: unknown): WordGloss[] {
  if (!Array.isArray(words)) return [];
  const out: WordGloss[] = [];
  for (const item of words) {
    if (typeof item !== "object" || item === null) continue;
    const w = item as Record<string, unknown>;
    if (w.char_type_name === "end") continue;
    const arabic = String(w.text_uthmani ?? w.arabic ?? w.text ?? "").trim();
    const translationObj = w.translation as Record<string, unknown> | undefined;
    const translitObj = w.transliteration as Record<string, unknown> | undefined;
    const translation = String(translationObj?.text ?? w.en ?? w.meaning ?? "").trim();
    const transliteration = String(translitObj?.text ?? w.tr ?? "").trim();
    if (!arabic && !translation && !transliteration) continue;
    out.push({ arabic, translation, transliteration });
  }
  return out;
}

/** Word-by-word Arabic/transliteration/meaning glosses for a surah; cached in AsyncStorage. */
export async function loadWordByWord(surah: number): Promise<WordGloss[][]> {
  const cached = wbwMemory.get(surah);
  if (cached) return cached;
  const count = surahByNumber(surah)?.ayahs ?? 0;
  const storageKey = `nomad.wbw.v1.${surah}`;
  try {
    const stored = await AsyncStorage.getItem(storageKey);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (Array.isArray(parsed) && parsed.length === count) {
      wbwMemory.set(surah, parsed as WordGloss[][]);
      return parsed as WordGloss[][];
    }
  } catch {
    // Re-fetch corrupt copy.
  }

  // Try R2 mirror first.
  try {
    const r2Res = await fetch(`${R2_PUBLIC_BASE}/quran/wbw/${surah}.json`);
    if (r2Res.ok) {
      const json = (await r2Res.json()) as unknown;
      if (Array.isArray(json) && json.length === count) {
        const mapped = json.map((verseWords) => normalizeWbwVerse(verseWords));
        if (mapped.some((v) => v.length > 0)) {
          wbwMemory.set(surah, mapped);
          void AsyncStorage.setItem(storageKey, JSON.stringify(mapped)).catch(() => undefined);
          return mapped;
        }
      }
    }
  } catch {
    // Fall back to Quran.com API v4.
  }

  // Paginate Quran.com verses/by_chapter endpoint (max 50 verses per page).
  const out: WordGloss[][] = Array.from({ length: count }, () => []);
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages && page <= 8) {
    const url = `${QURAN_COM_API}/verses/by_chapter/${surah}?language=en&words=true&word_fields=text_uthmani&per_page=50&page=${page}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("word-by-word unavailable");
    const data = (await response.json()) as {
      verses?: { verse_number?: number; words?: unknown }[];
      pagination?: { total_pages?: number };
    };
    const verses = Array.isArray(data.verses) ? data.verses : [];
    for (const v of verses) {
      const n = Number(v.verse_number);
      if (Number.isInteger(n) && n >= 1 && n <= count) {
        out[n - 1] = normalizeWbwVerse(v.words);
      }
    }
    totalPages = Number(data.pagination?.total_pages ?? 1);
    page += 1;
  }

  if (out.some((v) => v.length > 0)) {
    wbwMemory.set(surah, out);
    void AsyncStorage.setItem(storageKey, JSON.stringify(out)).catch(() => undefined);
    return out;
  }
  throw new Error("word-by-word unavailable");
}

/** Clears cached translations, transliterations, and word-by-word data from memory and storage. */
export async function clearQuranTextCaches(): Promise<void> {
  translationMemory.clear();
  wbwMemory.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const toRemove = keys.filter(
      (k) =>
        k.startsWith("nomad.translation.") ||
        k.startsWith("nomad.translit.") ||
        k.startsWith("nomad.wbw."),
    );
    if (toRemove.length > 0) await AsyncStorage.multiRemove(toRemove);
  } catch {
    // Ignore storage cleanup errors.
  }
}
