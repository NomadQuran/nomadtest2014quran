/**
 * QCF V4 Tajweed Engine
 *
 * Uses per-page color fonts (COLRv1/OT-SVG) from verses.quran.foundation
 * with glyph codes from the Quran.com API v4 (mushaf=19).
 * Tajweed colors are baked into the font — no CSS coloring needed.
 */

const CDN_BASE = 'https://verses.quran.foundation';
const API_BASE = 'https://api.quran.com/api/v4';

const loadedFonts = new Set<string>();
const registeredFontFaces = new Set<string>();
const fontLoadPromises = new Map<string, Promise<string>>();
const isFirefox = typeof navigator !== 'undefined' && navigator.userAgent.includes('Firefox');

/**
 * Font variant identifier:
 * - 'colrv1' (default): COLRv1 from /colrv1/ — quran.com light-theme palette
 *   (mustard normal madd, red connected madd, sky-blue qalqala, indigo
 *   tafkhim). Firefox falls back to OT-SVG dark since it can't render COLRv1.
 * - 'colrv2': COLRv1 with CSS font-palette base-palette 1 — quran.com
 *   dark-theme palette (pink normal madd, pink connected madd, cyan qalqala,
 *   blue tafkhim). Firefox falls back to OT-SVG dark because COLRv1 palettes
 *   are not fully supported there.
 * - 'light' (legacy): OT-SVG light variant. No longer used by the UI.
 */
type TajweedVariant = 'colrv1' | 'colrv2' | 'colrv2-otsvg' | 'light';

function getFontUrl(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  if (mode === 'light') {
    return `${CDN_BASE}/fonts/quran/hafs/v4/ot-svg/light/woff2/p${pageNumber}.woff2`;
  }
  if (mode === 'colrv2-otsvg') {
    // OT-SVG dark — colors baked into the font, safe for html-to-image capture.
    return `${CDN_BASE}/fonts/quran/hafs/v4/ot-svg/dark/woff2/p${pageNumber}.woff2`;
  }
  if (mode === 'colrv2') {
    if (isFirefox) {
      return `${CDN_BASE}/fonts/quran/hafs/v4/ot-svg/dark/woff2/p${pageNumber}.woff2`;
    }
    return `${CDN_BASE}/fonts/quran/hafs/v4/colrv1/woff2/p${pageNumber}.woff2`;
  }
  // colrv1 (default): COLRv1 for Chromium/Safari, OT-SVG dark fallback for Firefox.
  if (isFirefox) {
    return `${CDN_BASE}/fonts/quran/hafs/v4/ot-svg/dark/woff2/p${pageNumber}.woff2`;
  }
  return `${CDN_BASE}/fonts/quran/hafs/v4/colrv1/woff2/p${pageNumber}.woff2`;
}

function fontFamilyName(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  if (mode === 'light') return `p${pageNumber}-v4-light`;
  if (mode === 'colrv2-otsvg') return `p${pageNumber}-v4-colrv2-otsvg`;
  if (mode === 'colrv2') return `p${pageNumber}-v4-colrv2`;
  return `p${pageNumber}-v4`;
}

function ensurePageFontFaceStyle(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  const fontName = fontFamilyName(pageNumber, mode);
  if (registeredFontFaces.has(fontName) || typeof document === 'undefined') return fontName;

  const fontUrl = getFontUrl(pageNumber, mode);
  const paletteName = mode === 'colrv2' && !isFirefox ? `--${fontName}-dark` : '';
  let styleEl = document.getElementById('qcf-font-styles');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'qcf-font-styles';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent += `\n@font-face { font-family: '${fontName}'; src: url('${fontUrl}') format('woff2'); font-display: block; }`;
  if (paletteName) {
    styleEl.textContent += `\n@font-palette-values ${paletteName} { font-family: '${fontName}'; base-palette: 1; }`;
  }
  registeredFontFaces.add(fontName);
  return fontName;
}

/**
 * Dynamically load a QCF V4 per-page font.
 */
