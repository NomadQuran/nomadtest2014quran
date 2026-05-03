import React from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Lightweight CSS-only page transition.
 * Cross-fades + 6px lift on every route change. No exit animation
 * (matches Instagram / iOS feed-to-detail pattern).
 *
 * Skips animation on /surah/* (page already animates ayah cards) and
 * the immersive /halaqa/* surface, to avoid double motion.
 */
const SKIP_PREFIXES = ['/surah/', '/halaqa/'];

const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const skip = SKIP_PREFIXES.some((p) => location.pathname.startsWith(p));

  return (
    <div key={location.pathname} className={skip ? undefined : 'animate-page-enter'}>
      {children}
    </div>
  );
};

export default PageTransition;
