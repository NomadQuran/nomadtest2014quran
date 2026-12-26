import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import cartoucheSvg from '@/assets/surah-header-qul.svg?raw';
import suraNamesFont from '@/assets/sura_names.woff2.asset.json';
import { surahMap } from '@/data/surahs';
import { juzOfPage, hizbOfPage } from '@/data/pageHizb';
import { digitalKhattRects, loadDigitalKhattPage, type DigitalKhattPage } from '@/lib/digitalKhattPage';
import type { SvgAyahRect, SvgCrop } from '@/lib/mushafSvg';
import type { MushafReciteWord } from '@/lib/mushafRecite';
import type { DigitalKhattEdition } from '@/lib/mushafCatalog';

interface Props {
  page: number;
  onLoaded: (rects: SvgAyahRect[], crop: SvgCrop) => void;
  isWordHidden?: ((surah: number, ayah: number, word: number) => boolean) | undefined;
  /** Learn session: fades the words outside the ayahs being learned. */
  isWordDimmed?: ((surah: number, ayah: number) => boolean) | undefined;
  onWordCounts?: ((counts: Record<string, number>) => void) | undefined;
  tajweed?: boolean | undefined;
  activeWord?: MushafReciteWord | undefined;
  preview?: boolean | undefined;
  edition?: DigitalKhattEdition | undefined;
}

let headingFont: Promise<void> | undefined;
function loadHeadingFont() {
  if (!headingFont) {
    headingFont = (async () => {
      const font = await new FontFace('DigitalKhattSurahNames', `url("${suraNamesFont.url}")`).load();
      document.fonts.add(font);
    })();
    headingFont.catch(() => { headingFont = undefined; });
  }
  return headingFont;
}

/** Offline HarfBuzz vectors: browser never re-shapes, stretches, or spaces Quranic letters. */
export default function DigitalKhattMushafPage({ page, onLoaded, isWordHidden, isWordDimmed, onWordCounts, tajweed = false, activeWord, preview = false, edition = 'madani_1421' }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onLoaded, onWordCounts });
  callbacks.current = { onLoaded, onWordCounts };
  const [data, setData] = useState<DigitalKhattPage>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(undefined); setFailed(false);
    Promise.all([loadDigitalKhattPage(page, edition), loadHeadingFont()])
      .then(([result]) => { if (!cancelled) setData(result); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [page, edition, attempt]);

  useLayoutEffect(() => {
    const svg = host.current?.querySelector('svg');
    if (!data || !svg) return;
    callbacks.current.onWordCounts?.(data.meta.counts);
    callbacks.current.onLoaded(digitalKhattRects(svg, data.meta.width, data.meta.height), { x: 0, y: 0, w: data.meta.width, h: data.meta.height });
  }, [data]);

  useLayoutEffect(() => {
    host.current?.querySelectorAll<SVGGElement>('g[data-word]').forEach(word => {
      const s = Number(word.dataset["surah"]), a = Number(word.dataset["aya"]), w = Number(word.dataset["word"]);
      const hidden = w > 0 && word.dataset["end"] !== 'true' && !!isWordHidden?.(s, a, w);
      word.classList.toggle('mushaf-word-hidden', hidden);
      word.classList.toggle('mushaf-word-dim', !!isWordDimmed?.(s, a));
      word.classList.toggle('mushaf-word-active', w > 0 && s === activeWord?.surah && a === activeWord?.ayah && w === activeWord?.word);
    });
  }, [data, isWordHidden, isWordDimmed, activeWord]);

  if (failed) return <div className="absolute inset-0 flex items-center justify-center z-20"><Button onClick={e => { e.stopPropagation(); setAttempt(a => a + 1); }}><RotateCcw /> Retry page</Button></div>;
  if (!data) return preview ? <span role="status" className="absolute inset-0 flex items-center justify-center text-xs">Loading preview…</span> : null;
  const firstSurah = Number(Object.keys(data.meta.counts)[0]?.split(':')[0]) || data.meta.headers[0]?.surah;
  return <div className="digitalkhatt-sheet absolute inset-0 select-none pointer-events-none" data-page={page}>
    {!preview && <div className="digitalkhatt-head absolute grid grid-cols-3 items-center">
      <span>{surahMap.get(firstSurah!)?.englishName}</span>
      <span className="text-center">Juz {juzOfPage(page)}</span>
      <span className="text-right">◑ Hizb {hizbOfPage(page)}</span>
    </div>}
    <div ref={host} className={`digitalkhatt-vectors absolute inset-0${tajweed ? ' digitalkhatt-tj-on' : ''}`} aria-label={`Mushaf page ${page}`} dangerouslySetInnerHTML={{ __html: data.svg }} />
    {/* Reserve space for the preceding Ayn descenders without moving any Quran vectors. */}
    {data.meta.headers.map(header => <div key={header.line} className="digitalkhatt-heading absolute flex items-center justify-center" style={{ top: `${(3700 + 340 + (header.line - 1) * 1900) / data.meta.height * 100}%` }}>
      <div className="digitalkhatt-cartouche absolute inset-0" dangerouslySetInnerHTML={{ __html: cartoucheSvg }} />
      <span className="digitalkhatt-surah-name relative" dir="ltr" aria-label={`Surah ${surahMap.get(header.surah)?.englishName ?? header.surah}`}>{`${String(header.surah).padStart(3, '0')}surah`}</span>
    </div>)}
    {!preview && <span className="digitalkhatt-page-number absolute" data-side={page % 2 === 0 ? 'left' : 'right'}>{page}</span>}
  </div>;
}