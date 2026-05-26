import React from "react";

/**
 * No-op wrapper. We previously animated tab transitions (slide or fade),
 * but any wrapper-level transform/opacity creates a new stacking context
 * that isolates descendant `backdrop-filter` from the real page background.
 * That caused frosted cards to look transparent mid-animation and "pop"
 * frosted at the end. Rendering children directly avoids the issue
 * entirely and keeps every card continuously frosted.
 */
const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>{children}</>
);

export default PageTransition;
