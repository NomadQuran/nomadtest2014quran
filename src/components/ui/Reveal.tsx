import React from 'react';
import { cn } from '@/lib/utils';
import { useRevealOnScroll } from '@/hooks/useRevealOnScroll';

interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Delay in ms before the fade-in starts (capped at ~400ms for staggers) */
  delay?: number;
  as?: 'div' | 'li' | 'section' | 'article';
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
  as: Tag = 'div',
  ...rest
}) => {
  const { ref, visible } = useRevealOnScroll<HTMLDivElement>();
  const cappedDelay = Math.min(Math.max(delay, 0), 400);
  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn('reveal-on-scroll', visible && 'is-visible', className)}
      style={{ transitionDelay: cappedDelay ? `${cappedDelay}ms` : undefined, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export default Reveal;
