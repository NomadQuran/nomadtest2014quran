import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Volume2, CheckCircle2, RotateCcw, Pause, Play, Heart, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { dhikrList, dhikrCategories, Dhikr } from '@/data/dhikr';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const DHIKR_PROGRESS_KEY = 'dhikr-progress';

interface DhikrProgress {
  [dhikrId: string]: {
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

const DhikrCard: React.FC<{
  dhikr: Dhikr;
  onSelect: () => void;
  progress?: { completed: boolean; totalCount: number };
}> = ({ dhikr, onSelect, progress }) => (
  <button
    onClick={onSelect}
    className={cn(
      "w-full bg-card rounded-xl p-4 border transition-all text-left relative overflow-hidden group",
      progress?.completed 
        ? "border-primary/50 hover:border-primary" 
        : "border-border hover:border-primary/50"
    )}
  >
    {progress?.totalCount > 0 && (
      <div className="absolute top-2 right-2">
        <div className="flex items-center gap-1 bg-primary/10 text-primary px-2 py-0.5 rounded-full text-xs">
          <Heart className="w-3 h-3" />
          {progress.totalCount}x
        </div>
      </div>
    )}
    
    <p className="font-arabic text-xl text-primary mb-1">{dhikr.arabicName}</p>
    <p className="font-semibold text-foreground text-sm">{dhikr.name}</p>
    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{dhikr.translation}</p>
    <div className="flex items-center gap-2 mt-2">
      <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">
        {dhikr.recommendedCount}x
      </span>
      {dhikr.audioUrl && (
        <Volume2 className="w-3 h-3 text-muted-foreground" />
      )}
    </div>
  </button>
);

const DhikrCourse: React.FC<DhikrCourseProps> = ({ onClose }) => {
  const [selectedDhikr, setSelectedDhikr] = useState<Dhikr | null>(null);
  const [count, setCount] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dhikrProgress, setDhikrProgress] = useState<DhikrProgress>(loadDhikrProgress);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Scroll to top on mount and when content changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [selectedDhikr]);

