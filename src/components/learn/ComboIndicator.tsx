import React from 'react';
import { Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ComboIndicatorProps {
  streak: number;
  className?: string | undefined;
}

/** Quiet inline counter for consecutive correct answers. */
const ComboIndicator: React.FC<ComboIndicatorProps> = ({ streak, className }) => {
  if (streak < 2) return null;
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background/30 border border-border/40 text-[11px] font-medium text-muted-foreground',
        className
      )}
    >
      <Flame className="w-3 h-3 text-primary" />
      <span className="tabular-nums">{streak} in a Row</span>
    </div>
  );
};

export default ComboIndicator;
