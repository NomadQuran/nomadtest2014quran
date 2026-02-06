import React, { useMemo } from 'react';
import { Zap, BookOpen, Target } from 'lucide-react';
import { loadDailyStats } from '@/components/learn/AyahReviewStats';

const TodaySessionCard: React.FC = () => {
  const todayData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const today = new Date().toISOString().split('T')[0];
    const todayStats = dailyStats.find(s => s.date === today);
    
    const reviews = todayStats?.reviews || 0;
    const correct = todayStats?.correct || 0;
    const ayahsLearned = todayStats?.ayahsLearned || 0;
    const accuracy = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
    
    return { reviews, correct, ayahsLearned, accuracy };
  }, []);

  if (todayData.reviews === 0 && todayData.ayahsLearned === 0) {
    return (
      <div className="bg-card rounded-2xl p-4 border border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
            <Target className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium text-sm text-foreground">No activity yet today</p>
            <p className="text-xs text-muted-foreground">Start a review session to build your streak!</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl p-4 border border-border">
      <p className="text-xs font-medium text-muted-foreground mb-3">Today's Progress</p>
      <div className="grid grid-cols-3 gap-3">
        <div className="text-center">
          <div className="w-8 h-8 bg-primary/15 rounded-full flex items-center justify-center mx-auto mb-1">
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          <p className="text-lg font-bold text-foreground">{todayData.reviews}</p>
          <p className="text-[10px] text-muted-foreground">Reviews</p>
        </div>
        <div className="text-center">
          <div className="w-8 h-8 bg-green-500/15 rounded-full flex items-center justify-center mx-auto mb-1">
            <Target className="w-4 h-4 text-green-500" />
          </div>
          <p className="text-lg font-bold text-foreground">{todayData.accuracy}%</p>
          <p className="text-[10px] text-muted-foreground">Accuracy</p>
        </div>
        <div className="text-center">
          <div className="w-8 h-8 bg-gold/15 rounded-full flex items-center justify-center mx-auto mb-1">
            <Zap className="w-4 h-4 text-gold" />
          </div>
          <p className="text-lg font-bold text-foreground">{todayData.ayahsLearned}</p>
          <p className="text-[10px] text-muted-foreground">New Ayahs</p>
        </div>
      </div>
    </div>
  );
};

export default TodaySessionCard;
