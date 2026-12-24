import React from 'react';
import { Flame, Target, CheckCircle2, TrendingUp, Calendar, Award } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';

interface LetterProgress {
  learned: boolean;
  practiceCount: number;
  quizScore: number;
  lastPracticed?: string | undefined;
  nextReview?: string | undefined;
  interval: number;
  easeFactor: number;
  consecutiveCorrect: number;
}

interface CourseProgress {
  letters: { [letterId: string]: LetterProgress };
  currentLesson: number;
  completedLessons: string[];
}

interface ReviewStats {
  totalReviews: number;
  correctReviews: number;
  lastReviewDate?: string | undefined;
  reviewStreak: number;
}

const REVIEW_STATS_KEY = 'learn-arabic-review-stats';

export const loadReviewStats = (): ReviewStats => {
  try {
    const saved = localStorage.getItem(REVIEW_STATS_KEY);
    return saved ? JSON.parse(saved) : {
      totalReviews: 0,
      correctReviews: 0,
      reviewStreak: 0,
    };
  } catch {
    return { totalReviews: 0, correctReviews: 0, reviewStreak: 0 };
  }
};

export const saveReviewStats = (stats: ReviewStats) => {
  localStorage.setItem(REVIEW_STATS_KEY, JSON.stringify(stats));
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'arabic_review_stats', stats);
    }
  });
};

export const updateReviewStats = (wasCorrect: boolean): ReviewStats => {
  const stats = loadReviewStats();
  const today = new Date().toISOString().split('T')[0];
  const lastDate = stats.lastReviewDate?.split('T')[0];
  
  // Check if this is a new day for streak calculation
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];
  
  let newStreak = stats.reviewStreak;
  
  if (lastDate === today) {
    // Same day, don't change streak
  } else if (lastDate === yesterdayStr) {
    // Consecutive day, increment streak
    newStreak = stats.reviewStreak + 1;
  } else if (!lastDate) {
    // First review ever
    newStreak = 1;
  } else {
    // Streak broken, reset to 1
    newStreak = 1;
  }
  
  const newStats: ReviewStats = {
    totalReviews: stats.totalReviews + 1,
    correctReviews: stats.correctReviews + (wasCorrect ? 1 : 0),
    lastReviewDate: new Date().toISOString(),
    reviewStreak: newStreak,
  };
  
  saveReviewStats(newStats);
  return newStats;
};

interface ArabicCourseStatsProps {
  courseProgress: CourseProgress;
  totalLetters: number;
  className?: string | undefined;
}

const ArabicCourseStats: React.FC<ArabicCourseStatsProps> = ({
  courseProgress,
  totalLetters,
  className,
}) => {
  const reviewStats = loadReviewStats();
  
  // Calculate letters mastered (learned with high consecutiveCorrect)
  const lettersMastered = Object.values(courseProgress.letters).filter(
    p => p.learned && p.consecutiveCorrect >= 3
  ).length;
  
  const lettersLearned = Object.values(courseProgress.letters).filter(p => p.learned).length;
  
  // Retention rate
  const retentionRate = reviewStats.totalReviews > 0 
    ? Math.round((reviewStats.correctReviews / reviewStats.totalReviews) * 100)
    : 0;
  
  // Total practice sessions
  const totalPractice = Object.values(courseProgress.letters).reduce(
    (sum, p) => sum + p.practiceCount, 0
  );
  
  // Average ease factor (higher = easier retention)
  const avgEaseFactor = lettersLearned > 0
    ? Object.values(courseProgress.letters)
        .filter(p => p.learned)
        .reduce((sum, p) => sum + p.easeFactor, 0) / lettersLearned
    : 2.5;
  
  const masteryPercent = (lettersMastered / totalLetters) * 100;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Review Streak */}
        <Card className="p-4 bg-gradient-to-br from-orange-500/10 to-red-500/10 border-orange-500/20">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-lg bg-orange-500/20">
              <Flame className={cn(
                "w-4 h-4 text-orange-500",
                reviewStats.reviewStreak > 0 && "fill-orange-500"
              )} />
            </div>
            <span className="text-xs text-muted-foreground">Review Streak</span>
          </div>
          <p className="text-2xl font-bold text-orange-500">
            {reviewStats.reviewStreak}
          </p>
          <p className="text-xs text-muted-foreground">
            {reviewStats.reviewStreak === 1 ? 'day' : 'days'}
          </p>
        </Card>

        {/* Retention Rate */}
        <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-lg bg-primary/20">
              <Target className="w-4 h-4 text-primary" />
            </div>
            <span className="text-xs text-muted-foreground">Retention</span>
          </div>
          <p className="text-2xl font-bold text-primary">
            {retentionRate}%
          </p>
          <p className="text-xs text-muted-foreground">
            {reviewStats.correctReviews}/{reviewStats.totalReviews} correct
          </p>
        </Card>

        {/* Letters Mastered */}
        <Card className="p-4 bg-gradient-to-br from-purple-500/10 to-violet-500/10 border-purple-500/20">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-lg bg-purple-500/20">
              <Award className="w-4 h-4 text-purple-500" />
            </div>
            <span className="text-xs text-muted-foreground">Mastered</span>
          </div>
          <p className="text-2xl font-bold text-purple-500">
            {lettersMastered}
          </p>
          <p className="text-xs text-muted-foreground">
            of {totalLetters} letters
          </p>
        </Card>

        {/* Total Practice */}
        <Card className="p-4 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <TrendingUp className="w-4 h-4 text-blue-500" />
            </div>
            <span className="text-xs text-muted-foreground">Sessions</span>
          </div>
          <p className="text-2xl font-bold text-blue-500">
            {totalPractice}
          </p>
          <p className="text-xs text-muted-foreground">
            practice rounds
          </p>
        </Card>
      </div>

      {/* Mastery Progress */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">Mastery Progress</span>
          </div>
          <span className="text-sm text-muted-foreground">
            {Math.round(masteryPercent)}%
          </span>
        </div>
        <Progress value={masteryPercent} className="h-2" />
        <div className="flex justify-between mt-2 text-xs text-muted-foreground">
          <span>{lettersLearned} learned</span>
          <span>{lettersMastered} mastered</span>
        </div>
      </Card>

      {/* Memory Strength Indicator */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gold" />
            <span className="text-sm font-medium">Memory Strength</span>
          </div>
          <span className={cn(
            "text-xs px-2 py-0.5 rounded-full font-medium",
            avgEaseFactor >= 2.5 ? "bg-primary/10 text-primary" :
            avgEaseFactor >= 2.0 ? "bg-gold/10 text-gold" :
            "bg-orange-500/10 text-orange-500"
          )}>
            {avgEaseFactor >= 2.5 ? 'Strong' : avgEaseFactor >= 2.0 ? 'Moderate' : 'Needs Work'}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Based on spaced repetition performance. Higher scores mean longer intervals between reviews.
        </p>
      </Card>
    </div>
  );
};

export default ArabicCourseStats;
