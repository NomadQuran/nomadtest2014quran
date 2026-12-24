import { useState, useEffect, useRef, useCallback, useMemo } from 'react';

/**
 * Lightweight virtualization hook for variable-height items.
 * Only renders items that are visible in the viewport (plus overscan).
 * Falls back to rendering all items when count is below threshold.
 */
export function useVirtualizedList({
  itemCount,
  estimatedItemHeight = 300,
  overscan = 3,
  threshold = 50,
  enabled = true,
}: {
  itemCount: number;
  estimatedItemHeight?: number | undefined;
  overscan?: number | undefined;
  threshold?: number | undefined;
  enabled?: boolean | undefined;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: Math.min(20, itemCount) });
  
  const shouldVirtualize = enabled && itemCount > threshold;

  const updateVisibleRange = useCallback(() => {
    if (!shouldVirtualize || !containerRef.current) return;

    const scrollTop = window.scrollY;
    const viewportHeight = window.innerHeight;
    const containerTop = containerRef.current.offsetTop;

    // Calculate which items are visible, snapped to blocks so the rendered
    // window only changes every few rows instead of on every scroll frame
    // (Safari/iOS repaints the whole translucent list on each change).
    const BLOCK = 5;
    const relativeScrollTop = Math.max(0, scrollTop - containerTop);
    const rawStart = Math.floor(relativeScrollTop / estimatedItemHeight) - overscan;
    const startIndex = Math.max(0, Math.floor(rawStart / BLOCK) * BLOCK);
    const visibleCount = Math.ceil(viewportHeight / estimatedItemHeight) + overscan * 2 + BLOCK;
    const endIndex = Math.min(itemCount, startIndex + visibleCount);

    setVisibleRange(prev => {
      if (prev.start === startIndex && prev.end === endIndex) return prev;
      return { start: startIndex, end: endIndex };
    });
  }, [shouldVirtualize, itemCount, estimatedItemHeight, overscan]);


  useEffect(() => {
    if (!shouldVirtualize) {
      setVisibleRange({ start: 0, end: itemCount });
      return;
    }
    
    updateVisibleRange();
    
    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        updateVisibleRange();
        rafId = null;
      });
    };
    
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [shouldVirtualize, itemCount, updateVisibleRange]);

  const spacerTopHeight = shouldVirtualize ? visibleRange.start * estimatedItemHeight : 0;
  const spacerBottomHeight = shouldVirtualize 
    ? Math.max(0, (itemCount - visibleRange.end) * estimatedItemHeight) 
    : 0;

  return {
    containerRef,
    visibleRange,
    shouldVirtualize,
    spacerTopHeight,
    spacerBottomHeight,
    /** Call this after scrolling programmatically to update visible range */
    refresh: updateVisibleRange,
  };
}
