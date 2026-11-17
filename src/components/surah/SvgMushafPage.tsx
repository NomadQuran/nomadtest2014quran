import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cropFromSvg, loadMushafSvg, measureAyahRects, prefetchMushafSvgs, type SvgAyahRect, type SvgCrop } from '@/lib/mushafSvg';

interface Props {
  page: number;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  onError?: () => void;
}

const NS = 'http://www.w3.org/2000/svg';
/** Draws a Madani-style double-framed cartouche behind every surah-name line. */
function injectSurahBanners(svg: SVGSVGElement) {
  svg.querySelectorAll<SVGGraphicsElement>('[data-type="surah-name"]').forEach((g) => {
    let b: DOMRect;
    try { b = g.getBBox(); } catch { return; }
    if (!b.width) return;
    const vb = svg.viewBox.baseVal;
    const padY = b.height * 0.45;
    const x = vb.x + vb.width * 0.01, w = vb.width * 0.98;
    const y = b.y - padY, h = b.height + padY * 2;
    const frame = document.createElementNS(NS, 'g');
    frame.setAttribute('class', 'mushaf-banner');
    const r = h * 0.18, ins = h * 0.1, d = h * 0.32;
    frame.innerHTML =
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="mb-fill"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="mb-line" stroke-width="${h * 0.045}"/>` +
      `<rect x="${x + ins}" y="${y + ins}" width="${w - ins * 2}" height="${h - ins * 2}" rx="${r * 0.6}" class="mb-line" stroke-width="${h * 0.02}"/>` +
      [x + ins * 2.2 + d / 2, x + w - ins * 2.2 - d / 2].map((cx) =>
        `<path d="M${cx} ${y + h / 2 - d / 2} L${cx + d / 2} ${y + h / 2} L${cx} ${y + h / 2 + d / 2} L${cx - d / 2} ${y + h / 2} Z" class="mb-orn"/>`).join('');
    g.parentNode?.insertBefore(frame, g);
  });
}

/** Renders one vector Mushaf page, cropped to its text block, in theme ink. */
const SvgMushafPage: React.FC<Props> = ({ page, onLoaded, onError }) => {
  const host = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const cb = useRef(onLoaded); cb.current = onLoaded;

  useEffect(() => {
    let off = false;
    setSvg(null);
    loadMushafSvg(page).then((t) => { if (!off) setSvg(t); }).catch(() => onError?.());
    prefetchMushafSvgs(page);
    return () => { off = true; };
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!svg || !host.current) return;
    const crop = cropFromSvg(svg);
    host.current.innerHTML = svg.replace(/^\uFEFF?<\?xml[^>]*>/, '');
    const el = host.current.querySelector('svg');
    if (!el) return;
    el.setAttribute('viewBox', `${crop.x} ${crop.y} ${crop.w} ${crop.h}`);
    el.setAttribute('preserveAspectRatio', 'none');
    el.removeAttribute('x'); el.removeAttribute('y');
    el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block';
    injectSurahBanners(el);
    cb.current(measureAyahRects(el, crop), crop);
  }, [svg]);

  return (
    <div
      ref={host}
      aria-hidden
      className="mushaf-svg absolute inset-0 select-none pointer-events-none"
    />
  );
};

export default SvgMushafPage;
