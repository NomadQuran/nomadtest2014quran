import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Tab / route transition wrapper.
 *
 * Design notes:
 * - The animating wrapper gets an opaque `background: hsl(var(--background))`
 *   while the animation runs, so descendant `backdrop-filter` cards blur
 *   against a real surface instead of looking transparent mid-animation.
 * - As soon as the animation ends we strip the class entirely, removing the
 *   transform/opacity stacking context so frosted cards behave normally.
 * - Direction comes from `location.state.swipeDir` (set by BottomNav / swipes).
 */
const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const dir = (location.state as { swipeDir?: "back" | "forward" } | null)?.swipeDir;
  const [animating, setAnimating] = useState(true);
  const key = location.pathname;
  const prevKey = useRef(key);

  useEffect(() => {
    if (prevKey.current !== key) {
      prevKey.current = key;
    }
    setAnimating(true);
    const id = window.setTimeout(() => setAnimating(false), 280);
    return () => window.clearTimeout(id);
  }, [key]);

  return (
    <div
      className={
        animating
          ? dir === "back"
            ? "page-anim page-anim-back"
            : dir === "forward"
              ? "page-anim page-anim-forward"
              : "page-anim page-anim-fade"
          : undefined
      }
      onAnimationEnd={() => setAnimating(false)}
    >
      {children}
    </div>
  );
};

export default PageTransition;
