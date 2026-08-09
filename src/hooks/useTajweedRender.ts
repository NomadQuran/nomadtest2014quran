import { useCallback, useEffect, useState } from 'react';
import { useQuran } from '@/context/QuranContext';
import { applyTajweedMode, type ApplyOpts } from '@/lib/tajweedRender';
import { subscribeTajweedFonts } from '@/lib/tajweedOverlay';

/**
 * Re-renders whenever a tajweed page font finishes loading. Dark (COLRv2)
 * fonts load lazily, and until they're ready the render pipeline falls back to
 * the light palette — without this subscription a cold start in dark mode
 * stays visually light until an unrelated re-render happens.
 */
export function useTajweedFontVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => subscribeTajweedFonts(() => setVersion((v) => v + 1)), []);
  return version;
}

/**
 * Reactive hook used everywhere a Quranic ayah's tajweed HTML is rendered.
 * Returns the current global mode and a `render(html, surahNumber, opts?)`
 * function that produces the final HTML string to feed into
 * `dangerouslySetInnerHTML`. Whenever the user flips the centralized
 * Tajweed dark/light toggle in QuranContext, every component using this hook
 * re-renders with the new palette automatically.
 */
export function useTajweedRender() {
  const { tajweedColorMode } = useQuran();
  const fontVersion = useTajweedFontVersion();
  const render = useCallback(
    (html: string, surahNumber?: number, opts?: ApplyOpts) =>
      applyTajweedMode(html, surahNumber, tajweedColorMode, opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tajweedColorMode, fontVersion],
  );
  return { mode: tajweedColorMode, render };
}