async function loadPageFont(pageNumber: number, mode: TajweedVariant = 'colrv1'): Promise<string> {
  const fontName = fontFamilyName(pageNumber, mode);
  if (loadedFonts.has(fontName)) return fontName;
  const existing = fontLoadPromises.get(fontName);
  if (existing) return existing;

  ensurePageFontFaceStyle(pageNumber, mode);

  const promise = (async () => { try {
    const fontUrl = getFontUrl(pageNumber, mode);
    const fontFace = new FontFace(fontName, `url('${fontUrl}')`);
    fontFace.display = 'block';
    await fontFace.load();
    document.fonts.add(fontFace);

    loadedFonts.add(fontName);
  } catch (err) {
    console.error(`Failed to load QCF V4 font for page ${pageNumber} (${mode}):`, err);
  } finally {
    fontLoadPromises.delete(fontName);
  }
  return fontName; })();
  fontLoadPromises.set(fontName, promise);
  return promise;
}

// ── Types ────────────────────────────────────────────────────────────────────

interface QcfWord {
  code_v2: string;
  page_number: number;
  char_type_name: string;
  text_qpc_hafs?: string;
}

interface QcfVerse {
  verse_number: number;
  words: QcfWord[];
}

// ── Cache ────────────────────────────────────────────────────────────────────

const qcfCache = new Map<number, QcfVerse[]>();
const qcfFetchPromises = new Map<number, Promise<QcfVerse[] | null>>();
type TajweedMarkupVerse = { verse_number: number; html: string };
const tajweedMarkupCache = new Map<number, TajweedMarkupVerse[]>();
const tajweedMarkupFetchPromises = new Map<number, Promise<TajweedMarkupVerse[] | null>>();

// Persistent cache key prefix (legacy localStorage)
const TAJWEED_CACHE_PREFIX = 'tajweed-qcf-v4-';

// ── IndexedDB Storage ────────────────────────────────────────────────────────

const TAJWEED_DB_NAME = 'quran_tajweed_db';
const TAJWEED_DB_VERSION = 1;
const TAJWEED_STORE_NAME = 'tajweed_data';

let tajweedDbPromise: Promise<IDBDatabase> | null = null;

function openTajweedDB(): Promise<IDBDatabase> {
  if (tajweedDbPromise) return tajweedDbPromise;
  
  tajweedDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(TAJWEED_DB_NAME, TAJWEED_DB_VERSION);
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TAJWEED_STORE_NAME)) {
        db.createObjectStore(TAJWEED_STORE_NAME, { keyPath: 'surahNumber' });
      }
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      tajweedDbPromise = null;
      reject(request.error);
    };
  });
  
  return tajweedDbPromise;
}

/**
 * Load QCF data from IndexedDB, falling back to legacy localStorage.
 */
