import React, { useEffect, useState } from 'react';
import { Achievement, getTierColor } from '@/data/achievements';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

interface AchievementUnlockedProps {
  achievement: Achievement;
  onClose: () => void;
}

const AchievementUnlocked: React.FC<AchievementUnlockedProps> = ({
  achievement,
  onClose,
}) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 300);
    }, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const tierGradient = getTierColor(achievement.tier);

  return (
    <div className={cn(
      "fixed inset-0 z-50 flex items-center justify-center bg-black/60 transition-opacity duration-300",
      visible ? "opacity-100" : "opacity-0"
    )}>
      <div className={cn(
        "relative bg-card rounded-3xl p-8 max-w-sm mx-4 text-center shadow-2xl transition-all duration-500",
        visible ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
      )}>
        <button
          onClick={() => { setVisible(false); setTimeout(onClose, 300); }}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4">
          <span className="text-sm font-medium text-primary uppercase tracking-wider">
            Achievement Unlocked!
          </span>
        </div>

        <div className={cn(
          "w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce",
          `bg-gradient-to-br ${tierGradient} shadow-lg`
        )}>
          <span className="text-5xl drop-shadow-md">{achievement.icon}</span>
        </div>

        <h2 className="text-2xl font-bold text-foreground mb-2">
          {achievement.name}
        </h2>
        <p className="text-muted-foreground">
          {achievement.description}
        </p>

        <div className="mt-4 inline-block">
          <span className={cn(
            "px-3 py-1 rounded-full text-xs font-medium capitalize",
            achievement.tier === 'bronze' && "bg-amber-100 text-amber-800",
            achievement.tier === 'silver' && "bg-slate-100 text-slate-700",
            achievement.tier === 'gold' && "bg-yellow-100 text-yellow-800",
            achievement.tier === 'platinum' && "bg-cyan-100 text-cyan-800",
            achievement.tier === 'diamond' && "bg-fuchsia-100 text-fuchsia-800",
          )}>
            {achievement.tier}
          </span>
        </div>
      </div>
    </div>
  );
};

export default AchievementUnlocked;
