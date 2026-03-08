// Cache translations in localStorage for offline access

const CACHE_PREFIX = 'quran_translation_';
const CACHE_VERSION = 'v21'; // Keep ayah end markers in KFGQPC data
const CACHE_EXPIRY_DAYS = 30;

// Purge ALL old cache entries on load to force fresh data
(function purgeOldCache() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX) && !key.includes(CACHE_VERSION)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
    if (keysToRemove.length > 0) {
      console.log(`[Cache] Purged ${keysToRemove.length} old cache entries`);
    }
  } catch (e) { /* ignore */ }
})();

export interface CachedSurahData {
  arabic: { number: number; text: string; numberInSurah: number }[];
  translation: { number: number; text: string; numberInSurah: number }[];
  transliteration: { number: number; text: string; numberInSurah: number }[];
}

interface CachedTranslation {
  data: CachedSurahData;
  timestamp: number;
  languageCode: string;
}

function getCacheKey(surahNumber: number, languageCode: string, useTajweed: boolean): string {
  return `${CACHE_PREFIX}${CACHE_VERSION}_${surahNumber}_${languageCode}_${useTajweed ? 'tajweed' : 'plain'}`;
}

export function getCachedTranslation(
  surahNumber: number,
  languageCode: string,
  useTajweed: boolean
): CachedSurahData | null {
  try {
    const key = getCacheKey(surahNumber, languageCode, useTajweed);
    const cached = localStorage.getItem(key);
    
    if (!cached) return null;
    
    const parsed: CachedTranslation = JSON.parse(cached);

    // If we're requesting tajweed, ensure the cached Arabic actually contains tajweed markup.
    // Older caches may have stored plain Arabic due to the tajweed edition fetch failing.
    if (useTajweed) {
      const hasAnySpan = parsed.data?.arabic?.some((a) => typeof a?.text === 'string' && a.text.includes('<span'));
      if (!hasAnySpan) {
        localStorage.removeItem(key);
        return null;
      }
    }
    
    // Check if cache is expired
    const expiryTime = CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    if (Date.now() - parsed.timestamp > expiryTime) {
      localStorage.removeItem(key);
      return null;
    }
    
    return parsed.data;
  } catch (error) {
    console.error('Error reading from cache:', error);
    return null;
  }
}

// Maximum number of cache entries before LRU eviction
const MAX_CACHE_ENTRIES = 40;

export function setCachedTranslation(
  surahNumber: number,
  languageCode: string,
  useTajweed: boolean,
  data: CachedSurahData
): void {
  try {
    // LRU eviction: if we're at capacity, remove oldest entries first
    enforceMaxCacheEntries(MAX_CACHE_ENTRIES - 1);

    const key = getCacheKey(surahNumber, languageCode, useTajweed);
    const cacheEntry: CachedTranslation = {
      data,
      timestamp: Date.now(),
      languageCode,
    };
    
    localStorage.setItem(key, JSON.stringify(cacheEntry));
  } catch (error) {
    // Handle quota exceeded or other storage errors
    console.error('Error saving to cache:', error);
    
    // Try to clear old cache entries if storage is full
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      clearOldCacheEntries();
    }
  }
}

function clearOldCacheEntries(): void {
  try {
    const keysToRemove: { key: string; timestamp: number }[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const parsed: CachedTranslation = JSON.parse(cached);
            keysToRemove.push({ key, timestamp: parsed.timestamp });
          }
        } catch {
          // Invalid cache entry, mark for removal
          keysToRemove.push({ key, timestamp: 0 });
        }
      }
    }
    
    // Sort by timestamp (oldest first) and remove oldest half
    keysToRemove.sort((a, b) => a.timestamp - b.timestamp);
    const removeCount = Math.ceil(keysToRemove.length / 2);
    
    for (let i = 0; i < removeCount; i++) {
      localStorage.removeItem(keysToRemove[i].key);
    }
  } catch (error) {
    console.error('Error clearing old cache entries:', error);
  }
}

export function getCacheStats(): { count: number; languages: string[] } {
  const languages = new Set<string>();
  let count = 0;
  
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        count++;
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const parsed: CachedTranslation = JSON.parse(cached);
            languages.add(parsed.languageCode);
          }
        } catch {
          // Ignore invalid entries
        }
      }
    }
  } catch (error) {
    console.error('Error getting cache stats:', error);
  }
  
  return { count, languages: Array.from(languages) };
}

export function clearAllCache(): void {
  try {
    const keysToRemove: string[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
}
