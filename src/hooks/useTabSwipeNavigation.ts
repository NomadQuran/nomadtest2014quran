import { useEffect, useRef, startTransition } from 'react';
import { useNavigate, useLocation } from '@/lib/router-compat';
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
const TAB_ORDER = ['/', '/learn', '/friends', '/progress', '/settings'] as const;
type TabPath = typeof TAB_ORDER[number];

interface SwipeThresholds {
  /** Minimum horizontal distance in px to trigger navigation. */
  distance: number;
  /** Maximum gesture duration in ms (must be a flick, not a slow drag). */
  duration: number;
  /** Maximum vertical drift in px before the gesture is rejected. */
  offAxis: number;
  /** Horizontal/vertical ratio — gesture must be this much more horizontal than vertical. */
  ratio: number;
}

// Shared baseline — every tab uses these unless overridden, so navigation feels identical.
const DEFAULT_THRESHOLDS: SwipeThresholds = {
  distance: 60,
  duration: 500,
  offAxis: 50,
  ratio: 1.5,
};

// Per-tab overrides. Keep all tabs on the defaults for consistent behavior;
// individual tabs can be tuned here without affecting the others.
const TAB_THRESHOLDS: Record<TabPath, SwipeThresholds> = {
  '/':         { ...DEFAULT_THRESHOLDS },
  '/learn':    { ...DEFAULT_THRESHOLDS },
  '/friends':  { ...DEFAULT_THRESHOLDS },
  '/progress': { ...DEFAULT_THRESHOLDS },
  '/settings': { ...DEFAULT_THRESHOLDS },
};

const EDGE_IGNORE = 20; // px — ignore edge swipes (browser back gesture conflict)

export const useTabSwipeNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const startRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    const currentIdx = TAB_ORDER.indexOf(location.pathname as TabPath);
    if (currentIdx === -1) return; // not on a main tab
    const thresholds = TAB_THRESHOLDS[location.pathname as TabPath];

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        startRef.current = null;
        return;
      }
      const t = e.touches[0];
      // Ignore swipes that start near the screen edge (iOS back gesture conflict)
      if (t!.clientX < EDGE_IGNORE || t!.clientX > window.innerWidth - EDGE_IGNORE) {
        startRef.current = null;
        return;
      }
      // Don't intercept swipes inside scrollable horizontal regions
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-swipe-nav], [role="dialog"], [role="slider"], input, textarea, .embla, .swiper')) {
        startRef.current = null;
        return;
      }
      startRef.current = { x: t!.clientX, y: t!.clientY, t: Date.now() };
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;

      // Disable swipe nav whenever the bottom nav isn't visible (e.g. focus/immersive modes).
      // NOTE: offsetParent is always null for position:fixed elements — use getBoundingClientRect instead.
      const navEl = document.querySelector('[data-bottom-nav]') as HTMLElement | null;
      if (!navEl) return;
      const rect = navEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const touch = e.changedTouches[0];
      const dx = touch!.clientX - start.x;
      const dy = touch!.clientY - start.y;
      const dt = Date.now() - start.t;

      if (dt > thresholds.duration) return;
      if (Math.abs(dy) > thresholds.offAxis) return;
      if (Math.abs(dx) < thresholds.distance) return;
      if (Math.abs(dx) < Math.abs(dy) * thresholds.ratio) return; // must be clearly horizontal

      if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
        // swipe left → next tab (forward animation)
        triggerHaptic('light');
        // startTransition keeps the current page on screen while the next
        // route's lazy chunk resolves, instead of flashing the Suspense
        // fallback (which read as the page "popping out and back in").
        startTransition(() => {
          navigate(TAB_ORDER[currentIdx + 1]!, { state: { swipeDir: 'forward' } });
        });
      } else if (dx > 0 && currentIdx > 0) {
        // swipe right → previous tab (back animation)
        triggerHaptic('light');
        startTransition(() => {
          navigate(TAB_ORDER[currentIdx - 1]!, { state: { swipeDir: 'back' } });
        });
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
