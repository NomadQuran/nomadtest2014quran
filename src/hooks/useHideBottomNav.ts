import { useEffect } from 'react';

/**
 * Hides the global bottom nav while `active` is true (e.g. an open dialog),
 * restoring whatever value the flag had before.
 */
export const useHideBottomNav = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.dataset["hideBottomNav"];
    document.body.dataset["hideBottomNav"] = '1';
    return () => {
      if (prev === undefined) delete document.body.dataset["hideBottomNav"];
      else document.body.dataset["hideBottomNav"] = prev;
    };
  }, [active]);
};
