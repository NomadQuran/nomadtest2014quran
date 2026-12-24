// Persistent per-ayah highlights + notes for the mushaf view.
// Stored as a single JSON object keyed by "surah:ayah".

export const MUSHAF_HIGHLIGHTS_KEY = 'mushaf-highlights';

export interface MushafHighlight {
  note?: string | undefined;
}

export type HighlightMap = Record<string, MushafHighlight>;

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

export function readHighlights(): HighlightMap {
  try {
    const raw = localStorage.getItem(MUSHAF_HIGHLIGHTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    // Backward compat: old format was an array of "s:a" strings.
    if (Array.isArray(parsed)) {
      const map: HighlightMap = {};
      for (const k of parsed) if (typeof k === 'string') map[k] = {};
      return map;
    }
    return (parsed && typeof parsed === 'object') ? parsed as HighlightMap : {};
  } catch {
    return {};
  }
}

function writeHighlights(map: HighlightMap) {
  try {
    localStorage.setItem(MUSHAF_HIGHLIGHTS_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event('mushaf-highlights-changed'));
  } catch {}
}

export function isHighlighted(surah: number, ayah: number): boolean {
  return ayahKey(surah, ayah) in readHighlights();
}

export function getHighlight(surah: number, ayah: number): MushafHighlight | null {
  const map = readHighlights();
  const k = ayahKey(surah, ayah);
  return map[k] ?? null;
}

/** Add or remove a highlight. Returns true if now highlighted. */
export function toggleHighlight(surah: number, ayah: number): boolean {
  const map = readHighlights();
  const k = ayahKey(surah, ayah);
  if (k in map) {
    delete map[k];
    writeHighlights(map);
    return false;
  }
  map[k] = {};
  writeHighlights(map);
  return true;
}

export function setHighlightNote(surah: number, ayah: number, note: string) {
  const map = readHighlights();
  const k = ayahKey(surah, ayah);
  const existing = map[k] ?? {};
  const trimmed = note.trim();
  map[k] = { ...existing, note: trimmed || undefined };
  writeHighlights(map);
}
