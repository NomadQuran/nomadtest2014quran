import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LevelUpCelebrationProps {
  level: number;
  show: boolean;
  onComplete: () => void;
}

/** Small, non-blocking pill that fades in and out on its own. */
const LevelUpCelebration: React.FC<LevelUpCelebrationProps> = ({ level, show, onComplete }) => {
  const [mounted, setMounted] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (show) {
      setMounted(true);
      setFading(false);
      const fade = setTimeout(() => setFading(true), 2000);
      const done = setTimeout(() => { setMounted(false); onComplete(); }, 2500);
      return () => { clearTimeout(fade); clearTimeout(done); };
    }
  return undefined;
}, [show, onComplete]);

  if (!mounted) return null;

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div
        className={cn(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-full card-frosted text-xs font-medium text-foreground shadow-soft transition-opacity duration-500 animate-fade-in',
          fading ? 'opacity-0' : 'opacity-100'
        )}
      >
        <Star className="w-3.5 h-3.5 text-primary fill-primary" />
        <span>Level {level}</span>
      </div>
    </div>
  );
};

export default LevelUpCelebration;
