import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import bannerSvg from '@/assets/surah-banner-madinah.svg?raw';
import { loadV4Font, loadV4Lines, type V4Lines } from '@/lib/qcfV4Page';
import { cropFromSvg, loadMushafSvg, measureAyahRects, prefetchMushafSvgs, type SvgAyahRect, type SvgCrop } from '@/lib/mushafSvg';

interface Props {
  page: number;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  onError?: () => void;
  /** Render text lines with the QPC V4 Tajweed colour font (Tarteel's method). */
  tajweed?: boolean;
  /** Hide & Reveal: returns true for words that stay hidden. Ayah markers are never hidden. */
  isWordHidden?: (surah: number, ayah: number, wordIndex: number) => boolean;
  onWordCounts?: (counts: Record<string, number>) => void;
}

/** Tags v4 spans with surah/ayah/word so hiding can target single words. */
function tagV4Span(s: HTMLElement, verseKey: string, counter: Map<string, number>, total: Record<string, number>) {
  const [su, a] = verseKey.split(':');
  const n = (counter.get(verseKey) ?? 0) + 1;
  counter.set(verseKey, n);
  s.dataset.surah = su; s.dataset.aya = a;
  // Last glyph of each verse in the V4 data is the ayah-number marker.
  if (n > (total[`${Number(su)}:${Number(a)}`] ?? Infinity)) s.dataset.mark = '1';
  else s.dataset.word = String(n);
}

function applyHidden(root: HTMLElement, isHidden?: Props['isWordHidden']) {
  root.querySelectorAll<SVGGElement>('g[data-type="text"][data-aya]').forEach((g) => {
    const w = Number(g.getAttribute('data-word-index-in-ayah'));
    const h = !!isHidden?.(Number(g.dataset.surah), Number(g.dataset.aya), w);
    g.classList.toggle('mushaf-word-hidden', h);
    // Diacritic/dot groups that belong to the same word follow it.
  });
  root.querySelectorAll<HTMLElement>('.mushaf-v4-line span[data-word]').forEach((sp) => {
    const h = !!isHidden?.(Number(sp.dataset.surah), Number(sp.dataset.aya), Number(sp.dataset.word));
    sp.classList.toggle('mushaf-word-hidden', h);
  });
  // Ayah markings always stay; only the number inside hides while the ayah is hidden.
  root.querySelectorAll<SVGGElement>('g[data-type="aya-mark"][data-aya]').forEach((g) => {
    const h = !!isHidden?.(Number(g.dataset.surah), Number(g.dataset.aya), 9999);
    g.querySelectorAll<SVGGElement>('g[id^="md-number-"]').forEach((n) => n.classList.toggle('mushaf-word-hidden', h));
  });
}

function countWords(root: SVGSVGElement) {
  const c: Record<string, number> = {};
  root.querySelectorAll<SVGGElement>('g[data-type="text"][data-aya]').forEach((g) => {
    const k = `${Number(g.dataset.surah)}:${Number(g.dataset.aya)}`;
    const w = Number(g.getAttribute('data-word-index-in-ayah')) || 0;
    c[k] = Math.max(c[k] ?? 0, w);
  });
  return c;
}

const NS = 'http://www.w3.org/2000/svg';
const XHTML = 'http://www.w3.org/1999/xhtml';

/** Official Madinah Mushaf surah cartouche (King Fahd Complex print, via quran-ws/quran-assets). */
const bannerDoc = typeof DOMParser !== 'undefined'
  ? new DOMParser().parseFromString(bannerSvg, 'image/svg+xml').documentElement
  : null;

