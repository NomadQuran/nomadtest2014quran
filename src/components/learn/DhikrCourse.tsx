import React, { useState, useEffect, useCallback, useRef } from 'react';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { ArrowLeft, CheckCircle2, RotateCcw, Heart, Sparkles, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { hisnAlMuslim, HisnChapter, HisnDua } from '@/data/hisnAlMuslim';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const DHIKR_PROGRESS_KEY = 'dhikr-progress';

// Curated Hisn al-Muslim chapter IDs for the Dhikr & Adhkar course
// Grouped by category
const DHIKR_CATEGORIES = [
  {
    id: 'after-prayer',
    name: 'After Prayer',
    arabicName: 'بعد الصلاة',
    chapterIds: [25], // What to say after completing the prayer
  },
  {
    id: 'morning-evening',
    name: 'Morning & Evening',
    arabicName: 'الصباح والمساء',
    chapterIds: [27], // Words of remembrance for morning and evening
  },
  {
    id: 'sleep',
    name: 'Sleep',
    arabicName: 'النوم',
    chapterIds: [1, 28], // Wake up, Before sleeping
  },
  {
    id: 'remembrance',
    name: 'Remembrance',
    arabicName: 'الذكر',
    chapterIds: [130, 131], // Excellence of remembering Allah, How the Prophet glorified Allah
  },
  {
    id: 'repentance',
    name: 'Repentance',
    arabicName: 'التوبة',
    chapterIds: [129], // Repentance and seeking forgiveness
  },
];

// Build a lookup of Hisn chapters by ID
const hisnChapterMap = new Map<number, HisnChapter>();
hisnAlMuslim.forEach(ch => hisnChapterMap.set(ch.id, ch));

interface DhikrProgress {
  [duaKey: string]: {
    completed: boolean;
    totalCount: number;
    lastPracticed?: string;
  };
}

const loadDhikrProgress = (): DhikrProgress => {
  try {
    const saved = localStorage.getItem(DHIKR_PROGRESS_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const saveDhikrProgress = (progress: DhikrProgress) => {
  localStorage.setItem(DHIKR_PROGRESS_KEY, JSON.stringify(progress));
};

interface DhikrCourseProps {
  onClose: () => void;
}

const DhikrCourse: React.FC<DhikrCourseProps> = ({ onClose }) => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<HisnChapter | null>(null);
  const [selectedDua, setSelectedDua] = useState<HisnDua | null>(null);
  const [count, setCount] = useState(0);
  const [dhikrProgress, setDhikrProgress] = useState<DhikrProgress>(loadDhikrProgress);

  useEffect(() => { scrollToTopAll(); }, []);
  useEffect(() => { scrollToTopAll(); }, [selectedCategory, selectedChapter, selectedDua]);
  useEffect(() => { saveDhikrProgress(dhikrProgress); }, [dhikrProgress]);

  const recommendedCount = selectedDua?.repeat && selectedDua.repeat > 1 ? selectedDua.repeat : 33;
  const progress = selectedDua ? Math.min((count / recommendedCount) * 100, 100) : 0;
  const duaKey = selectedDua ? `hisn-${selectedDua.id}` : '';

  const incrementCount = () => {
    if (!selectedDua) return;
    const newCount = count + 1;
    setCount(newCount);
    triggerHaptic('light');

    if (newCount === recommendedCount) {
      triggerHaptic('success');
      toast.success('Completed! MashaAllah!');
      setDhikrProgress(prev => ({
        ...prev,
        [duaKey]: {
          completed: true,
          totalCount: (prev[duaKey]?.totalCount || 0) + newCount,
          lastPracticed: new Date().toISOString(),
        }
      }));
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      localStorage.setItem('quran-xp', String(currentXp + 20));
    }
  };

  const resetCount = () => { setCount(0); triggerHaptic('light'); };

  const goBack = () => {
    if (selectedDua) {
      // Save partial progress
      if (count > 0) {
        setDhikrProgress(prev => ({
          ...prev,
          [duaKey]: {
            ...prev[duaKey],
            completed: count >= recommendedCount,
            totalCount: (prev[duaKey]?.totalCount || 0) + count,
            lastPracticed: new Date().toISOString(),
          }
        }));
      }
      setSelectedDua(null);
      setCount(0);
    } else if (selectedChapter) {
      setSelectedChapter(null);
    } else if (selectedCategory) {
      setSelectedCategory(null);
    } else {
      onClose();
    }
  };

  // ─── Counter View ───
  if (selectedDua) {
    const isCompleted = count >= recommendedCount;
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={goBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="text-center">
            <p className="font-semibold text-sm line-clamp-1">{selectedChapter?.name}</p>
            <p className="text-xs text-muted-foreground">{count} / {recommendedCount}</p>
          </div>
          <div className="w-10" />
        </div>

        <Progress value={progress} className="h-2 rounded-none" />

        <div className="flex-1 flex flex-col items-center justify-start p-6 overflow-y-auto scrollbar-none">
          {/* Arabic Text */}
          <div className="text-center mb-8 max-w-sm">
            <p className="font-dua text-2xl md:text-3xl leading-loose text-foreground mb-4" dir="rtl">
              {selectedDua.arabic}
            </p>
            {selectedDua.transliteration && (
              <p className="text-sm text-muted-foreground italic mb-2">
                {selectedDua.transliteration}
              </p>
            )}
            <p className="text-sm text-foreground/70">
              {selectedDua.translation}
            </p>
            {selectedDua.reference && (
              <p className="text-xs text-muted-foreground mt-2">{selectedDua.reference}</p>
            )}
          </div>

          {/* Counter */}
          <div className="relative">
            <button
              onClick={incrementCount}
              disabled={isCompleted}
              className={cn(
                "w-40 h-40 rounded-full flex items-center justify-center transition-all",
                "border-4 shadow-lg active:scale-95",
                isCompleted
                  ? "bg-primary border-primary text-primary-foreground"
                  : "bg-card border-primary/30 hover:border-primary text-foreground"
              )}
            >
              {isCompleted ? (
                <CheckCircle2 className="w-16 h-16" />
              ) : (
                <span className="text-5xl font-bold">{count}</span>
              )}
            </button>
            {count > 0 && !isCompleted && (
              <Button variant="ghost" size="icon" onClick={resetCount} className="absolute -right-2 -top-2">
                <RotateCcw className="w-4 h-4" />
              </Button>
            )}
          </div>

          {!isCompleted && <p className="text-sm text-muted-foreground mt-4">Tap to count</p>}

          {isCompleted && (
            <div className="mt-6 text-center">
              <p className="text-primary font-semibold mb-2">MashaAllah! Completed!</p>
              <Button variant="outline" onClick={resetCount}>
                <RotateCcw className="w-4 h-4 mr-2" />
                Start Again
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Chapter Duas List ───
  if (selectedChapter) {
    return (
      <div className="fixed inset-0 bg-background z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-8">
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="icon" onClick={goBack} className="shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-lg font-bold line-clamp-1">{selectedChapter.name}</h2>
              <p className="font-dua text-sm text-muted-foreground" dir="rtl">{selectedChapter.arabicName}</p>
            </div>
          </div>

          <div className="space-y-3">
            {selectedChapter.duas.map((dua) => {
              const key = `hisn-${dua.id}`;
              const prog = dhikrProgress[key];
              return (
                <button
                  key={dua.id}
                  onClick={() => { setSelectedDua(dua); setCount(0); triggerHaptic('light'); }}
                  className={cn(
                    "w-full bg-card rounded-xl p-4 border transition-all text-left",
                    prog?.completed ? "border-primary/50" : "border-border hover:border-primary/50"
                  )}
                >
                  <p className="font-dua text-lg leading-loose text-foreground mb-2 line-clamp-2" dir="rtl">
                    {dua.arabic}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{dua.translation}</p>
                  <div className="flex items-center gap-2 mt-2">
                    {dua.repeat && dua.repeat > 1 && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">×{dua.repeat}</span>
                    )}
                    {prog?.totalCount > 0 && (
                      <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground flex items-center gap-1">
                        <Heart className="w-3 h-3" /> {prog.totalCount}x
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ─── Category Chapters List ───
  if (selectedCategory) {
    const category = DHIKR_CATEGORIES.find(c => c.id === selectedCategory);
    const chapters = category ? category.chapterIds.map(id => hisnChapterMap.get(id)).filter(Boolean) as HisnChapter[] : [];

    return (
      <div className="fixed inset-0 bg-background z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-8">
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="icon" onClick={goBack} className="shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-xl font-bold">{category?.name}</h2>
              <p className="font-dua text-sm text-muted-foreground" dir="rtl">{category?.arabicName}</p>
            </div>
          </div>

          <div className="space-y-3">
            {chapters.map(ch => (
              <button
                key={ch.id}
                onClick={() => { setSelectedChapter(ch); triggerHaptic('light'); }}
                className="w-full bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-all text-left flex items-center justify-between"
              >
                <div>
                  <p className="font-dua text-lg text-primary mb-1" dir="rtl">{ch.arabicName}</p>
                  <p className="text-sm text-foreground">{ch.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{ch.duas.length} adhkar</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Main Categories View ───
  const totalCompleted = Object.values(dhikrProgress).filter(p => p.completed).length;
  const totalCount = Object.values(dhikrProgress).reduce((sum, p) => sum + (p.totalCount || 0), 0);

  return (
    <div className="fixed inset-0 bg-background z-50 overflow-y-auto scrollbar-none">
      <div className="max-w-lg mx-auto px-4 py-6 pb-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Dhikr & Adhkar</h2>
            <p className="text-sm text-muted-foreground">Remembrance of Allah</p>
          </div>
        </div>

        {/* Stats */}
        <div className="bg-card rounded-xl p-4 mb-6 border border-border">
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-primary">{totalCount}</p>
              <p className="text-xs text-muted-foreground">Total Dhikr</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-primary">{totalCompleted}</p>
              <p className="text-xs text-muted-foreground">Completed</p>
            </div>
          </div>
        </div>

        {/* Categories */}
        <div className="space-y-3">
          {DHIKR_CATEGORIES.map(cat => {
            const chapters = cat.chapterIds.map(id => hisnChapterMap.get(id)).filter(Boolean) as HisnChapter[];
            const totalDuas = chapters.reduce((sum, ch) => sum + ch.duas.length, 0);

            return (
              <button
                key={cat.id}
                onClick={() => {
                  triggerHaptic('light');
                  // If only one chapter in category, skip to it directly
                  if (chapters.length === 1) {
                    setSelectedCategory(cat.id);
                    setSelectedChapter(chapters[0]);
                  } else {
                    setSelectedCategory(cat.id);
                  }
                }}
                className="w-full bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-all text-left flex items-center justify-between"
              >
                <div>
                  <p className="font-dua text-lg text-primary mb-1" dir="rtl">{cat.arabicName}</p>
                  <p className="font-semibold text-foreground text-sm">{cat.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{totalDuas} adhkar</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DhikrCourse;
