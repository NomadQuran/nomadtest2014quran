import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import frameSvg from '@/assets/mushaf-frame-madinah.svg?raw';
import cartoucheSvg from '@/assets/surah-cartouche-madinah.svg?raw';
import bismillahSvg from '@/assets/bismillah-madinah.svg?raw';
import suraNamesFont from '@/assets/sura_names.woff2.asset.json';
import { surahMap } from '@/data/surahs';
import { juzOfPage, hizbOfPage } from '@/data/pageHizb';
import { headerSlots, loadQcfFont, loadQcfLines, prefetchQcf, type QcfLines } from '@/lib/qcfPage';
import type { SvgAyahRect, SvgCrop } from '@/lib/mushafSvg';

interface Props {
  page: number;
  tajweed?: boolean;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  onError?: () => void;
  isWordHidden?: (surah: number, ayah: number, wordIndex: number) => boolean;
  onWordCounts?: (counts: Record<string, number>) => void;
}

const W = 400, H = 640, LINES = 15;
const AR = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
const JUZ_AR = ['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
const fill = (svg: string) => svg.replace('<svg ', '<svg preserveAspectRatio="none" width="100%" height="100%" ');
const FRAME = fill(frameSvg), CARTOUCHE = fill(cartoucheSvg);
const BISM = bismillahSvg.replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1width="100%" height="100%"');
if (typeof document !== 'undefined' && !document.getElementById('sura-names-font')) {
  const st = document.createElement('style'); st.id = 'sura-names-font';
  st.textContent = `@font-face{font-family:'SuraNames';src:url('${suraNamesFont.url}') format('woff2');font-display:block}`;
  document.head.appendChild(st);
}
// Inner text slot of the official Medina frame (viewBox 69.084×100, slot 9.338,9.338 50.408×81.233).
const SLOT = { l: 9.3382 / 69.084, t: 9.3382 / 100, w: 50.408 / 69.084, h: 81.233 / 100 };

/** Madani 1421 page drawn with the King Fahd per-page fonts: one calligraphic glyph per word. */
const QcfMushafPage: React.FC<Props> = ({ page, tajweed = true, onLoaded, onError, isWordHidden, onWordCounts }) => {
  const outer = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{ lines: QcfLines; fam: string } | null>(null);
  const [fs, setFs] = useState(0);
  const cb = useRef(onLoaded); cb.current = onLoaded;

  useEffect(() => {
    let off = false; setData(null);
    Promise.all([loadQcfLines(page), loadQcfFont(page, tajweed)])
      .then(([lines, fam]) => { if (!off) setData({ lines, fam }); })
      .catch(() => onError?.());
    prefetchQcf(page, tajweed);
    return () => { off = true; };
  }, [page, tajweed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fit: the widest line spans the full text block, like the printed page.
  useLayoutEffect(() => {
    const el = host.current; if (!el || !data) return;
    const fit = () => {
      const box = el.getBoundingClientRect().width; if (!box) return;
      let widest = 0;
      el.querySelectorAll<HTMLElement>('[data-measure]').forEach((m) => { widest = Math.max(widest, m.scrollWidth); });
      if (widest) setFs((f) => (f || 100) * (box / widest) * (page <= 2 ? 0.72 : 0.995));
    };
    setFs(0); requestAnimationFrame(fit);
    const ro = new ResizeObserver(() => { setFs(0); requestAnimationFrame(fit); });
    ro.observe(el); return () => ro.disconnect();
  }, [data, page]);

  useLayoutEffect(() => {
    const el = host.current; if (!el || !data || !fs) return;
    if (!outer.current) return;
    const boxes = new Map<string, { s: number; a: number; x1: number; y1: number; x2: number; y2: number }>();
    const counts: Record<string, number> = {};
    el.querySelectorAll<HTMLElement>('[data-aya]').forEach((w) => {
      const s = Number(w.dataset.surah), a = Number(w.dataset.aya), k = `${s}:${a}:${w.dataset.line}`;
      if (w.dataset.word) counts[`${s}:${a}`] = Math.max(counts[`${s}:${a}`] ?? 0, Number(w.dataset.word));
      const b = w.getBoundingClientRect();
      const ox = outer.current!.getBoundingClientRect(); const x1 = b.left - ox.left, x2 = b.right - ox.left;
      const o = outer.current!.getBoundingClientRect(); const lr = w.parentElement!.getBoundingClientRect(); const y1 = lr.top - o.top, y2 = lr.bottom - o.top;
      const c = boxes.get(k);
      if (!c) boxes.set(k, { s, a, x1, y1, x2, y2 }); else { c.x1 = Math.min(c.x1, x1); c.x2 = Math.max(c.x2, x2); }
    });
    const rects: SvgAyahRect[] = [];
    boxes.forEach((b, k) => { const O = outer.current!.getBoundingClientRect(); rects.push({ id: `qcf-${k}`, surah: b.s, ayah: b.a, x: (b.x1 / O.width) * 100, y: (b.y1 / O.height) * 100, width: ((b.x2 - b.x1) / O.width) * 100, height: ((b.y2 - b.y1) / O.height) * 100 }); });
    cb.current(rects, { x: 0, y: 0, w: W, h: H });
    onWordCounts?.(counts);
  }, [data, fs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <div ref={outer} className="absolute inset-0"><div ref={host} className="absolute inset-0" /></div>;
  const { lines, fam } = data;
  const slots = headerSlots(lines, LINES, page);
  const opening = page <= 2;

  return (
    <div ref={outer} className="mushaf-qcf-sheet absolute inset-0 select-none pointer-events-none" dir="rtl">
      <div className="mushaf-qcf-head absolute inset-x-[5%] top-0 h-[5%] flex items-center justify-between font-dua">
        <span>سُورَةُ {surahMap.get(lines[Object.keys(lines).map(Number).sort((a, b) => a - b)[0]]?.[0]?.s ?? 1)?.name ?? ''}</span>
        <span>الجزء {JUZ_AR[juzOfPage(page)]} · الحزب {AR(hizbOfPage(page))}</span>
      </div>
      <div className="mushaf-qcf-frame absolute inset-x-[1.5%] top-[5%] bottom-[5%]" dangerouslySetInnerHTML={{ __html: FRAME }} />
      <div className="mushaf-qcf-foot absolute inset-x-0 bottom-0 h-[5%] flex items-center justify-center font-dua"><span className="mushaf-qcf-pnum">{AR(page)}</span></div>
    <div ref={host} aria-hidden data-fam={fam} className="mushaf-qcf absolute select-none pointer-events-none" style={{ left: `${1.5 + 97 * SLOT.l}%`, width: `${97 * SLOT.w}%`, top: `${5 + 90 * SLOT.t}%`, height: `${90 * SLOT.h}%`, fontFamily: `'${fam}'`, fontSize: fs || 100, visibility: fs ? 'visible' : 'hidden' }}>
      {Array.from({ length: LINES }, (_, i) => {
        const ln = i + 1, top = `${(i / LINES) * 100}%`, h = `${100 / LINES}%`;
        const slot = slots[ln];
        if (slot) {
          return (
            <div key={ln} className="absolute inset-x-0 flex items-center justify-center" style={{ top, height: h }}>
              {slot.kind === 'surah-name' ? (
                <div className="relative w-full h-[92%] flex items-center justify-center">
                  <div className="mushaf-qcf-banner absolute inset-0" dangerouslySetInnerHTML={{ __html: CARTOUCHE }} />
                  <span className="mushaf-qcf-title relative" style={{ fontFamily: "'SuraNames'", fontSize: (fs || 100) * 1.6, lineHeight: 1 }} aria-label={`سورة ${surahMap.get(slot.s)?.name ?? ''}`}>{String(slot.s).padStart(3, '0')}</span>
                </div>
              ) : (
                <div className="mushaf-qcf-bism h-[92%] w-[66%]" aria-label="بسم الله الرحمن الرحيم" dangerouslySetInnerHTML={{ __html: BISM }} />
              )}
            </div>
          );
        }
        const words = lines[ln]; if (!words) return null;
        const full = !opening && words.length > 3;
        return (
          <div key={ln} dir="rtl" className="absolute inset-x-0 flex items-center whitespace-nowrap leading-none" style={{ top, height: h, justifyContent: full ? 'space-between' : 'center', gap: full ? 0 : '0.08em' }}>
            {!fs && <span data-measure className="absolute opacity-0 whitespace-nowrap" style={{ right: 0 }}>{words.map((w) => w.code).join('')}</span>}
            {words.map((w, j) => {
              const hidden = !w.end && !!isWordHidden?.(w.s, w.a, w.pos);
              return (
                <span key={j} data-surah={w.s} data-aya={w.a} data-line={ln} data-word={w.end ? undefined : w.pos} className={hidden ? 'mushaf-word-hidden' : undefined}>{w.code}</span>
              );
            })}
          </div>
        );
      })}
    </div>
    </div>
  );
};

export default QcfMushafPage;