async function loadFromStorage(surahNumber: number): Promise<QcfVerse[] | null> {
  try {
    const db = await openTajweedDB();
    const result = await new Promise<QcfVerse[] | null>((resolve, reject) => {
      const tx = db.transaction(TAJWEED_STORE_NAME, 'readonly');
      const store = tx.objectStore(TAJWEED_STORE_NAME);
      const req = store.get(surahNumber);
      req.onsuccess = () => resolve(req.result?.verses ?? null);
      req.onerror = () => reject(req.error);
    });
    if (result) return result;
  } catch {}
  
  // Fallback: try legacy localStorage
  try {
    const raw = localStorage.getItem(`${TAJWEED_CACHE_PREFIX}${surahNumber}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Migrate to IndexedDB and remove from localStorage
    saveToStorage(surahNumber, parsed).then(() => {
      localStorage.removeItem(`${TAJWEED_CACHE_PREFIX}${surahNumber}`);
    }).catch(() => {});
    return parsed;
  } catch { return null; }
}

/**
 * Save QCF data to IndexedDB for persistent offline storage.
 */
async function saveToStorage(surahNumber: number, verses: QcfVerse[]): Promise<void> {
  try {
    const db = await openTajweedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TAJWEED_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TAJWEED_STORE_NAME);
      store.put({ surahNumber, verses });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('IndexedDB tajweed write failed:', err);
  }
}

/**
 * Fetch QCF V4 word-level data for an entire surah from Quran.com API v4.
 * Uses mushaf=19 which returns code_v2 glyph codes for QCF V4 color fonts.
 */
async function fetchQcfV4Data(surahNumber: number): Promise<QcfVerse[] | null> {
  if (qcfCache.has(surahNumber)) return qcfCache.get(surahNumber)!;
  
  // Check persistent storage first
  const stored = await loadFromStorage(surahNumber);
  if (stored) {
    qcfCache.set(surahNumber, stored);
    return stored;
  }
  
  if (qcfFetchPromises.has(surahNumber)) return qcfFetchPromises.get(surahNumber)!;

  const promise = (async () => {
    try {
      const allVerses: QcfVerse[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await fetch(
          `${API_BASE}/verses/by_chapter/${surahNumber}?words=true&word_fields=code_v2,text_qpc_hafs&mushaf=19&per_page=50&page=${page}`
        );
        if (!res.ok) throw new Error(`QCF V4 API error: ${res.status}`);
        const data = await res.json();

        if (!data.verses || !Array.isArray(data.verses)) break;

        for (const verse of data.verses) {
          allVerses.push({
            verse_number: verse.verse_number,
            words: (verse.words || []).map((w: any) => ({
              code_v2: w.code_v2 || w.text || '',
              page_number: w.page_number,
              char_type_name: w.char_type_name,
              text_qpc_hafs: w.text_qpc_hafs,
            })),
          });
        }

        hasMore = data.pagination?.next_page != null;
        page++;
      }

      console.log(`QCF V4 data loaded: ${allVerses.length} verses for surah ${surahNumber}`);
      qcfCache.set(surahNumber, allVerses);
      saveToStorage(surahNumber, allVerses);
      qcfFetchPromises.delete(surahNumber);
      return allVerses;
    } catch (err) {
      console.error('QCF V4 fetch failed:', err);
      qcfFetchPromises.delete(surahNumber);
      return null;
    }
  })();

  qcfFetchPromises.set(surahNumber, promise);
  return promise;
}

async function fetchUthmaniTajweedMarkup(surahNumber: number): Promise<TajweedMarkupVerse[] | null> {
  if (tajweedMarkupCache.has(surahNumber)) return tajweedMarkupCache.get(surahNumber)!;
  if (tajweedMarkupFetchPromises.has(surahNumber)) return tajweedMarkupFetchPromises.get(surahNumber)!;

  const promise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/quran/verses/uthmani_tajweed?chapter_number=${surahNumber}`);
      if (!res.ok) throw new Error(`Quran.com Tajweed markup API error: ${res.status}`);
      const data = await res.json();
      const verses = Array.isArray(data?.verses) ? data.verses : [];
      const mapped = verses
        .map((v: any) => {
          const verseKey = typeof v.verse_key === 'string' ? v.verse_key : '';
          const verseNumber = Number.parseInt(verseKey.split(':')[1], 10);
          return {
            verse_number: verseNumber,
            html: typeof v.text_uthmani_tajweed === 'string' ? v.text_uthmani_tajweed : '',
          };
        })
        .filter((v: TajweedMarkupVerse) => Number.isFinite(v.verse_number) && v.verse_number > 0 && v.html.length > 0);

      tajweedMarkupCache.set(surahNumber, mapped);
      return mapped;
    } catch (err) {
      console.error('Uthmani Tajweed markup fetch failed:', err);
      return null;
    } finally {
      tajweedMarkupFetchPromises.delete(surahNumber);
    }
  })();

  tajweedMarkupFetchPromises.set(surahNumber, promise);
  return promise;
}

/**
 * Ensure a non-default tajweed font variant is registered + loaded for every
 * page used by a surah. Used when the UI wants the COLRv1 dark palette
 * (colrv2, with Firefox OT-SVG fallback) or the legacy OT-SVG light palette.
 */
