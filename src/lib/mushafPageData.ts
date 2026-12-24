/**
 * Mushaf Page View — page-level verse + word data fetcher.
 *
 * Source: Quran.com QDC API
 *   GET https://api.qurancdn.com/api/qdc/verses/by_page/{N}
 *       ?words=true
 *       &word_fields=code_v2,line_number,char_type_name
 *       &mushaf=2
 *       &per_page=50
 *
 * Cached in IndexedDB so subsequent loads (and offline) are instant.
 */

const QDC_BASE = 'https://api.qurancdn.com/api/qdc';

export interface MushafWord {
  verseKey: string;        // e.g. "112:1"
  position: number;
  code: string;            // code_v2 glyph
  charType: 'word' | 'end';
}

export interface MushafLine {
  lineNumber: number;       // 1..15
  words: MushafWord[];
  // True when this line belongs to a "centered" layout (surah-name banner /
  // bismillah on pages 1 & 2). We render those centered rather than justified.
  isCentered?: boolean | undefined;
}

export interface MushafPageData {
  pageNumber: number;
  juz: number;
  hizb: number;
  surahsOnPage: number[];   // ordered unique surah numbers appearing on this page
  lines: MushafLine[];
}

// In-memory cache for the session
const memCache = new Map<number, MushafPageData>();
const inFlight = new Map<number, Promise<MushafPageData>>();

// IndexedDB persistence
const DB_NAME = 'quran_mushaf_db';
const DB_VERSION = 2;
const STORE = 'pages';
let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Drop old store to invalidate any pages cached with the previous
      // (incorrect) word-ordering logic.
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
      db.createObjectStore(STORE, { keyPath: 'pageNumber' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}

async function readFromDB(pageNumber: number): Promise<MushafPageData | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(pageNumber);
      req.onsuccess = () => resolve((req.result as MushafPageData) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function writeToDB(data: MushafPageData): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(data);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Mushaf page IndexedDB write failed:', err);
  }
}

function normalize(pageNumber: number, payload: any): MushafPageData {
  const verses: any[] = payload?.verses ?? [];
  const lineMap = new Map<number, Array<MushafWord & { _verseOrder: number }>>();
  const surahsSet = new Set<number>();
  let juz = 0;
  let hizb = 0;

  verses.forEach((v, verseOrder) => {
    if (v.juz_number && !juz) juz = v.juz_number;
    if (v.hizb_number && !hizb) hizb = v.hizb_number;
    const [surahStr] = String(v.verse_key).split(':');
    surahsSet.add(Number(surahStr));
    const words: any[] = v.words ?? [];
    for (const w of words) {
      const ln = w.line_number ?? w.line ?? 0;
      if (!ln) continue;
      const arr = lineMap.get(ln) ?? [];
      arr.push({
        verseKey: v.verse_key,
        position: w.position ?? arr.length + 1,
        code: w.code_v2 ?? w.text ?? '',
        charType: (w.char_type_name === 'end' ? 'end' : 'word'),
        _verseOrder: verseOrder,
      });
      lineMap.set(ln, arr);
    }
  });

  const lines: MushafLine[] = Array.from(lineMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([lineNumber, words]) => ({
      lineNumber,
      // Sort by verse order first (so cross-verse lines flow correctly),
      // then by word position within that verse.
      words: words
        .sort((a, b) => a._verseOrder - b._verseOrder || a.position - b.position)
        .map(({ _verseOrder, ...w }) => w),
      // Centered layout on pages 1 & 2 (Al-Fatihah & start of Al-Baqarah).
      isCentered: (pageNumber === 1 || pageNumber === 2),
    }));

  return {
    pageNumber,
    juz,
    hizb,
    surahsOnPage: Array.from(surahsSet),
    lines,
  };
}

export async function fetchMushafPage(pageNumber: number): Promise<MushafPageData> {
  const cached = memCache.get(pageNumber);
  if (cached) return cached;

  const existing = inFlight.get(pageNumber);
  if (existing) return existing;

  const promise = (async () => {
    const fromDb = await readFromDB(pageNumber);
    if (fromDb && fromDb.lines?.length) {
      memCache.set(pageNumber, fromDb);
      return fromDb;
    }
    const url = `${QDC_BASE}/verses/by_page/${pageNumber}?words=true&word_fields=code_v2,line_number,char_type_name&mushaf=2&per_page=50`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Mushaf page fetch failed: ${res.status}`);
    const payload = await res.json();
    const data = normalize(pageNumber, payload);
    memCache.set(pageNumber, data);
    writeToDB(data);
    return data;
  })().finally(() => {
    inFlight.delete(pageNumber);
  });

  inFlight.set(pageNumber, promise);
  return promise;
}

/**
 * Hardcoded first-page-of-surah mapping for the standard Madani 15-line
 * mushaf (604 pages). Used to compute the starting page when entering
 * Mushaf View from a surah route.
 */
const SURAH_FIRST_PAGE: number[] = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208, 221, 235, 249, 255, 262, 267,
  282, 293, 305, 312, 322, 332, 342, 350, 359, 367, 377, 385, 396, 404, 411,
  415, 418, 428, 434, 440, 446, 453, 458, 467, 477, 483, 489, 496, 499, 502,
  507, 511, 515, 518, 520, 523, 526, 528, 531, 534, 537, 542, 545, 549, 551,
  553, 554, 556, 558, 560, 562, 564, 566, 568, 570, 572, 574, 575, 577, 578,
  580, 582, 583, 585, 586, 587, 587, 589, 590, 591, 591, 592, 593, 594, 595,
  595, 596, 596, 597, 597, 598, 598, 599, 599, 600, 600, 601, 601, 601, 602,
  602, 602, 603, 603, 603, 604, 604, 604,
];

export function getSurahFirstPage(surahNumber: number): number {
  if (surahNumber < 1 || surahNumber > 114) return 1;
  return SURAH_FIRST_PAGE[surahNumber - 1]!;
}
