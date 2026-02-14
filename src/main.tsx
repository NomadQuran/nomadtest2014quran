import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Clean up legacy WBW data from localStorage (now stored in IndexedDB)
try {
  for (let i = 1; i <= 114; i++) {
    localStorage.removeItem(`offline_wbw_${i}`);
  }
} catch {}

createRoot(document.getElementById("root")!).render(<App />);
