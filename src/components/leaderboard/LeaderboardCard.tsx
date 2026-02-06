import React from 'react';
import { Trophy, Flame, Target, Zap, BookOpen, Star, Calendar, TrendingUp, BookMarked } from 'lucide-react';
import { UserStats } from '@/data/achievements';
import { cn } from '@/lib/utils';

interface LeaderboardCardProps {
  stats: UserStats;
  rank?: number;
}

const LeaderboardCard: React.FC<LeaderboardCardProps> = ({ stats, rank }) => {
  const statItems = [
    { icon: Zap, label: 'Total XP', value: stats.totalXp.toLocaleString(), color: 'text-primary' },
    { icon: Star, label: 'Level', value: stats.level, color: 'text-purple-500' },
    { icon: Flame, label: 'Best Streak', value: stats.longestStreak, color: 'text-orange-500' },
    { icon: BookMarked, label: 'Memorized', value: stats.totalAyahsMemorized, color: 'text-gold' },
    { icon: BookOpen, label: 'Learning', value: stats.totalAyahsLearning, color: 'text-blue-500' },
    { icon: Target, label: 'Surahs Active', value: stats.totalSurahsInProgress, color: 'text-primary' },
    { icon: Calendar, label: 'Daily Challenges', value: stats.dailyChallengesCompleted, color: 'text-primary' },
    { icon: TrendingUp, label: 'Sessions', value: stats.totalPracticeSessions, color: 'text-emerald-500' },
  ];

  const getRankBadge = (rank: number) => {
    if (rank === 1) return { emoji: '🥇', bg: 'bg-yellow-100' };
    if (rank === 2) return { emoji: '🥈', bg: 'bg-slate-100' };
    if (rank === 3) return { emoji: '🥉', bg: 'bg-amber-100' };
    return { emoji: `#${rank}`, bg: 'bg-muted' };
  };

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      {/* Header */}
      <div className="bg-islamic p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {rank && (
              <div className={cn(
                "w-12 h-12 rounded-full flex items-center justify-center text-2xl",
                getRankBadge(rank).bg
              )}>
                {getRankBadge(rank).emoji}
              </div>
            )}
            <div>
              <h3 className="text-lg font-semibold text-primary-foreground">Your Progress</h3>
              <p className="text-sm text-primary-foreground/70">
                Member since {new Date(stats.joinedDate).toLocaleDateString()}
              </p>
            </div>
          </div>
          <Trophy className="w-8 h-8 text-gold" />
        </div>

        {/* Level Progress */}
        <div className="bg-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-primary-foreground/70 text-sm">Level {stats.level}</span>
            <span className="text-primary-foreground/70 text-sm">Level {stats.level + 1}</span>
          </div>
          <div className="h-3 bg-white/20 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gold rounded-full transition-all duration-500"
              style={{ width: `${(stats.totalXp % 100)}%` }}
            />
          </div>
          <p className="text-xs text-primary-foreground/60 mt-2 text-center">
            {100 - (stats.totalXp % 100)} XP to next level
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="p-4 grid grid-cols-2 gap-3">
        {statItems.map((item, index) => (
          <div 
            key={index}
            className="bg-muted/30 rounded-xl p-4 flex items-center gap-3"
          >
            <div className={cn("p-2 rounded-lg bg-background", item.color)}>
              <item.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-lg font-bold text-foreground">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Streak Status */}
      <div className="px-4 pb-4">
        <div className="bg-orange-50 dark:bg-orange-950/30 rounded-xl p-4 flex items-center gap-3">
          <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center">
            <Flame className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-foreground">Current Streak</p>
            <p className="text-sm text-muted-foreground">
              {stats.currentStreak > 0 
                ? `${stats.currentStreak} days in a row!` 
                : 'Start practicing to build your streak!'}
            </p>
          </div>
          <TrendingUp className={cn(
            "w-6 h-6",
            stats.currentStreak > 0 ? "text-orange-500" : "text-muted-foreground"
          )} />
        </div>
      </div>
    </div>
  );
};

export default LeaderboardCard;
