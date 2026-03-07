import React, { useMemo } from 'react';
import { BookOpen, Brain, TrendingUp, Target, Layers, Clock } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { MemorizationProgress } from '@/types/quran';
import { surahList } from '@/data/surahs';
import { loadDailyStats } from '@/components/learn/AyahReviewStats';

interface MemorizationInsightsProps {
  progress: MemorizationProgress[];
}

const MemorizationInsights: React.FC<MemorizationInsightsProps> = ({ progress }) => {
  const insights = useMemo(() => {
    const now = new Date();
    const memorized = progress.filter(p => p.level >= 1);
    
    // Juz progress (simplified: Quran has 30 juz, ~208 ayahs each)
    const juzBoundaries = [
      1, 142, 253, 382, 514, 641, 789, 930, 1071, 1200,
      1328, 1447, 1564, 1670, 1791, 1902, 2014, 2135, 2255, 2376,
      2483, 2595, 2710, 2841, 2966, 3079, 3198, 3325, 3453, 3564
    ];

    // Map ayah to juz based on global ayah number
    const getGlobalAyahNumber = (surahNum: number, ayahNum: number): number => {
      let count = 0;
      for (const surah of surahList) {
        if (surah.number < surahNum) count += surah.numberOfAyahs;
        else break;
      }
      return count + ayahNum;
    };

    const juzProgress: Record<number, { learned: number; total: number }> = {};
    for (let j = 1; j <= 30; j++) {
      const start = juzBoundaries[j - 1];
      const end = j < 30 ? juzBoundaries[j] - 1 : 6236;
      juzProgress[j] = { learned: 0, total: end - start + 1 };
    }

    memorized.forEach(p => {
      const globalNum = getGlobalAyahNumber(p.surahNumber, p.ayahNumber);
      for (let j = 30; j >= 1; j--) {
        if (globalNum >= juzBoundaries[j - 1]) {
          juzProgress[j].learned++;
          break;
        }
      }
    });

    const activeJuz = Object.entries(juzProgress)
      .filter(([, data]) => data.learned > 0)
      .map(([juz, data]) => ({
        juz: Number(juz),
        ...data,
        percent: Math.round((data.learned / data.total) * 100),
      }))
      .sort((a, b) => b.percent - a.percent);

    // Consistency score (active days in last 30 / 30)
    const dailyStats = loadDailyStats();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentStats = dailyStats.filter(s => new Date(s.date) >= thirtyDaysAgo);
    const activeDaysLast30 = recentStats.filter(s => s.reviews > 0).length;
    const consistencyScore = Math.round((activeDaysLast30 / 30) * 100);

    // Average reviews per active day
    const totalReviewsLast30 = recentStats.reduce((sum, s) => sum + s.reviews, 0);
    const avgReviewsPerDay = activeDaysLast30 > 0
      ? Math.round(totalReviewsLast30 / activeDaysLast30)
      : 0;

    // Learning pace (ayahs learned per week, last 4 weeks)
    const fourWeeksAgo = new Date();
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
    const last4WeeksStats = dailyStats.filter(s => new Date(s.date) >= fourWeeksAgo);
    const ayahsLearnedLast4Weeks = last4WeeksStats.reduce((sum, s) => sum + s.ayahsLearned, 0);
    const weeklyPace = Math.round(ayahsLearnedLast4Weeks / 4);

    // Strongest surah (highest completion %)
    const surahCompletion: Record<number, { learned: number; total: number }> = {};
    surahList.forEach(s => {
      surahCompletion[s.number] = { learned: 0, total: s.numberOfAyahs };
    });
    memorized.forEach(p => {
      if (surahCompletion[p.surahNumber]) {
        surahCompletion[p.surahNumber].learned++;
      }
    });
    const strongestSurah = Object.entries(surahCompletion)
      .filter(([, d]) => d.learned > 0)
      .map(([num, d]) => ({
        surah: surahList.find(s => s.number === Number(num))!,
        percent: Math.round((d.learned / d.total) * 100),
        learned: d.learned,
        total: d.total,
      }))
      .sort((a, b) => b.percent - a.percent)[0];

    // Due for review
    const dueNow = memorized.filter(p => new Date(p.nextReview) <= now).length;

    // Mastery breakdown (10 levels)
    const mastery = {
      level1: progress.filter(p => p.level === 1).length,
      level2: progress.filter(p => p.level === 2).length,
      level3: progress.filter(p => p.level === 3).length,
      level4: progress.filter(p => p.level === 4).length,
      level5: progress.filter(p => p.level === 5).length,
      level6: progress.filter(p => p.level === 6).length,
      level7: progress.filter(p => p.level === 7).length,
      level8: progress.filter(p => p.level === 8).length,
      level9: progress.filter(p => p.level === 9).length,
      level10: progress.filter(p => p.level >= 10).length,
    };

    return {
      activeJuz,
      consistencyScore,
      activeDaysLast30,
      avgReviewsPerDay,
      weeklyPace,
      strongestSurah,
      dueNow,
      mastery,
      totalLearning: memorized.length,
    };
  }, [progress]);

  return (
    <div className="space-y-4">
      {/* Consistency & Pace Row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-muted-foreground">Consistency</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{insights.consistencyScore}%</p>
          <p className="text-[10px] text-muted-foreground mt-1">
            {insights.activeDaysLast30} of last 30 days
          </p>
          <Progress value={insights.consistencyScore} className="h-1.5 mt-2" />
        </div>

        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-muted-foreground">Weekly Pace</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{insights.weeklyPace}</p>
          <p className="text-[10px] text-muted-foreground mt-1">
            ayahs/week • {insights.avgReviewsPerDay} reviews/day
          </p>
        </div>
      </div>

      {/* Mastery Funnel */}
      <div className="bg-card rounded-2xl p-4 border border-border">
        <div className="flex items-center gap-2 mb-3">
          <Brain className="w-4 h-4 text-primary" />
          <h3 className="font-semibold text-sm">Mastery Breakdown</h3>
          <span className="text-xs text-muted-foreground ml-auto">{insights.totalLearning} total</span>
        </div>

        <div className="space-y-1.5">
          {[
            { label: 'Introduced', count: insights.mastery.level1, level: 1, color: 'bg-blue-300' },
            { label: 'Familiar', count: insights.mastery.level2, level: 2, color: 'bg-blue-400' },
            { label: 'Practicing', count: insights.mastery.level3, level: 3, color: 'bg-blue-500' },
            { label: 'Reviewing', count: insights.mastery.level4, level: 4, color: 'bg-cyan-500' },
            { label: 'Confident', count: insights.mastery.level5, level: 5, color: 'bg-yellow-400' },
            { label: 'Strong', count: insights.mastery.level6, level: 6, color: 'bg-yellow-500' },
            { label: 'Proficient', count: insights.mastery.level7, level: 7, color: 'bg-orange-400' },
            { label: 'Advanced', count: insights.mastery.level8, level: 8, color: 'bg-orange-500' },
            { label: 'Expert', count: insights.mastery.level9, level: 9, color: 'bg-primary/80' },
            { label: 'Mastered', count: insights.mastery.level10, level: 10, color: 'bg-primary' },
          ].map(tier => (
            <div key={tier.level} className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground w-16 text-right">{tier.label}</span>
              <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className={`${tier.color} h-full rounded-full transition-all duration-500`}
                  style={{
                    width: insights.totalLearning > 0
                      ? `${(tier.count / insights.totalLearning) * 100}%`
                      : '0%',
                  }}
                />
              </div>
              <span className="text-xs font-medium w-6 text-right">{tier.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Strongest Surah */}
      {insights.strongestSurah && (
        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="w-4 h-4 text-gold" />
            <h3 className="font-semibold text-sm">Strongest Surah</h3>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">{insights.strongestSurah.surah.englishName}</p>
              <p className="text-xs text-muted-foreground">
                {insights.strongestSurah.learned}/{insights.strongestSurah.total} ayahs
              </p>
            </div>
            <span className="text-2xl font-bold text-primary">{insights.strongestSurah.percent}%</span>
          </div>
          <Progress value={insights.strongestSurah.percent} className="h-1.5 mt-2" />
        </div>
      )}

      {/* Juz Progress */}
      {insights.activeJuz.length > 0 && (
        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm">Juz Progress</h3>
          </div>
          <div className="space-y-2.5">
            {insights.activeJuz.slice(0, 6).map(juz => (
              <div key={juz.juz} className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-12">Juz {juz.juz}</span>
                <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                  <div
                    className="bg-primary h-full rounded-full transition-all duration-500"
                    style={{ width: `${juz.percent}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground w-16 text-right">
                  {juz.learned}/{juz.total}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MemorizationInsights;
