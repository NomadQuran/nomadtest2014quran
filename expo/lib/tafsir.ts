import { surahByNumber } from "./surahs";

const API = "https://api.quran.com/api/v4";

export type TafsirEdition = {
  id: number;
  name: string;
  author_name: string;
  language_name: string;
};

export type TafsirCommentary = {
  resource_name: string;
  text: string;
  verses: Record<string, unknown>;
};

export type TafsirBlock = {
  kind: "heading" | "paragraph" | "arabic";
  text: string;
};

let editionsCache: TafsirEdition[] | null = null;

export async function fetchTafsirEditions(signal?: AbortSignal): Promise<TafsirEdition[]> {
  if (editionsCache) return editionsCache;
  const response = await fetch(`${API}/resources/tafsirs`, signal ? { signal } : undefined);
  if (!response.ok) throw new Error("Could not load Tafsir editions");
  const data = (await response.json()) as { tafsirs?: unknown };
  if (!Array.isArray(data.tafsirs) || data.tafsirs.length === 0) {
    throw new Error("No Tafsir editions are available");
  }
  const parsed = data.tafsirs.filter(
    (e): e is TafsirEdition =>
      typeof e === "object" &&
      e !== null &&
      typeof (e as TafsirEdition).id === "number" &&
      typeof (e as TafsirEdition).name === "string",
  );
  // Show English editions first so readers immediately find common commentaries.
  parsed.sort((a, b) => {
    const aEn = a.language_name?.toLowerCase() === "english" ? 0 : 1;
    const bEn = b.language_name?.toLowerCase() === "english" ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
  editionsCache = parsed;
  return parsed;
}

export async function fetchTafsir(
  editionId: number,
  surah: number,
  ayah: number,
  signal?: AbortSignal,
): Promise<TafsirCommentary> {
  const maxAyah = surahByNumber(surah)?.ayahs ?? 0;
  if (!Number.isInteger(editionId) || editionId < 1 || !Number.isInteger(ayah) || ayah < 1 || ayah > maxAyah) {
    throw new Error("Invalid Tafsir verse or edition");
  }
  const response = await fetch(`${API}/tafsirs/${editionId}/by_ayah/${surah}:${ayah}`, signal ? { signal } : undefined);
  if (!response.ok) throw new Error("Could not load this Tafsir. Please try again.");
  const data = (await response.json()) as { tafsir?: TafsirCommentary };
  const commentary = data.tafsir;
  if (!commentary || typeof commentary.text !== "string" || !commentary.text.trim()) {
    throw new Error("No commentary is available for this ayah in this edition.");
  }
  if (!commentary.verses || !Object.prototype.hasOwnProperty.call(commentary.verses, `${surah}:${ayah}`)) {
    throw new Error("This commentary does not cover the selected ayah.");
  }
  return commentary;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function looksArabic(text: string): boolean {
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  return arabic > 4 && arabic / Math.max(1, text.length) > 0.35;
}

/** Converts Quran.com Tafsir HTML into safe plain-text blocks without raw HTML rendering. */
export function parseTafsirBlocks(html: string): TafsirBlock[] {
  const normalized = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n")
    .replace(/<(h[1-6])\b[^>]*>/gi, "\n\n###HEADING###")
    .replace(/<li\b[^>]*>/gi, "\n• ");

  const rawChunks = normalized.split(/\n{2,}/);
  const blocks: TafsirBlock[] = [];
  for (const chunk of rawChunks) {
    const isHeading = chunk.includes("###HEADING###");
    const cleaned = stripTags(chunk.replace(/###HEADING###/g, ""));
    if (!cleaned) continue;
    if (isHeading) blocks.push({ kind: "heading", text: cleaned });
    else if (looksArabic(cleaned)) blocks.push({ kind: "arabic", text: cleaned });
    else blocks.push({ kind: "paragraph", text: cleaned });
  }
  return blocks;
}
