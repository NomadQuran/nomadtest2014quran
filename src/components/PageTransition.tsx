import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * iOS-style horizontal page transition.
 * - Forward navigation: new page slides in from the right.
 * - Back navigation: new page slides in from the left.
 *
 * Direction is inferred by tracking history.state.idx across location changes.
 */
const HISTORY_KEY = "__nav_idx_stack";

const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const lastIdxRef = useRef<number | null>(null);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [animKey, setAnimKey] = useState(location.key);

  useEffect(() => {
    const state = (window.history.state ?? {}) as { idx?: number };
    const currentIdx = typeof state.idx === "number" ? state.idx : 0;

    if (lastIdxRef.current === null) {
      lastIdxRef.current = currentIdx;
      return;
    }

    setDirection(currentIdx < lastIdxRef.current ? "back" : "forward");
    lastIdxRef.current = currentIdx;
    setAnimKey(location.key);
  }, [location.key]);

  return (
    <div
      key={animKey}
      className={`page-transition ${direction === "back" ? "enter-back" : "enter-forward"}`}
      style={{ minHeight: "100%" }}
    >
      {children}
    </div>
  );
};

export default PageTransition;
