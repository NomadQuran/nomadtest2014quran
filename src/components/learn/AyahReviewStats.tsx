import React, { useMemo, useState } from 'react';
import { Flame, Brain, Trophy, TrendingUp, BookOpen, Calendar, Target, Zap, BarChart3 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuran } from '@/context/QuranContext';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';

// Review statistics from local storage
const AYAH_REVIEW_STATS_KEY = 'ayah-review-stats';
const DAILY_STATS_KEY = 'ayah-daily-stats';

interface AyahReviewStats {
  totalReviews: number;
  correctReviews: number;
  currentStreak: number;
  bestStreak: number;
  lastReviewDate: string | null;
}

interface DailyStats {
  date: string;
  reviews: number;
  correct: number;
  ayahsLearned: number;
}

// Load and save daily stats for charts
export const loadDailyStats = (): DailyStats[] => {
  const saved = localStorage.getItem(DAILY_STATS_KEY);
  if (saved) {
    return JSON.parse(saved);
  }
  return [];
};

export const saveDailyStats = (stats: DailyStats[]) => {
  // Keep only last 90 days
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);
  const filtered = stats.filter(s => new Date(s.date) >= cutoff);
  localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(filtered));
  
  // Sync to cloud
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'daily_stats', filtered);
    }
  });
};

export const updateDailyStats = (reviews: number, correct: number, ayahsLearned: number = 0) => {
  const stats = loadDailyStats();
  const today = new Date().toISOString().split('T')[0];
  const existingIndex = stats.findIndex(s => s.date === today);
  
  if (existingIndex >= 0) {
    stats[existingIndex].reviews += reviews;
    stats[existingIndex].correct += correct;
    stats[existingIndex].ayahsLearned += ayahsLearned;
  } else {
    stats.push({ date: today, reviews, correct, ayahsLearned });
  }
  
  saveDailyStats(stats);
};

const loadReviewStats = (): AyahReviewStats => {
  const saved = localStorage.getItem(AYAH_REVIEW_STATS_KEY);
  if (saved) {
    return JSON.parse(saved);
  }
  return {
    totalReviews: 0,
    correctReviews: 0,
    currentStreak: 0,
    bestStreak: 0,
    lastReviewDate: null,
  };
};

interface AyahReviewStatsDashboardProps {
  onClose: () => void;
}

