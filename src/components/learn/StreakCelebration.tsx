import React, { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StreakCelebrationProps {
  streak: number;
  show: boolean;
  onComplete: () => void;
}

/** Small, non-blocking pill that fades in and out on its own. */
const StreakCelebration: React.FC<StreakCelebrationProps> = ({ streak, show, onComplete }) => {
  const [mounted, setMounted] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (show && streak > 0 && streak % 5 === 0) {
      setMounted(true);
      setFading(false);
      const fade = setTimeout(() => setFading(true), 2000);
      const done = setTimeout(() => { setMounted(false); onComplete(); }, 2500);
      return () => { clearTimeout(fade); clearTimeout(done); };
    }
  return undefined;
}, [show, streak, onComplete]);

  if (!mounted) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div
        className={cn(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-full card-frosted text-xs font-medium text-foreground shadow-soft transition-opacity duration-500 animate-fade-in',
          fading ? 'opacity-0' : 'opacity-100'
        )}
      >
        <Flame className="w-3.5 h-3.5 text-primary" />
        <span className="tabular-nums">{streak} in a Row</span>
      </div>
    </div>
  );
};

export default StreakCelebration;
