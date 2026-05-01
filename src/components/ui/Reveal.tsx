import React from 'react';
import { cn } from '@/lib/utils';
import { useRevealOnScroll } from '@/hooks/useRevealOnScroll';

interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Delay in ms before the fade-in starts (capped at ~400ms for staggers) */
  delay?: number;
}

/**
 * Lightweight wrapper that fades + lifts its children when scrolled into view.
 * Uses a single IntersectionObserver per instance and disconnects after reveal.
 */
const Reveal: React.FC<RevealProps> = ({
  children,
  delay = 0,
  className,
  style,
  ...rest
}) => {
  const { ref, visible } = useRevealOnScroll<HTMLDivElement>();
  const cappedDelay = Math.min(Math.max(delay, 0), 400);
  return (
    <div
      ref={ref}
      className={cn('reveal-on-scroll', visible && 'is-visible', className)}
      style={{ transitionDelay: cappedDelay ? `${cappedDelay}ms` : undefined, ...style }}
      {...rest}
    >
      {children}
    </div>
  );
};

export default Reveal;
