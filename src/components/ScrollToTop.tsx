import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SCROLL_RESTORE_KEY = 'home-scroll-position';

export const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname === '/') {
      // Restore saved scroll position for home page
      const saved = sessionStorage.getItem(SCROLL_RESTORE_KEY);
      if (saved) {
        const pos = parseInt(saved, 10);
        // Use requestAnimationFrame to ensure DOM is ready
        requestAnimationFrame(() => {
          window.scrollTo({ top: pos, left: 0, behavior: "instant" });
        });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
};
