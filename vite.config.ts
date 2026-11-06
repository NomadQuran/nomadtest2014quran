import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "prompt",
      devOptions: {
        enabled: false,
      },
      includeAssets: ["favicon.ico", "robots.txt"],
      manifest: {
        name: "Nomad Quran",
        short_name: "NomadQuran",
        description: "Nomad Quran - Beautiful Quran memorization app with audio, translations, and gamified learning",
        theme_color: "#166534",
        background_color: "#faf7f2",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/~oauth/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,jpg}"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // First-install fix: when a brand-new user installs the app, the
        // freshly-registered SW would normally activate but NOT control the
        // already-loaded page until the next full reload. That left
        // `navigator.serviceWorker.controller === null` and blocked offline
        // audio downloads with a "reload the live site once" toast. Setting
        // clientsClaim makes the SW take control of all open clients as
        // soon as it activates (only on first install — updates still
        // respect the prompt flow because we don't set skipWaiting).
        clientsClaim: true,
        // Bring our own audio + font caching INTO the PWA service worker
        // so there is only one SW controlling the page. Two registrations
        // (vite-plugin-pwa's sw.js + a manual tajweed-sw.js) would race and
        // whichever lost would not be able to serve its cached responses.
        runtimeCaching: [
          {
            // Quran.com per-ayah & full-surah audio (verses.quran.com,
            // mirrors.quranicaudio.com, download.quranicaudio.com).
            //
            // IMPORTANT: We intentionally use NetworkOnly here so that
            // listening to audio NEVER silently fills the user's storage.
            // Surahs only get cached for offline use when the user
            // explicitly taps Download in Settings → Audio, which writes
            // to the `quran-audio-v1` cache via `cache.put()` directly
            // (see `downloadSurahAudio` in `lib/audioOfflineCache.ts`).
            // The SW still serves any cached entries that are present
            // because `cache.match()` runs before this network fetch in
            // the browser's HTTP layer for cached opaque/200 responses.
            urlPattern: ({ url }) =>
              (url.host === "verses.quran.com" ||
                url.host === "mirrors.quranicaudio.com" ||
                url.host === "download.quranicaudio.com" ||
                url.host === "everyayah.com") &&
              url.pathname.endsWith(".mp3"),
            handler: "NetworkOnly",
          },
          {
            // QCF V4 tajweed page fonts. Long-term, no expiry.
            urlPattern: ({ url }) =>
              url.host === "verses.quran.foundation" &&
              url.pathname.includes("/fonts/quran/hafs/v4/"),
            handler: "CacheFirst",
            options: {
              cacheName: "tajweed-fonts-v1",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/api\.alquran\.cloud\/v1\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "quran-api-cache",
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/api\.quran\.com\/api\/v4\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "quran-info-cache",
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // HiIAmMoot tajweed mushaf page PNGs (604 immutable images).
            // CacheFirst so viewed pages persist and the explicit
            // Settings → Mushaf pages download (which writes straight into
            // `mushaf-pages-v1`) makes page swipes instant and offline-safe.
            urlPattern: ({ url }) =>
              ((url.host === 'raw.githubusercontent.com' &&
                url.pathname.includes('/quran-android-tajweed-page-provider/')) ||
                (url.host.endsWith('.r2.dev') && url.pathname.startsWith('/mushaf/'))) &&
              url.pathname.endsWith('.png'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'mushaf-pages-v1',
              expiration: { maxEntries: 700, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Noorani Qa'idah recitation clips (Quran.com word-by-word audio).
            // CacheFirst, shared with the explicit Qa'idah audio download so
            // the whole course works offline.
            urlPattern: ({ url }) =>
              url.host === 'audio.qurancdn.com' && url.pathname.startsWith('/wbw/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'noorani-audio-v3',
              expiration: { maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200, 206] },
              rangeRequests: true,
            },
          },

          {
            // Fawaz Ahmed translation editions (raw GitHub + jsDelivr mirror)
            // and KFGQPC dataset JSON. Whole-edition files are large but we
            // only fetch each one once and reuse it across all surahs.
            urlPattern: ({ url }) =>
              (url.host === "raw.githubusercontent.com" ||
                url.host === "cdn.jsdelivr.net") &&
              (url.pathname.includes("/fawazahmed0/quran-api") ||
                url.pathname.includes("/quran-data-kfgqpc")),
            handler: "CacheFirst",
            options: {
              cacheName: "quran-translations-v1",
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // quranapi.pages.dev — surah info + fallback translations.
            urlPattern: /^https:\/\/quranapi\.pages\.dev\/api\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "quran-info-fallback-v1",
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // KFGQPC Hafs Uthmani primary font + sunnah.com Naskh fonts.
            urlPattern: ({ url }) =>
              (url.host === "verses.quran.foundation" &&
                url.pathname.includes("/fonts/quran/hafs/uthmanic_hafs/")) ||
              (url.host === "sunnah.com" && url.pathname.includes("/css/fonts/")),
            handler: "CacheFirst",
            options: {
              cacheName: "quran-fonts-v1",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Word-by-word audio (per-word recitations from QuranCDN).
            urlPattern: ({ url }) =>
              url.host === "audio.qurancdn.com" && url.pathname.endsWith(".mp3"),
            handler: "CacheFirst",
            options: {
              cacheName: "wbw-audio-v1",
              expiration: {
                maxEntries: 2000,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Lovable-hosted static assets (e.g. the Markaz al-Furqan
            // Qa'idah PDF). Immutable URLs, so cache them permanently the
            // first time the learner opens or downloads the book.
            urlPattern: ({ url }) =>
              url.pathname.startsWith("/__l5e/assets-v1/"),
            handler: "CacheFirst",
            options: {
              cacheName: "lovable-assets-v1",
              rangeRequests: true,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: { statuses: [0, 200, 206] },
            },
          },
          {
            // Avatar images. Bundled presets live under /assets/ with
            // content-hashed, immutable names; uploaded avatars come from
            // the backend storage bucket. Both are cached persistently so
            // Friends, leaderboards and leagues paint faces instantly on
            // every subsequent open (survives reloads and app restarts).
            urlPattern: ({ url, request }) =>
              (request.destination === "image" ||
                /\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(url.pathname)) &&
              (url.pathname.startsWith("/assets/") ||
                url.pathname.includes("/storage/v1/object/public/")),
            handler: "CacheFirst",
            options: {
              cacheName: "avatar-images-v1",
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 180,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),

  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
