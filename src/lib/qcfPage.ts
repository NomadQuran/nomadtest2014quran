/**
 * King Fahd per-page fonts (QCF V2 plain / V4 Tajweed COLRv1), the same fonts Tarteel and
 * Quran.com draw the Madani 1421 Mushaf with. Each word is one pre-drawn calligraphic glyph,
 * so kashida stretching, ligatures and the ayah rosettes come straight from the printed page.
 */
const FONT_URLS = (p: number, tj: boolean) => tj
  ? [`https://static-cdn.tarteel.ai/qul/fonts/quran_fonts/v4-tajweed/woff2/p${p}.woff2?v=3.2`,
     `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`]
  : [`https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${p}.woff2`];
const API = 'https://api.quran.com/api/v4/verses/by_page';
const LS = 'qcf-page-v1-';

export interface QcfWord { code: string; s: number; a: number; pos: number; end: boolean }
export type QcfLines = Record<number, QcfWord[]>;

const fonts = new Map<string, Promise<string>>();
const pages = new Map<number, Promise<QcfLines>>();

export const qcfFamily = (p: number, tj: boolean) => `qcf-p${p}-${tj ? 'v4' : 'v2'}`;

/** Quran.com's published V4 palettes, unchanged from the font's CPAL table.
 * Source: quran/quran.com-frontend-next, src/components/Verse/TajweedFontPalettes.tsx.
 * All three include grey hamzat al-wasl; none is a verified Tarteel-native palette.
 */
function registerPalettes(fam: string) {
  let el = document.getElementById('qcf-palettes');
  if (!el) { el = document.createElement('style'); el.id = 'qcf-palettes'; document.head.appendChild(el); }
  if (el.textContent?.includes(`'${fam}'`)) return;
  el.textContent += `
@font-palette-values --${fam}-light { font-family: '${fam}'; base-palette: 0; }
@font-palette-values --${fam}-sepia { font-family: '${fam}'; base-palette: 2; }
@font-palette-values --${fam}-dark { font-family: '${fam}'; base-palette: 1; }
.mushaf-paper-white [data-fam='${fam}'], [data-fam='${fam}'][data-palette='light'] { font-palette: --${fam}-light; }
.mushaf-paper-sepia [data-fam='${fam}'], [data-fam='${fam}'][data-palette='sepia'] { font-palette: --${fam}-sepia; }
.mushaf-paper-dark [data-fam='${fam}'], [data-fam='${fam}'][data-palette='dark'] { font-palette: --${fam}-dark; }
`;
}

export function loadQcfFont(p: number, tj: boolean): Promise<string> {
  const fam = qcfFamily(p, tj);
  let pr = fonts.get(fam);
  if (pr) return pr;
  pr = (async () => {
    let err: unknown;
    for (const url of FONT_URLS(p, tj)) {
      try {
        const face = new FontFace(fam, `url('${url}')`, { display: 'block' });
        await face.load(); document.fonts.add(face);
        if (tj) registerPalettes(fam);
        return fam;
      } catch (e) { err = e; }
    }
    fonts.delete(fam); throw err;
  })();
  fonts.set(fam, pr);
  return pr;
}

export function loadQcfLines(p: number): Promise<QcfLines> {
  let pr = pages.get(p);
  if (pr) return pr;
  pr = (async () => {
    try { const raw = localStorage.getItem(LS + p); if (raw) return JSON.parse(raw) as QcfLines; } catch { /* ignore */ }
    const lines: QcfLines = {};
    for (let pg = 1, total = 1; pg <= total; pg++) {
      const res = await fetch(`${API}/${p}?words=true&word_fields=code_v2,line_number,char_type_name&mushaf=19&per_page=50&page=${pg}`);
      if (!res.ok) throw new Error(`Mushaf page ${p}: ${res.status}`);
      const d = await res.json();
      total = d.pagination?.total_pages ?? 1;
      for (const v of d.verses ?? []) {
        const [s, a] = String(v.verse_key).split(':').map(Number);
        for (const w of v.words ?? []) {
          // The response repeats line_number; the last one (kept by JSON.parse) is the page line.
          if (Number(w.page_number) !== p || !w.code_v2) continue;
          (lines[Number(w.line_number)] ??= []).push({ code: w.code_v2, s: s!, a: a!, pos: w.position, end: w.char_type_name === 'end' });
        }
      }
    }
    try { localStorage.setItem(LS + p, JSON.stringify(lines)); } catch { /* quota */ }
    return lines;
  })();
  pr.catch(() => pages.delete(p));
  pages.set(p, pr);
  return pr;
}

export function prefetchQcf(p: number, tj: boolean) {
  for (const n of [p + 1, p - 1]) if (n >= 1 && n <= 604) { loadQcfLines(n).catch(() => {}); loadQcfFont(n, tj).catch(() => {}); }
}

/** Lines the printed Madani Mushaf centres with natural word spacing instead of justifying.
 * Source: quran/quran.com-frontend-next, src/components/Verse/pageUtils.ts. */
const CENTER_PAGES = [1, 2];
const CENTER_LINES: Record<number, number[]> = {
  255: [2], 528: [9], 534: [6], 545: [6], 586: [1], 593: [2], 594: [5],
  600: [10], 602: [5, 15], 603: [10, 15], 604: [4, 9, 14, 15],
};
export const isCenteredLine = (page: number, line: number) =>
  CENTER_PAGES.includes(page) || (CENTER_LINES[page]?.includes(line) ?? false);

/** Empty line slots before an ayah-1 line hold the surah title and Bismillah. */
export function headerSlots(lines: QcfLines, total = 15, page = 3): Record<number, { kind: 'surah-name' | 'bismillah'; s: number }> {
  const out: Record<number, { kind: 'surah-name' | 'bismillah'; s: number }> = {};
  const starts: [number, number][] = [];
  for (let ln = 1; ln <= total; ln++) { const w = lines[ln]?.[0]; if (w && w.a === 1 && w.pos === 1) starts.push([ln, w.s]); }
  for (const [ln, s] of starts) {
    const free: number[] = [];
    for (let l = ln - 1; l >= 1 && !lines[l] && !out[l]; l--) free.push(l);
    if (s !== 1 && s !== 9 && free.length) { out[free[0]!] = { kind: 'bismillah', s }; if (free[1]) out[free[1]] = { kind: 'surah-name', s }; }
    else if (free.length) out[free[0]!] = { kind: 'surah-name', s };
  }
  // A surah starting on the next page leaves its title on this page's last lines.
  let l = total; const tail: number[] = [];
  while (l >= 1 && !lines[l] && !out[l]) tail.unshift(l--);
  if (page > 2 && tail.length && l >= 1) {
    const last = lines[l]?.[lines[l]!.length - 1]; const s = last ? last.s + 1 : 0;
    if (s >= 2 && s <= 114) { out[tail[0]!] = { kind: 'surah-name', s }; if (tail[1] && s !== 9) out[tail[1]] = { kind: 'bismillah', s }; }
  }
  return out;
}
