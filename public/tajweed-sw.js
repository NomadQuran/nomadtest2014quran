/**
 * Nomad Quran Service Worker
 *
 * Aggressively caches:
 *   1. QCF V4 per-page color font files from verses.quran.foundation
 *   2. Reciter audio MP3 files from cdn.islamic.network
 *
 * Both use a cache-first strategy with no expiry, so they survive
 * HTTP cache eviction and remain available offline indefinitely.
 *
 * Scope: only requests matching the two CDNs above are intercepted.
 * All other requests pass through untouched.
 */

const FONT_CACHE = 'tajweed-fonts-v1';
const AUDIO_CACHE = 'quran-audio-v1';

const FONT_HOST = 'verses.quran.foundation';
const FONT_PATH_HINT = '/fonts/quran/hafs/v4/';

const AUDIO_HOST = 'cdn.islamic.network';
const AUDIO_PATH_HINT = '/quran/audio/';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const VALID = new Set([FONT_CACHE, AUDIO_CACHE]);
      await Promise.all(
        keys
          .filter(
            (k) =>
              !VALID.has(k) &&
              (k.startsWith('tajweed-fonts-') || k.startsWith('quran-audio-'))
          )
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Tajweed fonts
  if (url.host === FONT_HOST && url.pathname.includes(FONT_PATH_HINT)) {
    event.respondWith(cacheFirst(req, FONT_CACHE));
    return;
  }

  // Reciter audio
  if (url.host === AUDIO_HOST && url.pathname.includes(AUDIO_PATH_HINT)) {
    event.respondWith(cacheFirst(req, AUDIO_CACHE));
    return;
  }
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) return cached;

  try {
    const res = await fetch(req);
    // Cache successful CORS or opaque responses
    if (res && (res.status === 200 || res.type === 'opaque')) {
      cache.put(req, res.clone()).catch(() => {});
      // Notify all open clients that a new audio file was just cached.
      // The page can then update its "downloaded surahs" manifest.
      if (cacheName === AUDIO_CACHE) {
        notifyClients({ type: 'AUDIO_CACHED', url: req.url });
      }
    }
    return res;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function notifyClients(message) {
  try {
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const c of clients) c.postMessage(message);
  } catch {}
}

// Allow the page to query whether a specific URL is cached
self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  const { type } = event.data;

  if (type === 'AUDIO_CACHE_COUNT') {
    event.waitUntil(
      (async () => {
        let count = 0;
        try {
          const cache = await caches.open(AUDIO_CACHE);
          const keys = await cache.keys();
          count = keys.length;
        } catch {}
        event.source && event.source.postMessage({ type: 'AUDIO_CACHE_COUNT_RESULT', count });
      })()
    );
  }

  if (type === 'AUDIO_CACHE_CLEAR') {
    event.waitUntil(
      (async () => {
        try { await caches.delete(AUDIO_CACHE); } catch {}
        event.source && event.source.postMessage({ type: 'AUDIO_CACHE_CLEAR_DONE' });
      })()
    );
  }

  // Page asks: which audio URLs are currently cached? Returns the full list.
  if (type === 'AUDIO_CACHE_LIST') {
    event.waitUntil(
      (async () => {
        let urls = [];
        try {
          const cache = await caches.open(AUDIO_CACHE);
          const keys = await cache.keys();
          urls = keys.map((k) => k.url);
        } catch {}
        event.source && event.source.postMessage({ type: 'AUDIO_CACHE_LIST_RESULT', urls });
      })()
    );
  }
});
