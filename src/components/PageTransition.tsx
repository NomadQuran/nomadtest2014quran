import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * iOS-style horizontal page transition.
 *
 * IMPORTANT: A wrapping element with `transform` creates a new containing
 * block, which breaks `position: fixed` children (background layer, bottom
 * nav). To avoid this, we only apply the transform DURING the animation,
 * then switch the wrapper to `display: contents` so it disappears from the
 * layout/stacking tree entirely.
 */
const ANIM_MS = 320;

const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const lastIdxRef = useRef<number | null>(null);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [animating, setAnimating] = useState(false);
  const [animKey, setAnimKey] = useState(location.key);

  useEffect(() => {
    const state = (window.history.state ?? {}) as { idx?: number; usr?: { swipeDir?: 'forward' | 'back' } };
    const currentIdx = typeof state.idx === "number" ? state.idx : 0;
    const swipeDir = state.usr?.swipeDir;

    if (lastIdxRef.current === null) {
      lastIdxRef.current = currentIdx;
      return;
    }

    // Prefer explicit swipe-direction hint when present (sibling-tab navigation),
    // otherwise infer from history index (browser back/forward).
    const dir: "forward" | "back" =
      swipeDir ?? (currentIdx < lastIdxRef.current ? "back" : "forward");
    setDirection(dir);
    lastIdxRef.current = currentIdx;
    setAnimKey(location.key);
    setAnimating(true);
    document.body.dataset.pageAnimating = "1";
    const t = setTimeout(() => {
      setAnimating(false);
      delete document.body.dataset.pageAnimating;
    }, ANIM_MS + 20);
    return () => clearTimeout(t);
  }, [location.key]);

  // Once the animation is done, render as `display: contents` so this
  // wrapper does NOT create a containing block / stacking context. This
  // keeps `position: fixed` children (BackgroundLayer, BottomNav) anchored
  // to the viewport and preserves the original layout.
  if (!animating) {
    return <div style={{ display: "contents" }}>{children}</div>;
  }

  return (
    <div
      key={animKey}
      className={`page-transition ${direction === "back" ? "enter-back" : "enter-forward"}`}
    >
      {children}
    </div>
  );
};

export default PageTransition;