  useEffect(() => {
    saveDhikrProgress(dhikrProgress);
  }, [dhikrProgress]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const filteredDhikr = selectedCategory === 'all' 
    ? dhikrList 
    : dhikrList.filter(d => d.category === selectedCategory);

  const progress = selectedDhikr 
    ? Math.min((count / selectedDhikr.recommendedCount) * 100, 100) 
    : 0;

  const playAudio = () => {
    if (!selectedDhikr?.audioUrl) {
      // Use speech synthesis as fallback
      playSpeechSynthesis(selectedDhikr?.arabic || '');
      return;
    }
    
    if (audioRef.current) {
      audioRef.current.pause();
    }

    audioRef.current = new Audio(selectedDhikr.audioUrl);
    audioRef.current.onplay = () => setIsPlaying(true);
    audioRef.current.onended = () => setIsPlaying(false);
    audioRef.current.onerror = () => {
      // Fallback to speech synthesis
      playSpeechSynthesis(selectedDhikr.arabic);
    };
    audioRef.current.play().catch(() => {
      playSpeechSynthesis(selectedDhikr.arabic);
    });
    triggerHaptic('light');
  };

  const playSpeechSynthesis = (text: string) => {
    if (!text) return;
    
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.8;
    
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find(v => v.lang.startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    
    utterance.onstart = () => setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    
    window.speechSynthesis.speak(utterance);
    triggerHaptic('light');
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    window.speechSynthesis.cancel();
    setIsPlaying(false);
  };

  const incrementCount = () => {
    if (!selectedDhikr) return;
    
    const newCount = count + 1;
    setCount(newCount);
    triggerHaptic('light');

    // Check if completed
    if (newCount === selectedDhikr.recommendedCount) {
      triggerHaptic('success');
      toast.success(`Completed ${selectedDhikr.name}! MashaAllah!`);
      
      // Update progress
      setDhikrProgress(prev => ({
        ...prev,
        [selectedDhikr.id]: {
          completed: true,
          totalCount: (prev[selectedDhikr.id]?.totalCount || 0) + newCount,
          lastPracticed: new Date().toISOString(),
        }
      }));

      // Award XP
      const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
      const newXp = currentXp + 20;
      localStorage.setItem('quran-xp', String(newXp));
    }
  };

  const resetCount = () => {
    setCount(0);
    triggerHaptic('light');
  };

  const selectDhikr = (dhikr: Dhikr) => {
    stopAudio();
    setSelectedDhikr(dhikr);
    setCount(0);
    triggerHaptic('light');
  };

  const backToList = () => {
    stopAudio();
    
    // Save partial progress
    if (selectedDhikr && count > 0) {
      setDhikrProgress(prev => ({
        ...prev,
        [selectedDhikr.id]: {
          ...prev[selectedDhikr.id],
          completed: count >= selectedDhikr.recommendedCount,
          totalCount: (prev[selectedDhikr.id]?.totalCount || 0) + count,
          lastPracticed: new Date().toISOString(),
        }
      }));
    }
    
    setSelectedDhikr(null);
    setCount(0);
  };

  // Dhikr List View
  if (!selectedDhikr) {
    return (
      <div className="fixed inset-0 bg-background z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-24">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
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
          </div>

          {/* Category Filter */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-hide">
            <Button
              variant={selectedCategory === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory('all')}
              className="flex-shrink-0"
            >
              All
            </Button>
            {dhikrCategories.map(cat => (
              <Button
                key={cat.id}
                variant={selectedCategory === cat.id ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex-shrink-0"
              >
                {cat.name}
              </Button>
            ))}
          </div>

          {/* Stats */}
          <div className="bg-card rounded-xl p-4 mb-6 border border-border">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">
                  {Object.values(dhikrProgress).reduce((sum, p) => sum + (p.totalCount || 0), 0)}
                </p>
                <p className="text-xs text-muted-foreground">Total Dhikr</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">
                  {Object.values(dhikrProgress).filter(p => p.completed).length}
                </p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </div>

          {/* Dhikr Grid */}
          <div className="grid grid-cols-2 gap-3">
            {filteredDhikr.map(dhikr => (
              <DhikrCard
                key={dhikr.id}
                dhikr={dhikr}
                onSelect={() => selectDhikr(dhikr)}
                progress={dhikrProgress[dhikr.id]}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Dhikr Counter View
  const isCompleted = count >= selectedDhikr.recommendedCount;

  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <Button variant="ghost" size="icon" onClick={backToList}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="text-center">
          <p className="font-semibold text-sm">{selectedDhikr.name}</p>
          <p className="text-xs text-muted-foreground">
            {count} / {selectedDhikr.recommendedCount}
          </p>
        </div>
        <div className="w-10" /> {/* Spacer for centering */}
      </div>

      {/* Progress */}
      <Progress value={progress} className="h-2 rounded-none" />

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-start p-6 overflow-y-auto scrollbar-none">
        {/* Benefit */}
        <div className="bg-primary/10 rounded-xl p-3 mb-6 max-w-sm">
          <p className="text-sm text-center text-primary">
            <Heart className="w-4 h-4 inline mr-1" />
            {selectedDhikr.benefit}
          </p>
        </div>

        {/* Arabic Text */}
        <div className="text-center mb-8">
          <p className="font-arabic text-3xl md:text-4xl leading-relaxed text-foreground mb-4" dir="rtl">
            {selectedDhikr.arabic}
          </p>
          <p className="text-sm text-muted-foreground italic mb-2">
            {selectedDhikr.transliteration}
          </p>
          <p className="text-sm text-foreground/70">
            {selectedDhikr.translation}
          </p>
        </div>

        {/* Audio Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={isPlaying ? stopAudio : playAudio}
          className="mb-8"
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4 mr-2" />
              Stop
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 mr-2" />
              Listen
            </>
          )}
        </Button>

        {/* Counter */}
        <div className="relative">
          <button
            onClick={incrementCount}
            disabled={isCompleted}
            className={cn(
              "w-40 h-40 rounded-full flex items-center justify-center transition-all",
              "border-4 shadow-lg active:scale-95",
              isCompleted 
                ? "bg-green-500 border-green-400 text-white" 
                : "bg-card border-primary/30 hover:border-primary text-foreground"
            )}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-16 h-16" />
            ) : (
              <span className="text-5xl font-bold">{count}</span>
            )}
          </button>
          
          {/* Reset button */}
          {count > 0 && !isCompleted && (
            <Button
              variant="ghost"
              size="icon"
              onClick={resetCount}
              className="absolute -right-2 -top-2"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          )}
        </div>

        {!isCompleted && (
          <p className="text-sm text-muted-foreground mt-4">
            Tap to count
          </p>
        )}

        {isCompleted && (
          <div className="mt-6 text-center">
            <p className="text-green-500 font-semibold mb-2">MashaAllah! Completed!</p>
            <Button variant="outline" onClick={resetCount}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Start Again
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default DhikrCourse;
