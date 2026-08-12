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
  const key = location.pathname;
  const prevKey = useRef(key);
  // "hold" = mounted but not yet animating, so the first (expensive) layout of
  // the incoming page happens on its own frame. "run" = animation playing.
  const [phase, setPhase] = useState<"hold" | "run" | "done">("hold");

  // Heavy routes get an opacity-only animation: transforms on these subtrees
  // (hundreds of ayah cards / frosted surfaces) are what made them feel janky.
  // /learn hosts the course overlays, which run their own entrance animation.
  const heavy = key.startsWith("/surah") || key.startsWith("/learn");

  useEffect(() => {
    if (prevKey.current !== key) {
      prevKey.current = key;
    }
    // Heavy routes start fading immediately: the extra "hold" frames at
    // opacity 0 read as a blank flash when swapping between two heavy pages
    // (surah <-> course).
    if (heavy) {
      setPhase("run");
      const fb = window.setTimeout(() => setPhase("done"), 600);
      return () => window.clearTimeout(fb);
    }
    setPhase("hold");
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setPhase("run"));
    });
    const fallback = window.setTimeout(() => setPhase("done"), 600);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(fallback);
    };
  }, [key]);

  const animClass =
    phase === "done"
      ? undefined
      : phase === "hold"
        ? "page-anim page-anim-hold"
        : heavy
          ? "page-anim page-anim-soft"
          : dir === "back"
            ? "page-anim page-anim-back"
            : dir === "forward"
              ? "page-anim page-anim-forward"
              : "page-anim page-anim-fade";

  return (
    <div className={animClass} onAnimationEnd={() => setPhase("done")}>
      {children}
    </div>
  );
};


export default PageTransition;
