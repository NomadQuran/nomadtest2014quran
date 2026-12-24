/**
 * QCF V4 Tajweed Engine
 *
 * Uses per-page COLRv1 color fonts from verses.quran.foundation
 * with glyph codes from the Quran.com API v4 (mushaf=19).
 * Tajweed colors are baked into the font — no CSS coloring needed.
 */

const CDN_BASE = 'https://verses.quran.foundation';
const API_BASE = 'https://api.quran.com/api/v4';

const loadedFonts = new Set<string>();
const registeredFontFaces = new Set<string>();
const fontLoadPromises = new Map<string, Promise<string>>();

/**
 * Subscribers notified whenever a new tajweed page font finishes loading.
 * Needed because `toColrv2TajweedHtml` falls back to the light palette until
 * the dark (COLRv2) font is actually loaded — consumers must re-render once
 * it becomes available, otherwise dark mode silently shows light colors on a
 * cold start.
 */
const fontLoadListeners = new Set<() => void>();

export function subscribeTajweedFonts(cb: () => void): () => void {
  fontLoadListeners.add(cb);
  return () => fontLoadListeners.delete(cb);
}

function notifyTajweedFontsLoaded() {
  fontLoadListeners.forEach((cb) => {
    try { cb(); } catch { /* no-op */ }
  });
}

/**
 * Font variant identifier:
 * - 'colrv1' (default): COLRv1 from /colrv1/ — quran.com light-theme palette.
 * - 'colrv2': the same COLRv1 font with CSS font-palette base-palette 1 —
 *   quran.com dark-theme palette.
 */
type TajweedVariant = 'colrv1' | 'colrv2';

function getFontUrl(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  return `${CDN_BASE}/fonts/quran/hafs/v4/colrv1/woff2/p${pageNumber}.woff2`;
}

function fontFamilyName(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  if (mode === 'colrv2') return `p${pageNumber}-v4-colrv2`;
  return `p${pageNumber}-v4`;
}

function ensurePageFontFaceStyle(pageNumber: number, mode: TajweedVariant = 'colrv1'): string {
  const fontName = fontFamilyName(pageNumber, mode);
  if (registeredFontFaces.has(fontName) || typeof document === 'undefined') return fontName;

  const fontUrl = getFontUrl(pageNumber, mode);
  const paletteName = mode === 'colrv2' ? `--${fontName}-dark` : '';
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
    notifyTajweedFontsLoaded();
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
  text_qpc_hafs?: string | undefined;
}

interface QcfVerse {
  verse_number: number;
  words: QcfWord[];
}

// ── Cache ────────────────────────────────────────────────────────────────────

const qcfCache = new Map<number, QcfVerse[]>();
const qcfFetchPromises = new Map<number, Promise<QcfVerse[] | null>>();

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
export async function fetchQcfV4Data(surahNumber: number): Promise<QcfVerse[] | null> {
  const cached = qcfCache.get(surahNumber);
  if (cached) return cached;
  const pending = qcfFetchPromises.get(surahNumber);
  if (pending) return pending;
  
  // Check persistent storage first
  const stored = await loadFromStorage(surahNumber);
  if (stored) {
    qcfCache.set(surahNumber, stored);
    return stored;
  }
  
  const existing = qcfFetchPromises.get(surahNumber);
  if (existing) return existing;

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
              code_v2: w.code_v2 || '',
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

/**
 * Ensure the dark COLRv1 tajweed font variant is registered + loaded for every
 * page used by a surah.
 */
async function ensureVariantTajweedForSurah(
  surahNumber: number,
  variant: TajweedVariant,
  options: { loadFonts?: 'idle' | 'await' | undefined } = {},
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

export function ensureColrv2TajweedForSurah(
  surahNumber: number,
  options?: { loadFonts?: 'idle' | 'await' | undefined },
): Promise<void> {
  return ensureVariantTajweedForSurah(surahNumber, 'colrv2', options);
}

export function toColrv2TajweedHtml(html: string): string {
  return html.replace(
    /font-family:'p(\d+)-v4',serif/g,
    (match, pageNumber) => {
      const darkFontName = fontFamilyName(Number(pageNumber), 'colrv2');
      if (!loadedFonts.has(darkFontName)) return match;
      return `font-family:'${darkFontName}',serif;font-palette:--${darkFontName}-dark`;
    },
  );
}

/**
 * Build tajweed HTML for an entire surah using QCF V4 per-page color fonts.
 * Each word is rendered as a span with the per-page font-family.
 * Returns a Map of verseNumber → HTML string.
 */
export async function buildTajweedForSurah(
  surahNumber: number,
  kfgqpcAyahs: { verse: number; text: string }[],
  options: { loadFonts?: 'idle' | 'await' | 'none' | undefined } = {},
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const verses = await fetchQcfV4Data(surahNumber);
  if (!verses) return result;
  const plainAyahByVerse = new Map(kfgqpcAyahs.map(ayah => [ayah.verse, ayah.text] as const));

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
    const hasUnloadedFont = options.loadFonts === 'await' && verse.words.some(w =>
      w.page_number && !loadedFonts.has(fontFamilyName(w.page_number))
    );
    if (hasUnloadedFont) {
      const plainAyah = plainAyahByVerse.get(verse.verse_number);
      if (plainAyah) {
        result.set(verse.verse_number, plainAyah);
        continue;
      }
    }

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

/**
 * Build colour-coded QCF V4 HTML for a single word range inside one ayah.
 *
 * Used by the Noorani course so that every Arabic string a learner sees is the
 * real tajweed-coloured mushaf glyph (colours baked into the COLRv1 font) and
 * never a flat monochrome typeface. `from`/`to` are 1-based word positions as
 * used by the Quran.com word-by-word API; omit them for the whole ayah.
 */
export async function buildQcfWordsHtml(
  surahNumber: number,
  ayahNumber: number,
  from?: number,
  to?: number,
): Promise<string | null> {
  const verses = await fetchQcfV4Data(surahNumber);
  if (!verses) return null;
  const verse = verses.find((v) => v.verse_number === ayahNumber);
  if (!verse) return null;

  const words = verse.words.filter((w) => w.char_type_name === 'word');
  const start = typeof from === 'number' ? Math.max(1, from) : 1;
  const end = typeof to === 'number' ? Math.min(words.length, to) : words.length;
  const slice = words.slice(start - 1, end);
  if (!slice.length) return null;

  const pageNumbers = new Set(slice.map((w) => w.page_number).filter(Boolean) as number[]);
  for (const p of pageNumbers) ensurePageFontFaceStyle(p);
  await Promise.all([...pageNumbers].map((p) => loadPageFont(p).catch(() => null)));

  return slice
    .map((w) => `<span class="qcf-word" style="font-family:'p${w.page_number}-v4',serif">${w.code_v2}</span>`)
    .join(' ');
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
