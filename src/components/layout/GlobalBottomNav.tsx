import React, { useEffect, useState } from 'react';
import { useLocation } from '@/lib/router-compat';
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
 * - Shown only on the top-level tab routes: /, /learn, /friends, /progress, /settings.
 * - Hidden on every other route (auth, halaqa, surah, admin, noorani, etc.).
 * - Hidden when any page sets `document.body.dataset.hideBottomNav = "1"`
 *   (used by Learn page courses / practice sessions for immersive mode).
 */
/** Routes that are top-level “main” tabs and should keep the bottom nav visible.
 *  All other routes (sub-pages, immersive views, admin tools, etc.) hide it.
 */
const MAIN_PATHS = ['/', '/learn', '/friends', '/progress', '/settings'];

const GlobalBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const [hiddenByFlag, setHiddenByFlag] = useState(
    typeof document !== 'undefined' && document.body.dataset["hideBottomNav"] === '1'
  );

  useEffect(() => {
    const update = () => setHiddenByFlag(document.body.dataset["hideBottomNav"] === '1');
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-hide-bottom-nav'] });
    return () => observer.disconnect();
  }, []);

  if (hiddenByFlag) return null;
  if (!MAIN_PATHS.includes(pathname)) return null;
  return <BottomNav />;
};

export default GlobalBottomNav;
