import React from 'react';
import { Trophy, Star, Flame, Target, Zap, ArrowRight, RotateCcw, Swords } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SessionCompleteProps {
  correct: number;
  total: number;
  xpEarned: number;
  maxStreak: number;
  level: number;
  challengeInfo?: {
    leagueName: string;
  } | undefined;
  onPlayAgain: () => void;
  onChooseNew: () => void;
}

const SessionComplete: React.FC<SessionCompleteProps> = ({
  correct,
  total,
  xpEarned,
  maxStreak,
  level,
  challengeInfo,
  onPlayAgain,
  onChooseNew,
}) => {
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const isPerfect = accuracy === 100;
  const isGreat = accuracy >= 80;

  const getMessage = () => {
    if (isPerfect) return { text: "Perfect Score!", emoji: "🏆" };
    if (accuracy >= 90) return { text: "Excellent!", emoji: "🌟" };
    if (accuracy >= 80) return { text: "Great Job!", emoji: "✨" };
    if (accuracy >= 60) return { text: "Good Effort!", emoji: "👍" };
    return { text: "Keep Practicing!", emoji: "💪" };
  };

  const message = getMessage();

  return (
    <div className="text-center py-6 animate-fade-in">
      {/* Trophy/Result Icon */}
      <div className={cn(
        "w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6",
        isPerfect ? "bg-gold-gradient" : isGreat ? "bg-primary" : "bg-muted"
      )}>
        {isPerfect ? (
          <Trophy className="w-12 h-12 text-secondary-foreground" />
        ) : (
          <Star className="w-12 h-12 text-primary-foreground" />
        )}
      </div>

      {/* Message */}
      <div className="mb-8">
        <span className="text-4xl mb-2 block">{message.emoji}</span>
        <h2 className="text-2xl font-bold text-foreground">{message.text}</h2>
      </div>

      {/* Challenge Score Submitted Banner */}
      {challengeInfo && (
        <div className="bg-primary/10 border border-primary/30 rounded-xl p-4 mb-6 max-w-sm mx-auto">
          <div className="flex items-center justify-center gap-2 text-primary">
            <Swords className="w-5 h-5" />
            <span className="text-sm font-medium">
              Score submitted to {challengeInfo.leagueName}!
            </span>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 mb-8 max-w-sm mx-auto">
        <div className="bg-card rounded-xl p-4 border border-border">
          <Target className="w-6 h-6 text-gold mx-auto mb-2" />
          <p className="text-2xl font-bold text-foreground">{accuracy}%</p>
          <p className="text-xs text-muted-foreground">Accuracy</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border">
          <Zap className="w-6 h-6 text-primary mx-auto mb-2" />
          <p className="text-2xl font-bold text-foreground">+{xpEarned}</p>
          <p className="text-xs text-muted-foreground">XP Earned</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border">
          <Flame className="w-6 h-6 text-orange-500 mx-auto mb-2" />
          <p className="text-2xl font-bold text-foreground">{maxStreak}</p>
          <p className="text-xs text-muted-foreground">Best Streak</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border">
          <Star className="w-6 h-6 text-purple-500 mx-auto mb-2" />
          <p className="text-2xl font-bold text-foreground">{correct}/{total}</p>
          <p className="text-xs text-muted-foreground">Correct</p>
        </div>
      </div>

      {/* Level Progress */}
      <div className="bg-card rounded-xl p-4 border border-border mb-8 max-w-sm mx-auto">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Level {level}</span>
          <span className="text-sm text-muted-foreground">Level {level + 1}</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div 
            className="h-full bg-gold-gradient rounded-full transition-all duration-500"
            style={{ width: `${(xpEarned % 100)}%` }}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3 max-w-sm mx-auto">
        <Button variant="gold" size="lg" onClick={onPlayAgain} className="w-full">
          <RotateCcw className="w-5 h-5 mr-2" />
          Practice Again
        </Button>
        <Button variant="default" size="lg" onClick={onChooseNew} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
          Choose Different Verses
          <ArrowRight className="w-5 h-5 ml-2" />
        </Button>
      </div>
    </div>
  );
};

export default SessionComplete;
