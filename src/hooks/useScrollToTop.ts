/**
 * Scrolls to top of both the window and any fixed overlay containers.
 * Use this in courses/lessons that render as fixed overlays with overflow-y-auto.
 */
export const scrollToTopAll = () => {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  // Also scroll fixed overlay containers and their scrollable children
  requestAnimationFrame(() => {
    const containers = document.querySelectorAll('.fixed.inset-0');
    containers.forEach(el => {
      el.scrollTop = 0;
      // Scroll any nested scrollable containers to top as well
      const scrollables = el.querySelectorAll('.overflow-y-auto, .overflow-auto');
      scrollables.forEach(child => { child.scrollTop = 0; });
    });
  });
};
