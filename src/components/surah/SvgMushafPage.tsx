import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import bannerSvg from '@/assets/surah-banner-madinah.svg?raw';
import { loadChapterTajweed, paintTajweed, type ChapterTajweed } from '@/lib/svgTajweed';
import { cropFromSvg, loadMushafSvg, measureAyahRects, prefetchMushafSvgs, type SvgAyahRect, type SvgCrop, type SvgEdition } from '@/lib/mushafSvg';

interface Props {
  page: number;
  /** Which vector edition to load. 1421 pages carry built-in Tajweed classes. */
  edition?: SvgEdition | undefined;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  onError?: (() => void) | undefined;
  /** Colour letters by Tajweed rule, painted on the page's own vector letters. */
  tajweed?: boolean | undefined;
  /** Hide & Reveal: returns true for words that stay hidden. Ayah markers are never hidden. */
  isWordHidden?: ((surah: number, ayah: number, wordIndex: number) => boolean) | undefined;
  onWordCounts?: ((counts: Record<string, number>) => void) | undefined;
}

function applyHidden(root: HTMLElement, isHidden?: Props['isWordHidden']) {
  root.querySelectorAll<SVGGElement>('g[data-type="text"][data-aya]').forEach((g) => {
    const w = Number(g.getAttribute('data-word-index-in-ayah'));
    const h = !!isHidden?.(Number(g.dataset["surah"]), Number(g.dataset["aya"]), w);
    g.classList.toggle('mushaf-word-hidden', h);
    // Diacritic/dot groups that belong to the same word follow it.
  });
  // Ayah markings always stay; only the number inside hides while the ayah is hidden.
  root.querySelectorAll<SVGGElement>('g[data-type="aya-mark"][data-aya]').forEach((g) => {
    const h = !!isHidden?.(Number(g.dataset["surah"]), Number(g.dataset["aya"]), 9999);
    g.querySelectorAll<SVGGElement>('g[id^="md-number-"]').forEach((n) => n.classList.toggle('mushaf-word-hidden', h));
  });
}

function countWords(root: SVGSVGElement) {
  const c: Record<string, number> = {};
  root.querySelectorAll<SVGGElement>('g[data-type="text"][data-aya]').forEach((g) => {
    const k = `${Number(g.dataset["surah"])}:${Number(g.dataset["aya"])}`;
    const w = Number(g.getAttribute('data-word-index-in-ayah')) || 0;
    c[k] = Math.max(c[k] ?? 0, w);
  });
  return c;
}


/** Official Madinah Mushaf surah cartouche (King Fahd Complex print, via quran-ws/quran-assets). */
const bannerDoc = typeof DOMParser !== 'undefined'
  ? new DOMParser().parseFromString(bannerSvg, 'image/svg+xml').documentElement
  : null;

function innerRect(svg: SVGSVGElement) {
  const r = svg.querySelector('#md-page-inner')?.getAttribute('data-rect')?.split(',').map(Number);
  if (r && r.length === 4 && r.every(Number.isFinite)) return { x: r[0], w: r[2]! - r[0]! };
  const vb = svg.viewBox.baseVal;
  return { x: vb.x, w: vb.width };
}

/** Places the official cartouche behind every surah-name line, spanning the text block. */
function injectSurahBanners(svg: SVGSVGElement) {
  if (!bannerDoc) return;
  const [, , bw, bh] = (bannerDoc.getAttribute('viewBox') ?? '0 0 854.688 100').split(/\s+/).map(Number);
  const { x, w } = innerRect(svg);
  svg.querySelectorAll<SVGGraphicsElement>('[data-type="surah-name"]').forEach((g) => {
    let b: DOMRect;
    try { b = g.getBBox(); } catch { return; }
    if (!b.width) return;
    const h = w * (bh! / bw!);
    const banner = bannerDoc.cloneNode(true) as SVGSVGElement;
    banner.setAttribute('class', 'mushaf-banner');
    banner.setAttribute('x', String(x));
    banner.setAttribute('y', String(b.y + b.height / 2 - h / 2));
    banner.setAttribute('width', String(w));
    banner.setAttribute('height', String(h));
    banner.setAttribute('preserveAspectRatio', 'none');
    svg.insertBefore(banner, svg.firstChild);
  });
}


