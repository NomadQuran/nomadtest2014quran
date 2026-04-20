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
                url.host === "download.quranicaudio.com") &&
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
