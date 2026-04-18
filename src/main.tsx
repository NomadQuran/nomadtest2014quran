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

// In the Lovable preview/editor (iframe), always unregister service workers
// so cached builds never mask live code changes. In production, let
// vite-plugin-pwa manage updates normally — it only prompts when the
// built service worker file actually changes (a real publish).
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

if (isPreviewHost || isInIframe) {
  navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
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
