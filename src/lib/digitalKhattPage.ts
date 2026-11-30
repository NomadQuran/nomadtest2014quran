import type { SvgAyahRect } from './mushafSvg';

export interface DigitalKhattPage {
  svg: string;
  meta: {
    page: number; width: number; height: number;
    headers: { line: number; surah: number }[];
    counts: Record<string, number>;
    stats: { line: number; features: number; ratio: number }[];
  };
}

const pointers = import.meta.glob<{ default: { url: string } }>('../assets/digitalkhatt/*.asset.json', { eager: true });
const pending = new Map<number, Promise<Record<string, DigitalKhattPage>>>();
const CACHE = 'mushaf-digitalkhatt-v1';

export async function loadDigitalKhattPage(page: number): Promise<DigitalKhattPage> {
  if (!Number.isInteger(page) || page < 1 || page > 604) throw new Error('Invalid Mushaf page');
  const start = Math.floor((page - 1) / 10) * 10 + 1;
  let promise = pending.get(start);
  if (!promise) {
    promise = (async () => {
      const pointer = pointers[`../assets/digitalkhatt/new-madina-${String(start).padStart(3, '0')}.json.gz.asset.json`]?.default;
      if (!pointer) throw new Error('Shaped page asset is missing');
      let cache: Cache | undefined;
      try { cache = await caches.open(CACHE); } catch { /* Private browsing may disable Cache Storage. */ }
      let response = await cache?.match(pointer.url);
      if (!response) {
        response = await fetch(pointer.url);
        if (!response.ok) throw new Error('Shaped page download failed');
        await cache?.put(pointer.url, response.clone()).catch(() => {});
      }
      const bytes = await response.arrayBuffer();
      const compressed = new Uint8Array(bytes);
      // Some CDNs transparently decode gzip; accept both representations.
      const text = compressed[0] === 0x1f && compressed[1] === 0x8b
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
        : new TextDecoder().decode(bytes);
      return JSON.parse(text) as Record<string, DigitalKhattPage>;
    })();
    pending.set(start, promise);
    promise.catch(() => pending.delete(start));
    if (pending.size > 3) {
      const oldest = pending.keys().next().value;
      if (oldest !== undefined) pending.delete(oldest);
    }
  }
  const data = (await promise)[String(page)];
  if (!data || data.meta.page !== page || !data.svg.includes('data-engine="digitalkhatt"')) throw new Error('Invalid shaped page');
  return data;
}

export function digitalKhattRects(root: SVGSVGElement, width: number, height: number): SvgAyahRect[] {
  const boxes = new Map<string, SvgAyahRect>();
  root.querySelectorAll<SVGGElement>('g[data-surah][data-aya]').forEach(word => {
    const surah = Number(word.dataset.surah), ayah = Number(word.dataset.aya);
    const line = word.parentElement?.getAttribute('data-line');
    const key = `${surah}:${ayah}:${line}`;
    const x = Number(word.dataset.x) / width * 100;
    const y = Number(word.dataset.y) / height * 100;
    const w = Number(word.dataset.width) / width * 100;
    const h = Number(word.dataset.height) / height * 100;
    const box = boxes.get(key);
    if (box) {
      const right = Math.max(box.x + box.width, x + w);
      box.x = Math.min(box.x, x); box.width = right - box.x;
    } else boxes.set(key, { id: `dk-${key}`, surah, ayah, x, y, width: w, height: h });
  });
  return Array.from(boxes.values());
}