import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cropFromSvg, loadMushafSvg, measureAyahRects, prefetchMushafSvgs, type SvgAyahRect, type SvgCrop } from '@/lib/mushafSvg';

interface Props {
  page: number;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  onError?: () => void;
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
