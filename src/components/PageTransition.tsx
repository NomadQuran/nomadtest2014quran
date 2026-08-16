import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Route / tab transition wrapper.
 *
 * Deliberately minimal: a single short opacity fade on route change. No
 * transforms, no hold frames, no direction — a transformed wrapper becomes a
 * backdrop root, which made frosted cards read as flat for a frame and caused
 * the jarring pop-in on tab switches.
 */
const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const key = location.pathname;
  const [fading, setFading] = useState(true);

  useEffect(() => {
    setFading(true);
  }, [key]);

  return (
    <div className={fading ? "page-fade" : undefined} onAnimationEnd={() => setFading(false)}>
      {children}
    </div>
  );
};

export default PageTransition;
