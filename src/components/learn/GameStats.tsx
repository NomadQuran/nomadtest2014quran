import React, { useEffect, useState, useRef } from 'react';
import { Flame, Zap, Target, Star, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GameStatsProps {
  streak: number;
  xp: number;
  accuracy: number;
  level: number;
  className?: string | undefined;
}

// Animated number counter
const AnimatedNumber: React.FC<{ value: number; duration?: number | undefined }> = ({ value, duration = 500 }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValue = useRef(value);

  useEffect(() => {
    if (previousValue.current === value) return;

    const startValue = previousValue.current;
    const endValue = value;
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      const current = Math.round(startValue + (endValue - startValue) * easeOutQuart);
      
      setDisplayValue(current);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
    previousValue.current = value;
  }, [value, duration]);

  return <>{displayValue}</>;
};

const GameStats: React.FC<GameStatsProps> = ({
  streak,
  xp,
  accuracy,
  level,
  className,
}) => {
  const [streakBounce, setStreakBounce] = useState(false);
  const prevStreak = useRef(streak);

  useEffect(() => {
    if (streak > prevStreak.current) {
      setStreakBounce(true);
      const timer = setTimeout(() => setStreakBounce(false), 300);
      prevStreak.current = streak;
      return () => clearTimeout(timer);
    }
    prevStreak.current = streak;
  return undefined;
}, [streak]);

  const getStreakColor = () => {
    if (streak >= 10) return 'bg-gradient-to-r from-red-500 to-orange-500 text-white';
    if (streak >= 5) return 'bg-gradient-to-r from-orange-500 to-yellow-500 text-white';
    if (streak > 0) return 'bg-orange-500/10 text-orange-500';
    return 'bg-muted text-muted-foreground';
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* Streak - with animation */}
      <div 
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all duration-300",
          getStreakColor(),
          streakBounce && "animate-combo-pulse"
        )}
      >
        <Flame className={cn(
          "w-4 h-4",
          streak > 0 && "animate-glow-pulse",
          streak >= 5 && "fill-current"
        )} />
        <span className="text-sm font-bold">
          <AnimatedNumber value={streak} />
        </span>
      </div>

      {/* XP */}
      <div className="flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-full">
        <Zap className="w-4 h-4" />
        <span className="text-sm font-bold">
          <AnimatedNumber value={xp} duration={800} />
        </span>
      </div>

      {/* Accuracy */}
      <div className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-full",
        accuracy >= 80 ? "bg-emerald-500/10 text-emerald-600" :
        accuracy >= 60 ? "bg-gold/10 text-gold" :
        "bg-muted text-muted-foreground"
      )}>
        <Target className="w-4 h-4" />
        <span className="text-sm font-bold">
          <AnimatedNumber value={accuracy} />%
        </span>
      </div>

      {/* Level */}
      <div className="flex items-center gap-1.5 bg-purple-500/10 text-purple-500 px-3 py-1.5 rounded-full">
        <Star className={cn("w-4 h-4", level > 1 && "fill-current")} />
        <span className="text-sm font-bold">{level}</span>
      </div>
    </div>
  );
};

export default GameStats;