async function ensureVariantTajweedForSurah(
  surahNumber: number,
  variant: TajweedVariant,
  options: { loadFonts?: 'idle' | 'await' } = {},
): Promise<void> {
  const verses = await fetchQcfV4Data(surahNumber);
  if (!verses) return;
  const pageNumbers = new Set<number>();
  for (const verse of verses) {
    for (const word of verse.words) {
      if (word.page_number) pageNumbers.add(word.page_number);
    }
  }
  for (const p of pageNumbers) ensurePageFontFaceStyle(p, variant);
  if (options.loadFonts === 'await') {
    await Promise.all([...pageNumbers].map((p) => loadPageFont(p, variant).catch(() => fontFamilyName(p, variant))));
    return;
  }
  const ric: (cb: () => void) => void =
    typeof (window as any).requestIdleCallback === 'function'
      ? (cb) => (window as any).requestIdleCallback(cb, { timeout: 1500 })
      : (cb) => window.setTimeout(cb, 50);
  ric(() => {
    [...pageNumbers].forEach((p) => loadPageFont(p, variant).catch(() => {}));
  });
}

export function ensureLightTajweedForSurah(
  surahNumber: number,
  options?: { loadFonts?: 'idle' | 'await' },
): Promise<void> {
  return ensureVariantTajweedForSurah(surahNumber, 'light', options);
}

export function ensureColrv2TajweedForSurah(
  surahNumber: number,
  options?: { loadFonts?: 'idle' | 'await' },
): Promise<void> {
  return ensureVariantTajweedForSurah(surahNumber, 'colrv2', options);
}

/**
 * Ensure the OT-SVG dark variant is loaded — used by share-image capture
 * where html-to-image cannot serialize CSS `font-palette`. The OT-SVG font
 * has colors baked into the glyph outlines, so it renders correctly inside
 * the foreignObject → PNG pipeline.
 */
export function ensureColrv2OtSvgTajweedForSurah(
  surahNumber: number,
  options?: { loadFonts?: 'idle' | 'await' },
): Promise<void> {
  return ensureVariantTajweedForSurah(surahNumber, 'colrv2-otsvg', options);
}

export function ensureCaptureSafeTajweedForSurah(
  surahNumber: number,
  mode: 'dark' | 'light',
  options?: { loadFonts?: 'idle' | 'await' },
): Promise<void> {
  return ensureVariantTajweedForSurah(surahNumber, mode === 'dark' ? 'colrv2-otsvg' : 'light', options);
}

/**
 * Rewrite tajweed HTML to use the OT-SVG dark variant. Strips any
 * `font-palette` declaration (the OT-SVG font bakes colors into glyphs).
 */
