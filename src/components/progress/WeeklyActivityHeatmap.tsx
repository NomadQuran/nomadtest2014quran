import React, { useMemo } from 'react';
import { loadDailyStats } from '@/components/learn/AyahReviewStats';
import { cn } from '@/lib/utils';

const WeeklyActivityHeatmap: React.FC = () => {
  const activityData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const days: { label: string; date: string; reviews: number; active: boolean }[] = [];
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    // Get the last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const dayOfWeek = (date.getDay() + 6) % 7; // Monday = 0
      const stat = dailyStats.find(s => s.date === dateStr);
      const reviews = stat?.reviews || 0;
      const ayahsLearned = stat?.ayahsLearned || 0;
      // A day is "active" if you reviewed something OR learned a new ayah.
      const active = reviews > 0 || ayahsLearned > 0;
      
      days.push({
        label: dayLabels[dayOfWeek]!,
        date: dateStr!,
        reviews,
        active,
      });
    }

    const activeDays = days.filter(d => d.active).length;
    const totalReviewsThisWeek = days.reduce((sum, d) => sum + d.reviews, 0);

    return { days, activeDays, totalReviewsThisWeek };
  }, []);

  const getIntensity = (reviews: number, active: boolean) => {
    if (reviews === 0) return active ? 'bg-primary/15' : 'bg-muted';
    if (reviews < 5) return 'bg-primary/30';
    if (reviews < 15) return 'bg-primary/60';
    return 'bg-primary';
  };

  return (
    <div className="bg-card rounded-2xl p-4 border border-border">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm text-foreground">This Week</h3>
        <span className="text-xs text-muted-foreground">
          {activityData.activeDays}/7 days active
        </span>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        {activityData.days.map((day, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 flex-1">
            <span className="text-[10px] text-muted-foreground">{day.label}</span>
            <div
              className={cn(
                'w-full aspect-square rounded-lg flex items-center justify-center transition-colors',
                getIntensity(day.reviews, day.active)
              )}
              title={day.active ? `${day.reviews} reviews` : 'No activity'}
            >
              {day.reviews > 0 ? (
                <span className={cn(
                  'text-[10px] font-bold',
                  day.reviews >= 5 ? 'text-primary-foreground' : 'text-primary'
                )}>
                  {day.reviews}
                </span>
              ) : day.active ? (
                <span className="w-1.5 h-1.5 rounded-full bg-primary/70" />
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
        <span>{activityData.totalReviewsThisWeek} reviews this week</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <div className="w-2.5 h-2.5 rounded-sm bg-muted" />
          <div className="w-2.5 h-2.5 rounded-sm bg-primary/30" />
          <div className="w-2.5 h-2.5 rounded-sm bg-primary/60" />
          <div className="w-2.5 h-2.5 rounded-sm bg-primary" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
};

export default WeeklyActivityHeatmap;
