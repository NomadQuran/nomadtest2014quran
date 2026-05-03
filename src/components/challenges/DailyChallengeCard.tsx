import React from 'react';
import { Zap, Target, Calendar, ChevronRight } from 'lucide-react';
import { DailyChallenge } from '@/data/achievements';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface DailyChallengeCardProps {
  challenge: DailyChallenge;
  progress: number;
  completed: boolean;
  onClick?: () => void;
}

const DailyChallengeCard: React.FC<DailyChallengeCardProps> = ({
  challenge,
  progress,
  completed,
  onClick,
}) => {
  const progressPercent = Math.min((progress / challenge.target) * 100, 100);

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left rounded-2xl p-5 transition-all border press hover-lift",
        completed 
          ? "bg-primary/10 border-primary/30" 
          : "bg-card border-border hover:border-primary/50"
      )}
    >
      <div className="flex items-start gap-4">
        <div className={cn(
          "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
          completed ? "bg-primary text-primary-foreground" : "bg-gold/20 text-gold"
        )}>
          {completed ? (
            <span className="text-xl">✓</span>
          ) : (
            <Target className="w-6 h-6" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Today's Challenge</span>
          </div>
          
          <p className={cn(
            "font-medium mb-2",
            completed && "line-through text-muted-foreground"
          )}>
            {challenge.description}
          </p>

          <div className="flex items-center gap-3">
            <Progress value={progressPercent} className="flex-1 h-2" />
            <span className="text-sm text-muted-foreground shrink-0">
              {progress}/{challenge.target}
            </span>
          </div>

          <div className="flex items-center gap-1 mt-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              +{challenge.xpReward} XP
            </span>
            {completed && (
              <span className="text-xs text-muted-foreground ml-2">Claimed!</span>
            )}
          </div>
        </div>

        {!completed && (
          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
        )}
      </div>
    </button>
  );
};

export default DailyChallengeCard;
