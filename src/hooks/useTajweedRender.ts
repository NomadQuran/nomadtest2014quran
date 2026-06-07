import { useCallback } from 'react';
import { useQuran } from '@/context/QuranContext';
import { applyTajweedMode, type ApplyOpts } from '@/lib/tajweedRender';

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
  const render = useCallback(
    (html: string, surahNumber?: number, opts?: ApplyOpts) =>
      applyTajweedMode(html, surahNumber, tajweedColorMode, opts),
    [tajweedColorMode],
  );
  return { mode: tajweedColorMode, render };
}
