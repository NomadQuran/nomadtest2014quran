import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { triggerHaptic } from './useHapticFeedback';

/**
 * Horizontal swipe navigation between the 5 main tabs.
 * Order matches the BottomNav: Quran (/) → Learn → Friends → Progress → Settings.
 *
 * Swipe LEFT  → next tab (forward)
 * Swipe RIGHT → previous tab (back)
 *
 * Reuses the existing PageTransition system: navigating with `navigate(path)`
 * pushes a new history entry, so the iOS-style slide-in animation triggers
 * automatically. We do NOT use `navigate(-1)` for back swipes because the
 * previous history entry might not be a sibling tab.
 */
const TAB_ORDER = ['/', '/learn', '/friends', '/progress', '/settings'];

const SWIPE_THRESHOLD = 60;        // px — minimum horizontal distance
const SWIPE_MAX_OFF_AXIS = 50;     // px — vertical drift tolerance
const SWIPE_MAX_DURATION = 500;    // ms — must be a flick, not a slow drag
const EDGE_IGNORE = 20;            // px — ignore edge swipes (browser back)

export const useTabSwipeNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const startRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    const currentIdx = TAB_ORDER.indexOf(location.pathname);
    if (currentIdx === -1) return; // not on a main tab

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        startRef.current = null;
        return;
      }
      const t = e.touches[0];
      // Ignore swipes that start near the screen edge (iOS back gesture conflict)
      if (t.clientX < EDGE_IGNORE || t.clientX > window.innerWidth - EDGE_IGNORE) {
        startRef.current = null;
        return;
      }
      // Don't intercept swipes inside scrollable horizontal regions
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-swipe-nav], [role="dialog"], [role="slider"], input, textarea, .embla, .swiper')) {
        startRef.current = null;
        return;
      }
      startRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;

      // Disable swipe nav whenever the bottom nav isn't visible (e.g. focus/immersive modes)
      const navEl = document.querySelector('[data-bottom-nav]') as HTMLElement | null;
      if (!navEl || navEl.offsetParent === null) return;

      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const dt = Date.now() - start.t;

      if (dt > SWIPE_MAX_DURATION) return;
      if (Math.abs(dy) > SWIPE_MAX_OFF_AXIS) return;
      if (Math.abs(dx) < SWIPE_THRESHOLD) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return; // must be clearly horizontal

      if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
        // swipe left → next tab (forward animation)
        triggerHaptic('light');
        navigate(TAB_ORDER[currentIdx + 1], { state: { swipeDir: 'forward' } });
      } else if (dx > 0 && currentIdx > 0) {
        // swipe right → previous tab (back animation)
        triggerHaptic('light');
        navigate(TAB_ORDER[currentIdx - 1], { state: { swipeDir: 'back' } });
      }
    };
      if (Math.abs(dy) > SWIPE_MAX_OFF_AXIS) return;
      if (Math.abs(dx) < SWIPE_THRESHOLD) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return; // must be clearly horizontal

      if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
        // swipe left → next tab (forward animation)
        navigate(TAB_ORDER[currentIdx + 1], { state: { swipeDir: 'forward' } });
      } else if (dx > 0 && currentIdx > 0) {
        // swipe right → previous tab (back animation)
        navigate(TAB_ORDER[currentIdx - 1], { state: { swipeDir: 'back' } });
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [location.pathname, navigate]);
};
