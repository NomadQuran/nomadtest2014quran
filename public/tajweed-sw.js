/**
 * Tajweed Font Service Worker
 *
 * Aggressively caches QCF V4 per-page color font files from
 * verses.quran.foundation so they survive HTTP cache eviction and
 * remain available offline indefinitely.
 *
 * Scope: only fetches matching the tajweed font CDN are intercepted.
 * All other requests pass through untouched.
 */

const CACHE_NAME = 'tajweed-fonts-v1';
const FONT_HOST = 'verses.quran.foundation';
const FONT_PATH_HINT = '/fonts/quran/hafs/v4/';

self.addEventListener('install', (event) => {
  // Activate immediately on install
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Clean up old cache versions if we ever bump CACHE_NAME
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('tajweed-fonts-') && k !== CACHE_NAME)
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

  // Only intercept tajweed font requests
  if (url.host !== FONT_HOST || !url.pathname.includes(FONT_PATH_HINT)) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      if (cached) return cached;

      try {
        const res = await fetch(req);
        // Cache only successful, opaque-or-cors responses
        if (res && (res.status === 200 || res.type === 'opaque')) {
          // Clone before caching — body can only be consumed once
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch (err) {
        // Offline and not cached → return a 504 so the FontFace API can fail gracefully
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
