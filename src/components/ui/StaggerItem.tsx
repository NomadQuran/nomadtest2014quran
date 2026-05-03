import React from 'react';
import { cn } from '@/lib/utils';

interface StaggerItemProps extends React.HTMLAttributes<HTMLDivElement> {
  index: number;
  /** Per-item delay in ms (default 25) */
  step?: number;
  /** Cap delay (default 300ms) */
  maxDelay?: number;
  /** Items past this index render with no delay (default 12) */
  instantAfter?: number;
}

/**
 * Instagram-feed-style staggered fade-in for list items.
 * CSS-only; uses the `animate-fade-in-up` keyframe.
 */
const StaggerItem = React.forwardRef<HTMLDivElement, StaggerItemProps>(
  ({ index, step = 25, maxDelay = 300, instantAfter = 12, className, style, children, ...rest }, ref) => {
    const delay = index >= instantAfter ? 0 : Math.min(index * step, maxDelay);
    return (
      <div
        ref={ref}
        className={cn('animate-fade-in-up opacity-0', className)}
        style={{
          animationDelay: `${delay}ms`,
          animationFillMode: 'forwards',
          ...style,
        }}
        {...rest}
      >
        {children}
      </div>
    );
  }
);
StaggerItem.displayName = 'StaggerItem';

export default StaggerItem;
