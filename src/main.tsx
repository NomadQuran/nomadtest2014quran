import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { preloadKfgqpcData } from "./lib/kfgqpcData";

// Pre-load KFGQPC Arabic text dataset for faster first surah load
preloadKfgqpcData();

// Clean up legacy WBW data from localStorage (now stored in IndexedDB)
try {
  for (let i = 1; i <= 114; i++) {
    localStorage.removeItem(`offline_wbw_${i}`);
  }
} catch {}

// Force clear stale service workers and caches
const APP_VERSION = '2026041601';
const STORED_VERSION_KEY = 'app-version';

const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
})();

const isPreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com");

const storedVersion = localStorage.getItem(STORED_VERSION_KEY);
const needsForceUpdate = storedVersion !== APP_VERSION;

if (isPreviewHost || isInIframe || needsForceUpdate) {
  navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
  if (needsForceUpdate && 'caches' in window) {
    // IMPORTANT: never wipe long-term offline caches on version bumps.
    // The audio cache (quran-audio-v1) and tajweed font cache
    // (tajweed-fonts-v1) hold user-downloaded content that must survive
    // every app update. Only clear app shell / build asset caches.
    const PRESERVE = (name: string) =>
      name.startsWith('quran-audio-') || name.startsWith('tajweed-fonts-');
    caches.keys().then((names) => {
      names.forEach((name) => {
        if (!PRESERVE(name)) caches.delete(name);
      });
    });
    localStorage.setItem(STORED_VERSION_KEY, APP_VERSION);
    // Only force reload if we're on the published site (not in editor)
    if (!isPreviewHost && !isInIframe && storedVersion) {
      window.location.reload();
    }
  }
  localStorage.setItem(STORED_VERSION_KEY, APP_VERSION);
} else if ('serviceWorker' in navigator) {
  // Register the offline-cache service worker (production / non-iframe only).
  // It caches tajweed fonts and reciter audio long-term so they survive
  // HTTP cache eviction and work fully offline.
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/tajweed-sw.js')
      .then(() => {
        // Once the SW controls the page, start auto-reconciling played
        // audio with the offline manifest so any surah the user listens
        // to all the way through shows up as "downloaded".
        import('./lib/audioOfflineCache').then(({ startAutoCacheReconciliation }) => {
          startAutoCacheReconciliation();
        });
      })
      .catch((err) => console.warn('SW registration failed:', err));
  });
}

createRoot(document.getElementById("root")!).render(<App />);
