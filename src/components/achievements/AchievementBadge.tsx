import React from 'react';
import { Achievement, getTierColor, getTierBgColor } from '@/data/achievements';
import { cn } from '@/lib/utils';
import { Lock } from 'lucide-react';

interface AchievementBadgeProps {
  achievement: Achievement;
  unlocked: boolean;
  progress: number;
  size?: 'sm' | 'md' | 'lg' | undefined;
  showProgress?: boolean | undefined;
}

const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievement,
  unlocked,
  progress,
  size = 'md',
  showProgress = true,
}) => {
  const sizeClasses = {
    sm: 'w-12 h-12 text-xl',
    md: 'w-16 h-16 text-2xl',
    lg: 'w-24 h-24 text-4xl',
  };

  const tierGradient = getTierColor(achievement.tier);

  return (
    <div className={cn(
      "flex flex-col items-center gap-2",
      size === 'sm' && "gap-1"
    )}>
      <div className={cn(
        "relative rounded-full flex items-center justify-center transition-all",
        sizeClasses[size],
        unlocked 
          ? `bg-gradient-to-br ${tierGradient} shadow-lg`
          : "bg-muted/50 grayscale"
      )}>
        {unlocked ? (
          <span className="drop-shadow-md">{achievement.icon}</span>
        ) : (
          <Lock className={cn(
            "text-muted-foreground",
            size === 'sm' && "w-4 h-4",
            size === 'md' && "w-6 h-6",
            size === 'lg' && "w-8 h-8",
          )} />
        )}
        
        {/* Progress ring for locked achievements */}
        {!unlocked && showProgress && progress > 0 && (
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-muted"
            />
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray={`${progress * 283} 283`}
              className="text-primary"
            />
          </svg>
        )}
      </div>
      
      {size !== 'sm' && (
        <div className="text-center">
          <p className={cn(
            "font-medium",
            size === 'lg' && "text-lg",
            !unlocked && "text-muted-foreground"
          )}>
            {achievement.name}
          </p>
          {size === 'lg' && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {achievement.description}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default AchievementBadge;
