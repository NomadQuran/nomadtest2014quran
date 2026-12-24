import React from "react";
import { useLocation } from "@/lib/router-compat";

/**
 * Route / tab transition wrapper.
 *
 * No animation — pages appear instantly on route change.
 */
const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  return <div key={location.pathname}>{children}</div>;
};

export default PageTransition;