/** Pages 1-2 leave a tall empty panel under the title; slide the title + banner down to the text. */
function compactOpening(svg: SVGSVGElement): number {
  const name = svg.querySelector<SVGGraphicsElement>('[data-type="surah-name"]');
  const banner = svg.querySelector<SVGSVGElement>('.mushaf-banner');
  const first = svg.querySelector<SVGGraphicsElement>('g[id^="md-line-"][data-type="bismillah"], g[id^="md-line-"][data-type="text"]');
  if (!name || !banner || !first) return 0;
  let nb: DOMRect, fb: DOMRect;
  try { nb = name.getBBox(); fb = first.getBBox(); } catch { return 0; }
  const bh = Number(banner.getAttribute('height'));
  const by = Number(banner.getAttribute('y'));
  const dy = fb.y - bh * 0.6 - (by + bh);
  if (dy <= 4) return 0;
  banner.setAttribute('y', String(by + dy));
  name.setAttribute('transform', `translate(0 ${dy}) ${name.getAttribute('transform') ?? ''}`.trim());
  void nb;
  return dy;
}

/** Renders one vector Mushaf page, cropped to its text block, in theme ink. */
const SvgMushafPage: React.FC<Props> = ({ page, edition = 'madani_1441', onLoaded, onError, tajweed = false, isWordHidden, onWordCounts }) => {
  const host = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [tj, setTj] = useState<Record<number, ChapterTajweed> | null>(null);
  const cb = useRef(onLoaded); cb.current = onLoaded;

  useEffect(() => {
    let off = false;
    setSvg(null);
    loadMushafSvg(page, edition).then((t) => { if (!off) setSvg(t); }).catch(() => onError?.());
    prefetchMushafSvgs(page, edition);
    return () => { off = true; };
  }, [page, edition]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setTj(null);
    if (!tajweed || !svg || edition === 'madani_1421') return;
    let off = false;
    const chapters = Array.from(new Set(Array.from(svg.matchAll(/data-surah="(\d+)"/g), (m) => Number(m[1])))).filter((n) => n >= 1 && n <= 114);
    Promise.all(chapters.map((c) => loadChapterTajweed(c).then((d) => [c, d] as const)))
      .then((pairs) => { if (!off) setTj(Object.fromEntries(pairs)); })
      .catch((e) => console.warn('Tajweed colours unavailable, showing plain page', e));
    return () => { off = true; };
  }, [svg, tajweed, edition]);

  useLayoutEffect(() => {
    if (!svg || !host.current) return;
    const crop = { ...cropFromSvg(svg) };
    host.current.innerHTML = svg.replace(/^\uFEFF?<\?xml[^>]*>/, '');
    const el = host.current.querySelector('svg');
    if (!el) return;
    el.removeAttribute('x'); el.removeAttribute('y');
    injectSurahBanners(el);
    if (page <= 2) {
      // Trim the freed space above the title so the opening page sits centred.
      const cut = compactOpening(el) * 0.85;
      if (cut > 0) { crop.y += cut; crop.h -= cut; }
    }
    el.setAttribute('viewBox', `${crop.x} ${crop.y} ${crop.w} ${crop.h}`);
    el.setAttribute('preserveAspectRatio', 'none');
    el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block';
    cb.current(measureAyahRects(el, crop), crop);
    const counts = countWords(el);
    onWordCounts?.(counts);
    applyHidden(host.current, isWordHidden);
  }, [svg]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = host.current?.querySelector('svg');
    if (!el) return;
    // 1421 pages are built with per-letter .tj classes; colour them with CSS only.
    if (edition === 'madani_1421') { el.classList.toggle('mushaf-tj-on', tajweed); return; }
    paintTajweed(el, tajweed ? tj : null);
  }, [tj, tajweed, svg, edition]);

  useEffect(() => { if (host.current) applyHidden(host.current, isWordHidden); }, [isWordHidden, svg]);

  return (
    <div
      ref={host}
      aria-hidden
      className="mushaf-svg absolute inset-0 select-none pointer-events-none"
    />
  );
};

export default SvgMushafPage;