function innerRect(svg: SVGSVGElement) {
  const r = svg.querySelector('#md-page-inner')?.getAttribute('data-rect')?.split(',').map(Number);
  if (r && r.length === 4 && r.every(Number.isFinite)) return { x: r[0], w: r[2] - r[0] };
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
    const h = w * (bh / bw);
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

/** Replaces each text line's ink with the QPC V4 Tajweed colour-font line. */
function applyTajweedFont(svg: SVGSVGElement, lines: V4Lines, family: string, total: Record<string, number>) {
  const counter = new Map<string, number>();
  const groups = Array.from(svg.querySelectorAll<SVGGElement>('g[id^="md-line-"][data-type="text"]'))
    .sort((a, b) => Number(a.getAttribute('data-line-number')) - Number(b.getAttribute('data-line-number')));
  const apiKeys = Object.keys(lines).map(Number).sort((a, b) => a - b);
  // Pages 1-2 number lines differently in the API than in the 15-line template,
  // so pair lines by order whenever the counts agree.
  const byOrder = apiKeys.length === groups.length;
  groups.forEach((g, i) => {
    const ln = Number(g.getAttribute('data-line-number'));
    const words = byOrder ? lines[apiKeys[i]] : lines[ln];
    if (!words?.length) return;
    let b: DOMRect;
    try { b = g.getBBox(); } catch { return; }
    if (!b.width) return;
    const fo = document.createElementNS(NS, 'foreignObject');
    const boxH = b.height * 2;
    fo.setAttribute('x', String(b.x));
    fo.setAttribute('y', String(b.y + b.height / 2 - boxH / 2));
    fo.setAttribute('width', String(b.width));
    fo.setAttribute('height', String(boxH));
    fo.setAttribute('class', 'mushaf-v4-line');
    const div = document.createElementNS(XHTML, 'div') as HTMLDivElement;
    div.setAttribute('dir', 'rtl');
    div.dataset.fam = family;
    div.style.cssText = `font-family:'${family}';font-size:10px;line-height:${boxH}px;height:${boxH}px;white-space:nowrap;display:flex;justify-content:space-between;align-items:center;width:max-content;`;
    for (const w of words) {
      const s = document.createElementNS(XHTML, 'span');
      s.textContent = w.code;
      tagV4Span(s, w.verseKey, counter, total);
      div.appendChild(s);
    }
    fo.appendChild(div);
    g.parentNode?.insertBefore(fo, g.nextSibling);
    const natural = div.scrollWidth || 1;
    const fs = Math.min(10 * (b.width / natural), b.height * 1.6);
    div.style.fontSize = `${fs}px`;
    div.style.width = `${b.width}px`;
    // Hide the line's ink but keep the vector ayah markings, so their numbers can hide on their own.
    Array.from(g.children).forEach((c) => {
      if ((c as SVGElement).getAttribute('data-type') !== 'aya-mark') (c as SVGElement).style.opacity = '0';
    });
  });
}

/** Renders one vector Mushaf page, cropped to its text block, in theme ink. */
const SvgMushafPage: React.FC<Props> = ({ page, onLoaded, onError, tajweed = false, isWordHidden, onWordCounts }) => {
  const host = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [v4, setV4] = useState<{ lines: V4Lines; family: string } | null>(null);
  const cb = useRef(onLoaded); cb.current = onLoaded;

  useEffect(() => {
    let off = false;
    setSvg(null);
    loadMushafSvg(page).then((t) => { if (!off) setSvg(t); }).catch(() => onError?.());
    prefetchMushafSvgs(page);
    return () => { off = true; };
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setV4(null);
    // The V4 colour-font lines come from a different print layout than these
    // 1441 vector pages, so overlaying them duplicated ayah marks and resized lines.
    // Pages always render as native vectors, like Tarteel's vector Mushaf.
    if (!tajweed || true) return;
    let off = false;
    Promise.all([loadV4Lines(page), loadV4Font(page)])
      .then(([lines, family]) => { if (!off) setV4({ lines, family }); })
      .catch((e) => console.warn('QPC V4 Tajweed unavailable, showing plain page', e));
    return () => { off = true; };
  }, [page, tajweed]);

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
    if (v4) applyTajweedFont(el, v4.lines, v4.family, counts);
    applyHidden(host.current, isWordHidden);
  }, [svg, v4]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (host.current) applyHidden(host.current, isWordHidden); }, [isWordHidden, svg, v4]);

  return (
    <div
      ref={host}
      aria-hidden
      className="mushaf-svg absolute inset-0 select-none pointer-events-none"
    />
  );
};

export default SvgMushafPage;
