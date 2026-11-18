/**
 * QPC V4 Tajweed page renderer data — the same per-page COLRv1 colour fonts
 * Tarteel ships (static-cdn.tarteel.ai/qul/.../v4-tajweed). Tajweed colours are
 * baked into the glyphs by the King Fahd Complex; we only place them per line.
 */
const FONT_URLS = (p: number) => [
  `https://static-cdn.tarteel.ai/qul/fonts/quran_fonts/v4-tajweed/woff2/p${p}.woff2?v=3.2`,
  `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`,
];
const API = 'https://api.quran.com/api/v4/verses/by_page';
const LS = 'qcf4-lines-v1-';

export interface V4Word { code: string; verseKey: string }
export type V4Lines = Record<number, V4Word[]>;

const fontPromises = new Map<number, Promise<string>>();
const linePromises = new Map<number, Promise<V4Lines>>();

export function v4FontFamily(page: number) { return `p${page}-v4-tajweed`; }

/** Dark-background Tajweed palette (base-palette 1 in the COLRv1 font). */
function registerDarkPalette(fam: string) {
  let el = document.getElementById('qcf4-palettes');
  if (!el) { el = document.createElement('style'); el.id = 'qcf4-palettes'; document.head.appendChild(el); }
  if (!el.textContent?.includes(`'${fam}'`)) el.textContent += `\n@font-palette-values --${fam}-dark { font-family: '${fam}'; base-palette: 1; }\n.mushaf-paper-dark [data-fam='${fam}'] { font-palette: --${fam}-dark; }`;
}

export function loadV4Font(page: number): Promise<string> {
  const hit = fontPromises.get(page);
  if (hit) return hit;
  const fam = v4FontFamily(page);
  const p = (async () => {
    let lastErr: unknown;
    for (const url of FONT_URLS(page)) {
      try {
        const face = new FontFace(fam, `url('${url}')`, { display: 'block' });
        await face.load();
        document.fonts.add(face);
        registerDarkPalette(fam);
        return fam;
      } catch (e) { lastErr = e; }
    }
    fontPromises.delete(page);
    throw lastErr;
  })();
  fontPromises.set(page, p);
  return p;
}

export function loadV4Lines(page: number): Promise<V4Lines> {
  const hit = linePromises.get(page);
  if (hit) return hit;
  const p = (async () => {
    try {
      const raw = localStorage.getItem(LS + page);
      if (raw) return JSON.parse(raw) as V4Lines;
    } catch { /* ignore */ }
    const res = await fetch(`${API}/${page}?words=true&word_fields=code_v2,line_number&mushaf=19&per_page=50`);
    if (!res.ok) throw new Error(`QCF V4 page ${page}: ${res.status}`);
    const data = await res.json();
    const lines: V4Lines = {};
    for (const v of data.verses ?? []) {
      for (const w of v.words ?? []) {
        const ln = Number(w.line_number);
        if (!ln || !w.code_v2) continue;
        (lines[ln] ??= []).push({ code: w.code_v2, verseKey: v.verse_key });
      }
    }
    try { localStorage.setItem(LS + page, JSON.stringify(lines)); } catch { /* quota */ }
    return lines;
  })();
  p.catch(() => linePromises.delete(page));
  linePromises.set(page, p);
  return p;
}
