/**
 * Vector Mushaf (King Fahd 1441, ligature-based SVG from the QUL / MushafDatabase
 * project). Pages are pre-positioned paths, so they stay razor sharp on any
 * screen and every word carries data-surah / data-aya for hit-testing.
 */
export const MUSHAF_SVG_CACHE = 'mushaf-svg-v1';
const R2 = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev';
export type SvgEdition = 'madani_1441' | 'madani_1421';
/** R2 folder per vector edition; 1421 pages come from scripts/mushaf-builder. */
const EDITION_PATH: Record<SvgEdition, string> = { madani_1441: 'mushaf/svg/v1', madani_1421: 'mushaf/svg/1421/v1' };
export const mushafSvgUrl = (n: number, ed: SvgEdition = 'madani_1441') => `${R2}/${EDITION_PATH[ed]}/${String(n).padStart(3, '0')}.svg`;

const mem = new Map<string, Promise<string>>();

export function loadMushafSvg(n: number, ed: SvgEdition = 'madani_1441'): Promise<string> {
  const key = `${ed}:${n}`;
  let p = mem.get(key);
  if (!p) {
    p = (async () => {
      const url = mushafSvgUrl(n, ed);
      try {
        if (typeof caches !== 'undefined') {
          const c = await caches.open(MUSHAF_SVG_CACHE);
          const hit = await c.match(url);
          if (hit) return hit.text();
          const res = await fetch(url);
          if (!res.ok) throw new Error(String(res.status));
          c.put(url, res.clone()).catch(() => {});
          return res.text();
        }
      } catch { /* fall through */ }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`SVG page ${n} failed`);
      return res.text();
    })();
    p.catch(() => mem.delete(key));
    mem.set(key, p);
    if (mem.size > 12) mem.delete(mem.keys().next().value as string);
  }
  return p;
}

export function prefetchMushafSvgs(center: number, ed: SvgEdition = 'madani_1441', radius = 2) {
  for (let d = 1; d <= radius; d++) {
    if (center + d <= 604) loadMushafSvg(center + d, ed).catch(() => {});
    if (center - d >= 1) loadMushafSvg(center - d, ed).catch(() => {});
  }
}

export interface SvgCrop { x: number; y: number; w: number; h: number }

/** Crop to the page's text block so the words fill the phone edge to edge. */
export function cropFromSvg(svg: string): SvgCrop {
  const m = svg.match(/md-page-inner"\s+data-rect="([\d.]+),([\d.]+),([\d.]+),([\d.]+)"/);
  if (!m) return { x: 0, y: 0, w: 382.68, h: 547.09 };
  const [x1, y1, x2, y2] = m.slice(1).map(Number);
  const pad = 4;
  return { x: x1! - pad, y: y1! - pad, w: x2! - x1! + pad * 2, h: y2! - y1! + pad * 2 };
}

export interface SvgAyahRect {
  id: string; surah: number; ayah: number;
  x: number; y: number; width: number; height: number;
}

/** Per-line ayah boxes (in % of the cropped page) measured from the live SVG. */
export function measureAyahRects(root: SVGSVGElement, crop: SvgCrop): SvgAyahRect[] {
  const boxes = new Map<string, { s: number; a: number; x1: number; y1: number; x2: number; y2: number }>();
  root.querySelectorAll<SVGGElement>('g[data-surah][data-aya]').forEach((g) => {
    const s = Number(g.dataset["surah"]), a = Number(g.dataset["aya"]), l = g.dataset["lineNumber"] ?? '0';
    let b: DOMRect;
    try { b = g.getBBox(); } catch { return; }
    if (!b.width) return;
    const k = `${s}:${a}:${l}`;
    const cur = boxes.get(k);
    if (!cur) boxes.set(k, { s, a, x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height });
    else {
      cur.x1 = Math.min(cur.x1, b.x); cur.y1 = Math.min(cur.y1, b.y);
      cur.x2 = Math.max(cur.x2, b.x + b.width); cur.y2 = Math.max(cur.y2, b.y + b.height);
    }
  });
  const out: SvgAyahRect[] = [];
  boxes.forEach((b, k) => {
    out.push({
      id: `svg-${k}`, surah: b.s, ayah: b.a,
      x: ((b.x1 - crop.x) / crop.w) * 100,
      y: ((b.y1 - 1 - crop.y) / crop.h) * 100,
      width: ((b.x2 - b.x1) / crop.w) * 100,
      height: ((b.y2 - b.y1 + 2) / crop.h) * 100,
    });
  });
  return out;
}
