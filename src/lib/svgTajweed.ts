/**
 * Tajweed colouring for the 1441 vector Mushaf.
 * Rules come per letter from Quran.com's uthmani_tajweed text and are painted
 * straight onto the page's own letter paths, so layout and ayah signs never change.
 */
export const TAJWEED_FILL: Record<string, string> = {
  ham_wasl: '#AAAAAA', slnt: '#AAAAAA', laam_shamsiyah: '#AAAAAA',
  madda_normal: '#537FFF', madda_permissible: '#4050FF', madda_necessary: '#000EBC', madda_obligatory: '#2144C1',
  qalaqah: '#DD0008', ikhafa_shafawi: '#D500B7', ikhafa: '#9400A8', idgham_shafawi: '#58B800',
  iqlab: '#26BFFD', idgham_ghunnah: '#169777', idgham_wo_ghunnah: '#169200',
  idgham_mutajanisayn: '#A1A1A1', idgham_mutaqaribayn: '#A1A1A1', ghunnah: '#FF7E1E',
};

export interface Cluster { base: string; rule: string | null }
/** verseKey -> words -> letter clusters */
export type ChapterTajweed = Record<string, Cluster[][]>;

const MARK = /\p{M}/u;

/** Parses one verse's tajweed markup into words of letter clusters. */
export function parseTajweedVerse(html: string): Cluster[][] {
  const src = html.replace(/<span class=end>[^<]*<\/span>/g, '');
  const chars: { c: string; rule: string | null }[] = [];
  let rule: string | null = null;
  const re = /<tajweed class=([a-z_]+)>|<\/tajweed>|<[^>]+>|([^<])/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1]) rule = m[1];
    else if (m[0] === '</tajweed>') rule = null;
    else if (m[2] !== undefined) chars.push({ c: m[2], rule });
  }
  const words: Cluster[][] = [];
  let cur: Cluster[] = [];
  for (const { c, rule: r } of chars) {
    if (/\s/.test(c)) { if (cur.length) words.push(cur); cur = []; continue; }
    if (MARK.test(c) && cur.length) {
      const last = cur[cur.length - 1];
      if (!last!.rule && r) last!.rule = r;
      continue;
    }
    cur.push({ base: c, rule: r });
  }
  if (cur.length) words.push(cur);
  return words;
}

const cache = new Map<number, Promise<ChapterTajweed>>();
export function loadChapterTajweed(ch: number): Promise<ChapterTajweed> {
  let p = cache.get(ch);
  if (!p) {
    p = fetch(`https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${ch}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j: { verses: { verse_key: string; text_uthmani_tajweed: string }[] }) => {
        const out: ChapterTajweed = {};
        for (const v of j.verses) out[v.verse_key] = parseTajweedVerse(v.text_uthmani_tajweed);
        return out;
      });
    p.catch(() => cache.delete(ch));
    cache.set(ch, p);
  }
  return p;
}

const norm = (s: string) => s.replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي');

/** Pairs each ligature of a word with a letter cluster; returns one rule per ligature. */
export function matchRules(ligatureTexts: string[], clusters: Cluster[]): (string | null)[] {
  let i = 0;
  return ligatureTexts.map((t) => {
    const want = norm(t);
    for (let k = i; k < Math.min(clusters.length, i + 4); k++) {
      if (norm(clusters[k]!.base) === want) { i = k + 1; return clusters[k]!.rule; }
    }
    const c = clusters[i];
    i += 1;
    return c && norm(c.base) === want ? c.rule : null;
  });
}

/** Paints (or clears) tajweed fills on every word of a rendered SVG page. */
export function paintTajweed(svg: SVGSVGElement, data: Record<number, ChapterTajweed> | null) {
  svg.querySelectorAll<SVGGElement>('g[data-type="text"][data-aya]').forEach((w) => {
    const ligs = Array.from(w.querySelectorAll<SVGGElement>(':scope > g[id^="md-ligature-"]'));
    const paths = (g: SVGGElement) => Array.from(g.querySelectorAll<SVGPathElement>('path'));
    if (!data) { ligs.forEach((g) => paths(g).forEach((p) => p.style.removeProperty('fill'))); return; }
    const su = Number(w.getAttribute('data-surah'));
    const key = `${su}:${Number(w.getAttribute('data-aya'))}`;
    const idx = Number(w.getAttribute('data-word-index-in-ayah')) - 1;
    const clusters = data[su]?.[key]?.[idx];
    if (!clusters) return;
    const texts = ligs.map((g) => g.querySelector('path[data-type="text"]')?.getAttribute('data-text') ?? '');
    const rules = matchRules(texts, clusters);
    ligs.forEach((g, n) => {
      const fill = rules[n] ? TAJWEED_FILL[rules[n]!] : undefined;
      paths(g).forEach((p) => (fill ? p.style.setProperty('fill', fill) : p.style.removeProperty('fill')));
    });
  });
}