const AyahReviewStatsDashboard: React.FC<AyahReviewStatsDashboardProps> = ({ onClose }) => {
  const { progress } = useQuran();
  const reviewStats = loadReviewStats();

  // Calculate mastery distribution
  const masteryStats = useMemo(() => {
    const memorizedAyahs = progress.filter(p => p.level >= 1);
    const levelCounts = [0, 0, 0, 0, 0, 0]; // Levels 0-5
    
    memorizedAyahs.forEach(p => {
      if (p.level >= 0 && p.level <= 5) {
        levelCounts[p.level]++;
      }
    });

    const totalMemorized = memorizedAyahs.length;
    const fullyMastered = memorizedAyahs.filter(p => p.level >= 5).length;
    const learning = memorizedAyahs.filter(p => p.level >= 1 && p.level < 3).length;
    const reviewing = memorizedAyahs.filter(p => p.level >= 3 && p.level < 5).length;

    return {
      totalMemorized,
      fullyMastered,
      learning,
      reviewing,
      levelCounts,
    };
  }, [progress]);

  // Calculate review schedule
  const reviewSchedule = useMemo(() => {
    const now = new Date();
    const memorizedAyahs = progress.filter(p => p.level >= 1);
    
    const dueNow = memorizedAyahs.filter(p => new Date(p.nextReview) <= now).length;
    const dueToday = memorizedAyahs.filter(p => {
      const nextReview = new Date(p.nextReview);
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);
      return nextReview > now && nextReview <= endOfDay;
    }).length;
    const dueTomorrow = memorizedAyahs.filter(p => {
      const nextReview = new Date(p.nextReview);
      const startOfTomorrow = new Date(now);
      startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
      startOfTomorrow.setHours(0, 0, 0, 0);
      const endOfTomorrow = new Date(startOfTomorrow);
      endOfTomorrow.setHours(23, 59, 59, 999);
      return nextReview >= startOfTomorrow && nextReview <= endOfTomorrow;
    }).length;
    const dueThisWeek = memorizedAyahs.filter(p => {
      const nextReview = new Date(p.nextReview);
      const endOfWeek = new Date(now);
      endOfWeek.setDate(endOfWeek.getDate() + 7);
      return nextReview > now && nextReview <= endOfWeek;
    }).length;

    return { dueNow, dueToday, dueTomorrow, dueThisWeek };
  }, [progress]);

  const retentionRate = reviewStats.totalReviews > 0
    ? Math.round((reviewStats.correctReviews / reviewStats.totalReviews) * 100)
    : 0;

  const masteryPercentage = masteryStats.totalMemorized > 0
    ? Math.round((masteryStats.fullyMastered / masteryStats.totalMemorized) * 100)
    : 0;

  // Calculate weekly chart data
  const weeklyData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const weeks: { week: string; reviews: number; correct: number; retention: number; ayahsLearned: number }[] = [];
    
    // Get last 8 weeks
    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      const weekStats = dailyStats.filter(s => {
        const date = new Date(s.date);
        return date >= weekStart && date <= weekEnd;
      });
      
      const reviews = weekStats.reduce((sum, s) => sum + s.reviews, 0);
      const correct = weekStats.reduce((sum, s) => sum + s.correct, 0);
      const ayahsLearned = weekStats.reduce((sum, s) => sum + s.ayahsLearned, 0);
      const retention = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
      
      const weekLabel = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
      weeks.push({ week: weekLabel, reviews, correct, retention, ayahsLearned });
    }
    
    return weeks;
  }, []);

  // Calculate monthly chart data
  const monthlyData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const months: { month: string; reviews: number; correct: number; retention: number; ayahsLearned: number }[] = [];
    
    // Get last 6 months
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date();
      monthStart.setMonth(monthStart.getMonth() - i, 1);
      monthStart.setHours(0, 0, 0, 0);
      
      const monthEnd = new Date(monthStart);
      monthEnd.setMonth(monthEnd.getMonth() + 1, 0);
      monthEnd.setHours(23, 59, 59, 999);
      
      const monthStats = dailyStats.filter(s => {
        const date = new Date(s.date);
        return date >= monthStart && date <= monthEnd;
      });
      
      const reviews = monthStats.reduce((sum, s) => sum + s.reviews, 0);
      const correct = monthStats.reduce((sum, s) => sum + s.correct, 0);
      const ayahsLearned = monthStats.reduce((sum, s) => sum + s.ayahsLearned, 0);
      const retention = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
      
      const monthLabel = monthStart.toLocaleDateString('en', { month: 'short' });
      months.push({ month: monthLabel, reviews, correct, retention, ayahsLearned });
    }
    
    return months;
  }, []);

  // Daily data for the last 14 days
  const dailyChartData = useMemo(() => {
    const dailyStats = loadDailyStats();
    const days: { day: string; reviews: number; retention: number }[] = [];
    
    for (let i = 13; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayStats = dailyStats.find(s => s.date === dateStr);
      const reviews = dayStats?.reviews || 0;
      const correct = dayStats?.correct || 0;
      const retention = reviews > 0 ? Math.round((correct / reviews) * 100) : 0;
      
      days.push({
        day: date.toLocaleDateString('en', { weekday: 'short' }),
        reviews,
        retention,
      });
    }
    
    return days;
  }, []);

  // Calculate streak status
  const getStreakStatus = () => {
    if (!reviewStats.lastReviewDate) return 'Start your streak today!';
    const lastReview = new Date(reviewStats.lastReviewDate);
    const today = new Date();
    const diffDays = Math.floor((today.getTime() - lastReview.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Streak active today!';
    if (diffDays === 1) return 'Review today to keep your streak!';
    return 'Streak broken - start fresh today!';
  };

  return (
    <div className="fixed inset-0 bg-background z-50 overflow-auto">
      <div className="max-w-lg mx-auto p-4 pb-32">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Review Statistics</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-2"
          >
            ✕
          </button>
        </div>

        {/* Hero Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card className="p-4 bg-gradient-to-br from-orange-500/10 to-amber-500/10 border-orange-500/20">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
                <Flame className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <p className="text-3xl font-bold text-orange-500">{reviewStats.currentStreak}</p>
                <p className="text-xs text-muted-foreground">Day Streak</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">{getStreakStatus()}</p>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center">
                <Brain className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-3xl font-bold text-primary">{retentionRate}%</p>
                <p className="text-xs text-muted-foreground">Retention</p>
              </div>
            </div>
            <Progress value={retentionRate} className="h-1.5 mt-2" />
          </Card>
        </div>

        {/* Mastery Progress */}
        <Card className="p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="w-5 h-5 text-gold" />
            <h3 className="font-semibold">Mastery Progress</h3>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="text-center p-3 bg-blue-500/10 rounded-xl">
              <p className="text-2xl font-bold text-blue-500">{masteryStats.learning}</p>
              <p className="text-xs text-muted-foreground">Learning</p>
              <p className="text-[10px] text-muted-foreground/70">Level 1-2</p>
            </div>
            <div className="text-center p-3 bg-yellow-500/10 rounded-xl">
              <p className="text-2xl font-bold text-yellow-500">{masteryStats.reviewing}</p>
              <p className="text-xs text-muted-foreground">Reviewing</p>
              <p className="text-[10px] text-muted-foreground/70">Level 3-4</p>
            </div>
            <div className="text-center p-3 bg-primary/10 rounded-xl">
              <p className="text-2xl font-bold text-primary">{masteryStats.fullyMastered}</p>
              <p className="text-xs text-muted-foreground">Mastered</p>
              <p className="text-[10px] text-muted-foreground/70">Level 5</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Overall Mastery</span>
              <span className="font-medium">{masteryPercentage}%</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden flex">
              {masteryStats.levelCounts.map((count, level) => {
                if (level === 0 || count === 0) return null;
                const width = (count / masteryStats.totalMemorized) * 100;
                const colors = [
                  '',
                  'bg-blue-400',
                  'bg-blue-500',
                  'bg-yellow-400',
                  'bg-yellow-500',
                  'bg-primary',
                ];
                return (
                  <div
                    key={level}
                    className={`${colors[level]} h-full`}
                    style={{ width: `${width}%` }}
                    title={`Level ${level}: ${count} ayahs`}
                  />
                );
              })}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Level 1</span>
              <span>Level 5</span>
            </div>
          </div>
        </Card>

        {/* Review Schedule */}
        <Card className="p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Review Schedule</h3>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-destructive/10 rounded-xl">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-destructive" />
                <span className="text-sm">Due Now</span>
              </div>
              <span className="text-lg font-bold text-destructive">{reviewSchedule.dueNow}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-orange-500/10 rounded-xl">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-orange-500" />
                <span className="text-sm">Later Today</span>
              </div>
              <span className="text-lg font-bold text-orange-500">{reviewSchedule.dueToday}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-yellow-500/10 rounded-xl">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-yellow-500" />
                <span className="text-sm">Tomorrow</span>
              </div>
              <span className="text-lg font-bold text-yellow-500">{reviewSchedule.dueTomorrow}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-muted rounded-xl">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">This Week</span>
              </div>
              <span className="text-lg font-bold">{reviewSchedule.dueThisWeek}</span>
            </div>
          </div>
        </Card>

        {/* Progress Charts */}
        <Card className="p-4 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Learning Trends</h3>
          </div>

          <Tabs defaultValue="daily" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="daily" className="text-xs">Daily</TabsTrigger>
              <TabsTrigger value="weekly" className="text-xs">Weekly</TabsTrigger>
              <TabsTrigger value="monthly" className="text-xs">Monthly</TabsTrigger>
            </TabsList>

            <TabsContent value="daily" className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">Reviews (Last 14 days)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyChartData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="reviews" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Retention Rate (%)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyChartData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="retention"
                        stroke="hsl(142, 76%, 36%)"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(142, 76%, 36%)', strokeWidth: 0, r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="weekly" className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">Weekly Reviews (Last 8 weeks)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weeklyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="reviews"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Retention Rate (%)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weeklyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="retention"
                        stroke="hsl(142, 76%, 36%)"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(142, 76%, 36%)', strokeWidth: 0, r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Ayahs Learned</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="ayahsLearned" fill="hsl(45, 93%, 47%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="monthly" className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">Monthly Reviews (Last 6 months)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="reviews"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Retention Trend (%)</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="retention"
                        stroke="hsl(142, 76%, 36%)"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(142, 76%, 36%)', strokeWidth: 0, r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Ayahs Learned</p>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="ayahsLearned" fill="hsl(45, 93%, 47%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </Card>

        {/* Review History */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Review History</h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-muted/50 rounded-xl text-center">
              <p className="text-2xl font-bold">{reviewStats.totalReviews}</p>
              <p className="text-xs text-muted-foreground">Total Reviews</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-xl text-center">
              <p className="text-2xl font-bold text-primary">{reviewStats.correctReviews}</p>
              <p className="text-xs text-muted-foreground">Correct</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-xl text-center">
              <p className="text-2xl font-bold text-primary">{masteryStats.totalMemorized}</p>
              <p className="text-xs text-muted-foreground">Ayahs Memorized</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-xl text-center">
              <p className="text-2xl font-bold text-orange-500">{reviewStats.bestStreak}</p>
              <p className="text-xs text-muted-foreground">Best Streak</p>
            </div>
          </div>

          {reviewStats.lastReviewDate && (
            <p className="text-xs text-muted-foreground text-center mt-4">
              Last reviewed: {new Date(reviewStats.lastReviewDate).toLocaleDateString()}
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};

export default AyahReviewStatsDashboard;
