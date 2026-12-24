import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface XPGainAnimationProps {
  xp: number;
  show: boolean;
  streak?: number | undefined;
  onComplete: () => void;
}

/** Tiny, non-blocking XP pill that fades away by itself. */
const XPGainAnimation: React.FC<XPGainAnimationProps> = ({ xp, show, onComplete }) => {
  const [mounted, setMounted] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (show) {
      setMounted(true);
      setFading(false);
      const fade = setTimeout(() => setFading(true), 1000);
      const done = setTimeout(() => { setMounted(false); onComplete(); }, 1400);
      return () => { clearTimeout(fade); clearTimeout(done); };
    }
  return undefined;
}, [show, onComplete]);

  if (!mounted) return null;

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div
        className={cn(
          'flex items-center gap-1 px-2.5 py-1 rounded-full card-frosted text-xs font-semibold text-foreground transition-opacity duration-400 animate-fade-in',
          fading ? 'opacity-0' : 'opacity-100'
        )}
      >
        <Zap className="w-3 h-3 text-primary fill-primary" />
        <span className="tabular-nums">+{xp} XP</span>
      </div>
    </div>
  );
};

export default XPGainAnimation;
