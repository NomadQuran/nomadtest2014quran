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

// Unregister service workers in iframe/preview contexts to prevent stale caches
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
}

createRoot(document.getElementById("root")!).render(<App />);
