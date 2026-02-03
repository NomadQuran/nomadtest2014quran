import React, { useEffect, useState } from 'react';
import { Flame, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ComboIndicatorProps {
  streak: number;
  className?: string;
}

const ComboIndicator: React.FC<ComboIndicatorProps> = ({ streak, className }) => {
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    if (streak > 0) {
      setAnimate(true);
      const timer = setTimeout(() => setAnimate(false), 300);
      return () => clearTimeout(timer);
    }
  }, [streak]);

  if (streak < 2) return null;

  const getComboLevel = () => {
    if (streak >= 20) return { label: 'LEGENDARY', color: 'from-purple-500 via-pink-500 to-red-500', icon: '🔥' };
    if (streak >= 15) return { label: 'UNSTOPPABLE', color: 'from-red-500 to-orange-500', icon: '⚡' };
    if (streak >= 10) return { label: 'ON FIRE', color: 'from-orange-500 to-yellow-500', icon: '🔥' };
    if (streak >= 5) return { label: 'COMBO', color: 'from-yellow-500 to-amber-500', icon: '✨' };
    return { label: 'NICE', color: 'from-primary to-primary/70', icon: '👍' };
  };

  const combo = getComboLevel();
  const multiplier = Math.min(1 + (streak - 1) * 0.2, 3).toFixed(1);

  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r shadow-lg",
          combo.color,
          animate && "animate-combo-pulse"
        )}
      >
        <span className="text-lg">{combo.icon}</span>
        <div className="text-white font-bold">
          <span className="text-sm">{combo.label}</span>
          <span className="text-lg ml-2">x{streak}</span>
        </div>
      </div>
      
      {/* Multiplier badge */}
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
        <Zap className="w-3 h-3 text-gold" />
        <span>{multiplier}x XP Bonus</span>
      </div>
    </div>
  );
};

export default ComboIndicator;
