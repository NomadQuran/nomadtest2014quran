import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import BottomNav from './BottomNav';

/**
 * Renders BottomNav once at app root (outside the PageTransition wrapper).
 *
 * Why: PageTransition applies a `transform` to its wrapper during the slide
 * animation, which establishes a new containing block — making any
 * `position: fixed` child (including BottomNav) become positioned relative
 * to the wrapper. That caused the bottom nav to visibly slide / pop in and
 * out on every tab switch. Rendering it at app root keeps it pinned to the
 * viewport and stable across navigations.
 *
 * Visibility:
 * - Hidden on auth/halaqa/surah routes (those pages handle their own UX).
 * - Hidden when any page sets `document.body.dataset.hideBottomNav = "1"`
 *   (used by Learn page courses / practice sessions for immersive mode).
 */
const HIDDEN_PREFIXES = ['/auth', '/halaqa', '/surah'];

const GlobalBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const [hiddenByFlag, setHiddenByFlag] = useState(
    typeof document !== 'undefined' && document.body.dataset.hideBottomNav === '1'
  );

  useEffect(() => {
    const update = () => setHiddenByFlag(document.body.dataset.hideBottomNav === '1');
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-hide-bottom-nav'] });
    return () => observer.disconnect();
  }, []);

  if (hiddenByFlag) return null;
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return <BottomNav />;
};

export default GlobalBottomNav;
