import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import RootErrorBoundary from "./components/RootErrorBoundary";
import "./index.css";
import { preloadKfgqpcData } from "./lib/kfgqpcData";
// Eagerly apply persisted Surah + Learn theme variables before first paint
import "./lib/surahTheme";
import "./lib/learnStudioTheme";
import "./lib/friendsStudioTheme";
import "./lib/mainAppTheme";
import "./lib/componentOpacity";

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
  // Production: vite-plugin-pwa registers its own service worker (sw.js)
  // via PWAUpdatePrompt's useRegisterSW hook. That single SW handles app
  // shell, tajweed fonts, and reciter audio caching (see vite.config.ts
  // runtimeCaching). We must NOT register a second SW here — two SWs at
  // the same scope race for control and whichever loses can't serve its
  // cached responses, breaking offline audio.
  //
  // Migration: older builds registered a second SW at /tajweed-sw.js.
  // Unregister it on devices that still have it so the workbox SW can
  // claim control cleanly.
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => {
      const scriptUrl =
        r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '';
      if (scriptUrl.includes('tajweed-sw.js')) r.unregister();
    });
  }).catch(() => {});

  // Kick off the audio manifest reconciliation once the workbox SW is
  // controlling the page so any surah the user listens to fully flips
  // to "downloaded".
  navigator.serviceWorker.ready.then(() => {
    import('./lib/audioOfflineCache').then(({ startAutoCacheReconciliation }) => {
      startAutoCacheReconciliation();
    });
  }).catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
