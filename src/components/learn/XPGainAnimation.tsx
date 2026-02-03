import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface XPGainAnimationProps {
  xp: number;
  show: boolean;
  streak?: number;
  onComplete: () => void;
}

const XPGainAnimation: React.FC<XPGainAnimationProps> = ({ xp, show, streak = 0, onComplete }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);

      const timer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 1500); // Shorter duration
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  const handleDismiss = () => {
    setVisible(false);
    onComplete();
  };

  if (!visible) return null;

  const hasBonus = streak >= 2;

  return (
    <div 
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
      onClick={handleDismiss}
    >
      {/* Compact XP pill */}
      <div className="animate-bounce-up">
        <div className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full shadow-lg cursor-pointer",
          hasBonus 
            ? "bg-gradient-to-r from-gold to-amber-400" 
            : "bg-gradient-to-r from-primary to-primary/80"
        )}>
          <Zap className="w-5 h-5 text-white fill-white" />
          <span className="text-xl font-bold text-white">
            +{xp} XP
          </span>
          {hasBonus && (
            <span className="text-xs text-white/80 font-medium">
              🔥 {streak}x
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default XPGainAnimation;
