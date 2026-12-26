/**
 * Tajweed Mushaf glyph metadata loader.
 *
 * Source: HiIAmMoot/quran-android-tajweed-page-provider (glyphs.sql).
 * Pre-parsed into a compact JSON blob and hosted on the Lovable CDN.
 *
 * Row layout per word (compact tuple):
 *   [line_number, sura, ayah, position, min_x, max_x, min_y, max_y]
 *
 * All coordinates live in the source image's pixel space (1340×1890).
 * The consumer converts them to percentages of the rendered image.
 */
import glyphsAsset from '@/assets/tajweed_glyphs.json.asset.json';

export const TAJWEED_PAGE_WIDTH = 1340;
export const TAJWEED_PAGE_HEIGHT = 1890;

type GlyphRow = [number, number, number, number, number, number, number, number];
type GlyphMap = Record<string, GlyphRow[]>;

export interface AyahBox {
  id: string;         // `${surah}:${ayah}`
  surah: number;
  ayah: number;
  /** Percentage of image dimensions. */
  x: number; y: number; width: number; height: number;
  /** Per-word rects (also percentages) for potential future word-level highlight. */
  words: { x: number; y: number; width: number; height: number }[];
}

let cache: GlyphMap | null = null;
let inflight: Promise<GlyphMap> | null = null;

async function loadGlyphs(): Promise<GlyphMap> {
  if (cache) return cache;
  if (inflight) return inflight;
  inflight = fetch(glyphsAsset.url)
    .then((r) => {
      if (!r.ok) throw new Error(`tajweed glyphs fetch failed: ${r.status}`);
      return r.json();
    })
    .then((data: GlyphMap) => { cache = data; return data; })
    .finally(() => { inflight = null; });
  return inflight;
}

/**
 * Get ayah bounding boxes for a mushaf page.
 * Each ayah's box is the union of its word rects on that page — if an ayah
 * spans multiple lines, the union naturally becomes a tall rectangle that
 * still covers all the words for that ayah on the page (which is what we
 * want for a tap target and playback highlight).
 */
export async function getAyahBoxesForPage(page: number): Promise<AyahBox[]> {
  const glyphs = await loadGlyphs();
  const rows = glyphs[String(page)];
  if (!rows || rows.length === 0) return [];

  // Group per (surah, ayah) then per line so highlights follow line shape
  // instead of one huge bounding rect that swallows unrelated ayahs.
  const perAyah = new Map<string, { surah: number; ayah: number; lines: Map<number, GlyphRow[]> }>();
  for (const row of rows) {
    const [line, surah, ayah] = row;
    const key = `${surah}:${ayah}`;
    let entry = perAyah.get(key);
    if (!entry) {
      entry = { surah, ayah, lines: new Map() };
      perAyah.set(key, entry);
    }
    const bucket = entry.lines.get(line) ?? [];
    bucket.push(row);
    entry.lines.set(line, bucket);
  }

  const boxes: AyahBox[] = [];
  for (const [id, { surah, ayah, lines }] of perAyah) {
    let unionMinX = Infinity, unionMinY = Infinity, unionMaxX = -Infinity, unionMaxY = -Infinity;
    const words: AyahBox['words'] = [];
    for (const lineRows of lines.values()) {
      let lMinX = Infinity, lMinY = Infinity, lMaxX = -Infinity, lMaxY = -Infinity;
      for (const [, , , , mnx, mxx, mny, mxy] of lineRows) {
        if (mnx < lMinX) lMinX = mnx;
        if (mny < lMinY) lMinY = mny;
        if (mxx > lMaxX) lMaxX = mxx;
        if (mxy > lMaxY) lMaxY = mxy;
        words.push({
          x: (mnx / TAJWEED_PAGE_WIDTH) * 100,
          y: (mny / TAJWEED_PAGE_HEIGHT) * 100,
          width: ((mxx - mnx) / TAJWEED_PAGE_WIDTH) * 100,
          height: ((mxy - mny) / TAJWEED_PAGE_HEIGHT) * 100,
        });
      }
      if (lMinX < unionMinX) unionMinX = lMinX;
      if (lMinY < unionMinY) unionMinY = lMinY;
      if (lMaxX > unionMaxX) unionMaxX = lMaxX;
      if (lMaxY > unionMaxY) unionMaxY = lMaxY;
    }
    boxes.push({
      id,
      surah,
      ayah,
      x: (unionMinX / TAJWEED_PAGE_WIDTH) * 100,
      y: (unionMinY / TAJWEED_PAGE_HEIGHT) * 100,
      width: ((unionMaxX - unionMinX) / TAJWEED_PAGE_WIDTH) * 100,
      height: ((unionMaxY - unionMinY) / TAJWEED_PAGE_HEIGHT) * 100,
      words,
    });
  }
  return boxes;
}

/**
 * Per-line rects for an ayah (useful when a caller wants a highlight that
 * hugs each line separately instead of one union rectangle).
 */
export async function getAyahLineRectsForPage(page: number): Promise<
  { id: string; surah: number; ayah: number; x: number; y: number; width: number; height: number }[]
> {
  const glyphs = await loadGlyphs();
  const rows = glyphs[String(page)];
  if (!rows) return [];
  const perLine = new Map<string, { surah: number; ayah: number; mnx: number; mny: number; mxx: number; mxy: number }>();
  for (const [line, surah, ayah, , mnx, mxx, mny, mxy] of rows) {
    const key = `${surah}:${ayah}:${line}`;
    const cur = perLine.get(key);
    if (!cur) {
      perLine.set(key, { surah, ayah, mnx, mny, mxx, mxy });
    } else {
      if (mnx < cur.mnx) cur.mnx = mnx;
      if (mny < cur.mny) cur.mny = mny;
      if (mxx > cur.mxx) cur.mxx = mxx;
      if (mxy > cur.mxy) cur.mxy = mxy;
    }
  }
  return Array.from(perLine.entries()).map(([key, r]) => ({
    id: key,
    surah: r.surah,
    ayah: r.ayah,
    x: (r.mnx / TAJWEED_PAGE_WIDTH) * 100,
    y: (r.mny / TAJWEED_PAGE_HEIGHT) * 100,
    width: ((r.mxx - r.mnx) / TAJWEED_PAGE_WIDTH) * 100,
    height: ((r.mxy - r.mny) / TAJWEED_PAGE_HEIGHT) * 100,
  }));
}

/** Kick off the JSON fetch early (used by MushafPageView on mount). */
export function prefetchTajweedGlyphs() {
  loadGlyphs().catch(() => {});
}
