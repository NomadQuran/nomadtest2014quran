/**
 * IndexedDB-based storage for Word-by-Word offline data.
 * localStorage has a ~5-10MB limit which is too small for full Quran WBW data.
 * IndexedDB typically allows hundreds of MB.
 */

const DB_NAME = 'quran_wbw_db';
const DB_VERSION = 1;
const STORE_NAME = 'wbw_verses';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'surahNumber' });
      }
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  
  return dbPromise;
}

export async function getWBWData(surahNumber: number): Promise<any[] | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(surahNumber);
      req.onsuccess = () => resolve(req.result?.verses ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback: try localStorage
    try {
      const raw = localStorage.getItem(`offline_wbw_${surahNumber}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

export async function setWBWData(surahNumber: number, verses: any[]): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({ surahNumber, verses });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.error('IndexedDB write failed:', err);
    throw err;
  }
}

export async function deleteWBWData(surahNumber: number): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(surahNumber);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function clearAllWBWData(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  
  // Also clear any legacy localStorage entries
  for (let i = 1; i <= 114; i++) {
    localStorage.removeItem(`offline_wbw_${i}`);
  }
}

export async function hasWBWData(surahNumber: number): Promise<boolean> {
  const data = await getWBWData(surahNumber);
  return data !== null && data.length > 0;
}

/** Count how many surahs have cached Word-by-Word data. */
export async function getWBWCachedCount(): Promise<number> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    let count = 0;
    for (let i = 1; i <= 114; i++) {
      if (localStorage.getItem(`offline_wbw_${i}`)) count++;
    }
    return count;
  }
}
