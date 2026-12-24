import { useEffect } from "react";
import { useLocation } from "@/lib/router-compat";

const SCROLL_RESTORE_KEY = 'home-scroll-position';

export const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname === '/') {
      // Restore saved scroll position for home page
      const saved = sessionStorage.getItem(SCROLL_RESTORE_KEY);
      if (saved) {
        const pos = parseInt(saved, 10);
        // Retry scroll restore to handle virtualized lists that need time to render
        const tryRestore = (attempts: number) => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: pos, left: 0, behavior: "instant" });
            // If we haven't scrolled close enough and have retries left, try again
            if (attempts > 0 && Math.abs(window.scrollY - pos) > 50) {
              setTimeout(() => tryRestore(attempts - 1), 50);
            }
          });
        };
        tryRestore(5);
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
};