export function toColrv2OtSvgTajweedHtml(html: string): string {
  return html
    .replace(/font-family:\s*'p(\d+)-v4(?:-colrv2-otsvg|-colrv2|-light)?'\s*,\s*serif/g, "font-family:'p$1-v4-colrv2-otsvg',serif")
    .replace(/;font-palette:[^;"']+/g, '');
}

/**
 * Walk a DOM subtree and swap any tajweed inline-style font-family to the
 * OT-SVG dark variant, stripping `font-palette`. Returns a restore fn.
 * Used by html-to-image capture flows that need the dark palette baked in.
 */
export function swapTajweedToOtSvgDarkInDom(root: HTMLElement): () => void {
  return swapTajweedToCaptureSafeInDom(root, 'dark');
}

export function swapTajweedToCaptureSafeInDom(root: HTMLElement, mode: 'dark' | 'light'): () => void {
  const touched: Array<{ el: HTMLElement; original: string | null }> = [];
  const nodes = root.querySelectorAll<HTMLElement>('[style*="-v4"]');
  const targetSuffix = mode === 'dark' ? '-colrv2-otsvg' : '-light';
  nodes.forEach((el) => {
    const original = el.getAttribute('style');
    const pageMatch = (el.style.fontFamily || original || '').match(/p(\d+)-v4(?:-colrv2|-colrv2-otsvg|-light)?/);
    if (!original || !pageMatch) return;
    const nextFamily = `'p${pageMatch[1]}-v4${targetSuffix}', serif`;
    if (el.style.fontFamily !== nextFamily || el.style.getPropertyValue('font-palette')) {
      touched.push({ el, original });
      el.style.fontFamily = nextFamily;
      el.style.removeProperty('font-palette');
    }
  });
  return () => {
    touched.forEach(({ el, original }) => {
      if (original === null) el.removeAttribute('style');
      else el.setAttribute('style', original);
    });
  };
}

/**
 * Rewrite tajweed HTML to use a non-default font-family suffix. Cheap regex
 * swap of the `pX-v4` font-family tokens emitted by buildTajweedForSurah.
 */
export function toLightTajweedHtml(html: string): string {
  return html
    .replace(/font-family:\s*'p(\d+)-v4(?:-colrv2-otsvg|-colrv2|-light)?'\s*,\s*serif/g, "font-family:'p$1-v4-light',serif")
    .replace(/;font-palette:[^;"']+/g, '');
}

export function toBaseTajweedHtml(html: string): string {
  return html
    .replace(/font-family:\s*'p(\d+)-v4(?:-colrv2-otsvg|-colrv2|-light)?'\s*,\s*serif/g, "font-family:'p$1-v4',serif")
    .replace(/;font-palette:[^;"']+/g, '');
}

export function toCaptureSafeTajweedHtml(html: string, mode: 'dark' | 'light'): string {
  return mode === 'dark' ? toColrv2OtSvgTajweedHtml(html) : toLightTajweedHtml(html);
}

export function toColrv2TajweedHtml(html: string): string {
  if (isFirefox) return html.replace(/p(\d+)-v4(?:-colrv2-otsvg|-colrv2|-light)?/g, 'p$1-v4-colrv2');
  return html.replace(
    /font-family:\s*'p(\d+)-v4(?:-colrv2-otsvg|-colrv2|-light)?'\s*,\s*serif/g,
    "font-family:'p$1-v4-colrv2',serif;font-palette:--p$1-v4-colrv2-dark",
  );
}

const tajweedRuleColorVars: Record<'dark' | 'light', Record<string, string>> = {
  light: {
    ham_wasl: 'var(--tajweed-silent)',
    slnt: 'var(--tajweed-silent)',
    laam_shamsiyah: 'var(--tajweed-silent)',
    madda_normal: 'var(--tajweed-madd-normal)',
    madda_permissible: 'var(--tajweed-madd-permissible)',
    madda_obligatory: 'var(--tajweed-madd-obligatory)',
    madda_necessary: 'var(--tajweed-madd-necessary)',
    ghunnah: 'var(--tajweed-ghunnah)',
    ikhafa: 'var(--tajweed-ghunnah)',
    ikhafa_shafawi: 'var(--tajweed-ghunnah)',
    idgham_ghunnah: 'var(--tajweed-ghunnah)',
    idgham_shafawi: 'var(--tajweed-ghunnah)',
    iqlab: 'var(--tajweed-ghunnah)',
    qalaqah: 'var(--tajweed-qalqalah)',
    idgham_wo_ghunnah: 'var(--tajweed-silent)',
    idgham_mutajanisayn: 'var(--tajweed-silent)',
    idgham_mutaqaribayn: 'var(--tajweed-silent)',
  },
  dark: {
    ham_wasl: 'var(--tajweed-dark-silent)',
    slnt: 'var(--tajweed-dark-silent)',
    laam_shamsiyah: 'var(--tajweed-dark-silent)',
    madda_normal: 'var(--tajweed-dark-madd-normal)',
    madda_permissible: 'var(--tajweed-dark-madd-permissible)',
    madda_obligatory: 'var(--tajweed-dark-madd-obligatory)',
    madda_necessary: 'var(--tajweed-dark-madd-necessary)',
    ghunnah: 'var(--tajweed-dark-ghunnah)',
    ikhafa: 'var(--tajweed-dark-ghunnah)',
    ikhafa_shafawi: 'var(--tajweed-dark-ghunnah)',
    idgham_ghunnah: 'var(--tajweed-dark-ghunnah)',
    idgham_shafawi: 'var(--tajweed-dark-ghunnah)',
    iqlab: 'var(--tajweed-dark-ghunnah)',
    qalaqah: 'var(--tajweed-dark-qalqalah)',
    idgham_wo_ghunnah: 'var(--tajweed-dark-silent)',
    idgham_mutajanisayn: 'var(--tajweed-dark-silent)',
    idgham_mutaqaribayn: 'var(--tajweed-dark-silent)',
  },
};

export function applyTajweedRuleColors(html: string, mode: 'dark' | 'light'): string {
  const colors = tajweedRuleColorVars[mode];
  return html
    .replace(/<tajweed\s+class=(['"]?)([\w_-]+)\1>/g, (_match, _quote, rule) => {
      const color = colors[rule] || (mode === 'dark' ? 'var(--tajweed-dark-ghunnah)' : 'var(--tajweed-ghunnah)');
      return `<span class="tajweed-rule tajweed-${rule} tajweed-${mode}" style="color:${color}">`;
    })
    .replace(/<\/tajweed>/g, '</span>')
    .replace(/<span\s+class=end>/g, `<span class="qcf-end tajweed-end" style="color:${mode === 'dark' ? 'var(--tajweed-dark-end)' : 'var(--tajweed-end)'}">`);
}

/**
 * Build tajweed HTML for an entire surah using QCF V4 per-page color fonts.
 * Each word is rendered as a span with the per-page font-family.
 * Returns a Map of verseNumber → HTML string.
 */
export async function buildTajweedForSurah(
  surahNumber: number,
  _kfgqpcAyahs: { verse: number; text: string }[],  // kept for API compat, unused
  options: { loadFonts?: 'idle' | 'await' | 'none' } = {},
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const verses = await fetchQcfV4Data(surahNumber);
  if (!verses) return result;

  // Collect all unique page numbers and load fonts in parallel
  const pageNumbers = new Set<number>();
  for (const verse of verses) {
    for (const word of verse.words) {
      if (word.page_number) pageNumbers.add(word.page_number);
    }
  }

  // Register font-face declarations synchronously (cheap). On first Surah
  // mount we can also await cached font activation before painting Tajweed,
  // preventing the post-paint glyph swap that caused visible stutter.
  for (const pageNumber of pageNumbers) ensurePageFontFaceStyle(pageNumber);
  if (options.loadFonts === 'await') {
    await Promise.all([...pageNumbers].map((pageNumber) => loadPageFont(pageNumber).catch(() => fontFamilyName(pageNumber))));
  } else if (options.loadFonts !== 'none') {
    const ric: (cb: () => void) => void =
      typeof (window as any).requestIdleCallback === 'function'
        ? (cb) => (window as any).requestIdleCallback(cb, { timeout: 1500 })
        : (cb) => window.setTimeout(cb, 50);
    ric(() => {
      [...pageNumbers].forEach((pageNumber) => {
        loadPageFont(pageNumber).catch(() => {});
      });
    });
  }

  // Build HTML for each verse
  for (const verse of verses) {
    const wordSpans = verse.words
      .filter(w => w.char_type_name === 'word')
      .map(w =>
        `<span class="qcf-word" style="font-family:'p${w.page_number}-v4',serif">${w.code_v2}</span>`
      )
      .join(' ');

    // End marker (ayah number) — render with same per-page QCF V4 font
    const endWord = verse.words.find(w => w.char_type_name === 'end');
    const endSpan = endWord
      ? ` <span class="qcf-end" style="font-family:'p${endWord.page_number}-v4',serif">${endWord.code_v2 || ''}</span>`
      : '';

    result.set(verse.verse_number, wordSpans + endSpan);
  }

  return result;
}

export async function buildTajweedForSurahWithMode(
  surahNumber: number,
  kfgqpcAyahs: { verse: number; text: string }[],
  mode: 'dark' | 'light',
  options: { loadFonts?: 'idle' | 'await' | 'none' } = {},
): Promise<Map<number, string>> {
  const useVariantFont = mode === 'dark' || mode === 'light';
  const baseMap = await buildTajweedForSurah(surahNumber, kfgqpcAyahs, {
    ...options,
    loadFonts: useVariantFont ? 'none' : options.loadFonts,
  });
  if (baseMap.size === 0) return baseMap;
  if (mode === 'dark') {
    await ensureColrv2OtSvgTajweedForSurah(surahNumber, { loadFonts: options.loadFonts === 'none' ? 'idle' : 'await' }).catch(() => {});
    return new Map(Array.from(baseMap.entries()).map(([k, v]) => [k, toColrv2OtSvgTajweedHtml(v)]));
  }
  await ensureVariantTajweedForSurah(surahNumber, 'light', { loadFonts: options.loadFonts === 'none' ? 'idle' : 'await' }).catch(() => {});
  return new Map(Array.from(baseMap.entries()).map(([k, v]) => [k, toLightTajweedHtml(v)]));
}

/**
 * Pre-fetch QCF V4 data for a surah (call early for faster rendering).
 */
export function prefetchTajweedData(surahNumber: number): void {
  fetchQcfV4Data(surahNumber).catch(() => {});
}

/**
 * Check if QCF V4 tajweed data is already cached for a surah.
 */
export function isTajweedCached(surahNumber: number): boolean {
  // Sync check: only in-memory cache (fast)
  return qcfCache.has(surahNumber);
}

/**
 * Async check if QCF V4 tajweed data is cached (checks IndexedDB too).
 */
export async function isTajweedCachedAsync(surahNumber: number): Promise<boolean> {
  if (qcfCache.has(surahNumber)) return true;
  const stored = await loadFromStorage(surahNumber);
  return stored !== null;
}
export async function downloadAllTajweedData(
  onProgress?: (surah: number) => void
): Promise<number> {
  let successCount = 0;
  for (let i = 1; i <= 114; i++) {
    try {
      const data = await fetchQcfV4Data(i);
      if (data && data.length > 0) successCount++;
    } catch {}
    onProgress?.(i);
    // Small delay every 10 surahs to avoid overwhelming the API
    if (i % 10 === 0) {
      await new Promise(r => setTimeout(r, 200));
    }
  }

  // Pre-warm all 604 per-page QCF V4 fonts so they render offline.
  // Browser HTTP cache will store them; we also register the FontFace.
  try {
    const pageNumbers: number[] = [];
    for (let p = 1; p <= 604; p++) pageNumbers.push(p);
    // Load in batches to avoid hammering the CDN
    const BATCH = 20;
    for (let i = 0; i < pageNumbers.length; i += BATCH) {
      await Promise.all(pageNumbers.slice(i, i + BATCH).map((p) => loadPageFont(p)));
    }
  } catch (err) {
    console.warn('Tajweed font pre-warm failed:', err);
  }

  return successCount;
}

/**
 * Count how many surahs have cached tajweed data (async, checks IndexedDB).
 */
export async function getTajweedCachedCount(): Promise<number> {
  try {
    const db = await openTajweedDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TAJWEED_STORE_NAME, 'readonly');
      const store = tx.objectStore(TAJWEED_STORE_NAME);
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback: count in-memory cache
    return qcfCache.size;
  }
}

/**
 * Clear all cached tajweed data from IndexedDB and localStorage.
 */
export async function clearAllTajweedData(): Promise<void> {
  // Clear IndexedDB
  try {
    const db = await openTajweedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TAJWEED_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TAJWEED_STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  
  // Clear in-memory cache
  qcfCache.clear();
  
  // Clear legacy localStorage entries
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(TAJWEED_CACHE_PREFIX)) keysToRemove.push(key);
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {}
}
