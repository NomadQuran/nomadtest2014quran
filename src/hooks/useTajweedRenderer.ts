/**
 * Single shared entry point for Tajweed rendering.
 *
 * Every screen that displays or captures Tajweed should go through this hook
 * (or `createTajweedRenderer` when the mode is already lifted to props), so
 * that the persisted `tajweedColorMode` setting is honoured everywhere
 * without each call site re-implementing the dark/light branching.
 */
import { useMemo } from 'react';
import { useQuran } from '@/context/QuranContext';
import {
  buildTajweedForSurahWithMode,
  ensureCaptureSafeTajweedForSurah,
  ensureColrv2OtSvgTajweedForSurah,
  ensureLightTajweedForSurah,
  swapTajweedToCaptureSafeInDom,
  toLightTajweedHtml,
  toColrv2OtSvgTajweedHtml,
} from '@/lib/tajweedOverlay';

export type TajweedColorMode = 'dark' | 'light';

export interface TajweedRenderer {
  /** Persisted user preference. */
  mode: TajweedColorMode;
  /** Whether Tajweed display is enabled in settings. */
  useTajweed: boolean;
  isDark: boolean;
  /**
   * Ensure the correct font variant for *live* on-screen rendering is
   * registered for a surah. Light is the default font emitted by
   * `buildTajweedForSurah`, so it is a noop; dark needs the COLRv1
   * dark-palette font (with Firefox OT-SVG fallback).
   */
  ensureLive: (
    surahNumber: number,
    options?: { loadFonts?: 'idle' | 'await' },
  ) => Promise<void>;
  /** Rewrite tajweed HTML for live on-screen rendering in the active mode. */
  applyLive: (html: string) => string;
  /** Build a per-ayah tajweed HTML map for a surah in the active mode. */
  buildForSurah: (
    surahNumber: number,
    kfgqpcAyahs: { verse: number; text: string }[],
    options?: { loadFonts?: 'idle' | 'await' | 'none' },
  ) => Promise<Map<number, string>>;
  /**
   * Ensure the capture-safe (baked-color) font variant is loaded for the
   * active mode — required before snapshotting with html-to-image.
   */
  ensureCaptureSafe: (
    surahNumber: number,
    options?: { loadFonts?: 'idle' | 'await' },
  ) => Promise<void>;
  /**
   * Swap any tajweed inline-style font-family inside a DOM subtree to the
   * capture-safe variant for the active mode. Returns a restore fn.
   */
  swapCaptureSafeInDom: (root: HTMLElement) => () => void;
}

export function createTajweedRenderer(
  mode: TajweedColorMode,
  useTajweed: boolean,
): TajweedRenderer {
  const isDark = mode === 'dark';
  return {
    mode,
    useTajweed,
    isDark,
    ensureLive: (surahNumber, options) =>
      isDark ? ensureColrv2OtSvgTajweedForSurah(surahNumber, options) : ensureLightTajweedForSurah(surahNumber, options),
    applyLive: (html) => (isDark ? toColrv2OtSvgTajweedHtml(html) : toLightTajweedHtml(html)),
    buildForSurah: (surahNumber, kfgqpcAyahs, options) =>
      buildTajweedForSurahWithMode(surahNumber, kfgqpcAyahs, mode, options),
    ensureCaptureSafe: (surahNumber, options) =>
      ensureCaptureSafeTajweedForSurah(surahNumber, mode, options),
    swapCaptureSafeInDom: (root) => swapTajweedToCaptureSafeInDom(root, mode),
  };
}

export function useTajweedRenderer(): TajweedRenderer {
  const { useTajweed, tajweedColorMode } = useQuran();
  return useMemo(
    () => createTajweedRenderer(tajweedColorMode, useTajweed),
    [tajweedColorMode, useTajweed],
  );
}
