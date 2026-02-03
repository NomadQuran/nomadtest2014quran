import { useCallback } from 'react';

type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error';

const hapticPatterns: Record<HapticStyle, number | number[]> = {
  light: 10,
  medium: 25,
  heavy: 50,
  success: [10, 50, 10],
  error: [50, 100, 50],
};

export const useHapticFeedback = () => {
  const trigger = useCallback((style: HapticStyle = 'light') => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(hapticPatterns[style]);
    }
  }, []);

  return { trigger };
};

// Standalone function for use outside of React components
export const triggerHaptic = (style: HapticStyle = 'light') => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(hapticPatterns[style]);
  }
};
