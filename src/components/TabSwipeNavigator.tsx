import { useTabSwipeNavigation } from '@/hooks/useTabSwipeNavigation';

/** Mounts the global swipe-to-navigate listener for the 5 main tabs. */
const TabSwipeNavigator = () => {
  useTabSwipeNavigation();
  return null;
};

export default TabSwipeNavigator;
