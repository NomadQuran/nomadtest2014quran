import React from 'react';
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
 * viewport and perfectly stable across navigations.
 *
 * Hidden on routes where the bottom nav shouldn't appear (auth, halaqa
 * sessions, surah pages — surah keeps its own header/focus modes).
 */
const HIDDEN_PREFIXES = ['/auth', '/halaqa', '/surah'];

const GlobalBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return <BottomNav />;
};

export default GlobalBottomNav;
