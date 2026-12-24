/**
 * Translation cache.
 *
 * Hot reads stay synchronous (used inside React render paths) so we keep
 * an in-memory `Map` mirror that is hydrated once from IndexedDB at module
 * load. Writes go to both the in-memory map and IndexedDB so a reload
 * (online or offline) gets every cached surah back instantly.
 *
 * IndexedDB replaces the previous localStorage backing — localStorage's
 * 5–10 MB ceiling forced us to LRU-evict at 40 entries, which made it
 * impossible to keep the full Quran cached for one language let alone
 * several. IndexedDB has a per-origin quota measured in tens of MB at
 * minimum, so 114 surahs × N languages fits easily.
 */

const DB_NAME = 'quran_translation_db';
const DB_VERSION = 1;
const STORE = 'entries';
const CACHE_VERSION = 'v23'; // bump to invalidate everything

export interface CachedSurahData {
  arabic: { number: number; text: string; numberInSurah: number }[];
  translation: { number: number; text: string; numberInSurah: number }[];
  transliteration: { number: number; text: string; numberInSurah: number }[];
}

interface CachedEntry {
  data: CachedSurahData;
  timestamp: number;
  languageCode: string;
}

function getCacheKey(surahNumber: number, languageCode: string, useTajweed: boolean): string {
  return `${CACHE_VERSION}_${surahNumber}_${languageCode}_${useTajweed ? 'tajweed' : 'plain'}`;
}

// ─── Synchronous in-memory mirror ───────────────────────────────────────────
const memCache = new Map<string, CachedEntry>();
let hydrated = false;
let hydratePromise: Promise<void> | null = null;

// ─── IndexedDB plumbing ────────────────────────────────────────────────────
let dbPromise: Promise<IDBDatabase> | null = null;
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}

async function idbReadAll(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return resolve();
        const key = String(cursor.key);
        // Only load entries matching the current cache version so old
        // shapes are ignored (and pruned below in idbPruneOldVersions).
        if (key.startsWith(`${CACHE_VERSION}_`)) {
          memCache.set(key, cursor.value as CachedEntry);
        }
        cursor.continue();
      };
      req.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[translationCache] IDB hydrate failed:', err);
  }
}

async function idbPruneOldVersions(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const req = store.openCursor();
      let removed = 0;
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          if (removed > 0) console.log(`[translationCache] Pruned ${removed} stale entries`);
          return resolve();
        }
        const key = String(cursor.key);
        if (!key.startsWith(`${CACHE_VERSION}_`)) {
          cursor.delete();
          removed++;
        }
        cursor.continue();
      };
      req.onerror = () => resolve();
    });
  } catch {}
}

function idbPut(key: string, entry: CachedEntry): void {
  openDB().then((db) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(entry, key);
    } catch (err) {
      console.warn('[translationCache] IDB put failed:', err);
    }
  }).catch(() => {});
}

function idbDelete(key: string): void {
  openDB().then((db) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
    } catch {}
  }).catch(() => {});
}

async function idbClearAll(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

// ─── Public API ────────────────────────────────────────────────────────────

/**
 * Hydrate the in-memory mirror from IndexedDB. Idempotent. Call once at
 * app start, then `getCachedTranslation` becomes a synchronous Map read.
 */
export function hydrateTranslationCache(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    await idbPruneOldVersions();
    await idbReadAll();
    hydrated = true;
    console.log(`[translationCache] Hydrated ${memCache.size} entries from IDB`);
  })();
  return hydratePromise;
}

// Kick off hydration immediately so callers get cache hits as soon as
// possible. Module-level — safe in the browser.
if (typeof indexedDB !== 'undefined') {
  hydrateTranslationCache().catch(() => {});
}

// One-time migration from the old localStorage cache (`quran_translation_*`).
// Deletes keys after copying so we free the localStorage budget.
(function migrateLegacyLocalStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    const LEGACY_PREFIX = 'quran_translation_';
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LEGACY_PREFIX)) keys.push(k);
    }
    for (const k of keys) {
      try {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedEntry & { languageCode?: string | undefined };
          // Old key shape: quran_translation_v22_{surah}_{lang}_{plain|tajweed}
          const newKey = k.slice(LEGACY_PREFIX.length);
          if (newKey.startsWith(`${CACHE_VERSION}_`) && parsed?.data) {
            memCache.set(newKey, parsed);
            idbPut(newKey, parsed);
          }
        }
      } catch {}
      localStorage.removeItem(k);
    }
    if (keys.length > 0) console.log(`[translationCache] Migrated ${keys.length} legacy entries to IDB`);
  } catch {}
})();

export function getCachedTranslation(
  surahNumber: number,
  languageCode: string,
  useTajweed: boolean
): CachedSurahData | null {
  const key = getCacheKey(surahNumber, languageCode, useTajweed);
  const entry = memCache.get(key);
  return entry ? entry.data : null;
}

export function setCachedTranslation(
  surahNumber: number,
  languageCode: string,
  useTajweed: boolean,
  data: CachedSurahData
): void {
  const key = getCacheKey(surahNumber, languageCode, useTajweed);
  const entry: CachedEntry = { data, timestamp: Date.now(), languageCode };
  memCache.set(key, entry);
  idbPut(key, entry);
}

export function getCacheStats(): { count: number; languages: string[] } {
  const languages = new Set<string>();
  for (const entry of memCache.values()) {
    if (entry.languageCode) languages.add(entry.languageCode);
  }
  return { count: memCache.size, languages: Array.from(languages) };
}

/**
 * Inspect the cache and return surah numbers that have non-empty data of
 * the given type. Optionally filter by `languageCode` (used for
 * translation/transliteration views).
 */
export function getCachedSurahNumbers(
  type: 'arabic' | 'translation' | 'transliteration',
  languageCode?: string
): Set<number> {
  const surahNumbers = new Set<number>();
  for (const [key, entry] of memCache) {
    if (languageCode && entry.languageCode !== languageCode) continue;
    // key shape: v22_{surah}_{lang}_{plain|tajweed}
    const parts = key.split('_');
    if (parts.length < 4) continue;
    const surahNum = parseInt(parts[1]!, 10);
    if (!Number.isFinite(surahNum) || surahNum < 1 || surahNum > 114) continue;
    const arr = entry.data?.[type];
    if (Array.isArray(arr) && arr.length > 0) surahNumbers.add(surahNum);
  }
  return surahNumbers;
}

export function clearAllCache(): void {
  memCache.clear();
  idbClearAll();
}

/** Convenience: does the given surah have non-empty translation cached for the language? */
export function hasTranslationCached(surahNumber: number, languageCode: string): boolean {
  // Check both the bare-language key and any edition-scoped key for the language.
  for (const [key, entry] of memCache) {
    if (entry.languageCode !== languageCode) continue;
    const parts = key.split('_');
    if (parts.length < 4) continue;
    if (parseInt(parts[1]!, 10) !== surahNumber) continue;
    if ((entry.data?.translation?.length ?? 0) > 0) return true;
  }
  return false;
}

/** Convenience: does the given surah have non-empty transliteration cached? */
export function hasTransliterationCached(surahNumber: number): boolean {
  for (const [key, entry] of memCache) {
    const parts = key.split('_');
    if (parts.length < 4) continue;
    if (parseInt(parts[1]!, 10) !== surahNumber) continue;
    if ((entry.data?.transliteration?.length ?? 0) > 0) return true;
  }
  return false;
}
