import React, { useState, useRef, useEffect } from 'react';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { ArrowLeft, ChevronLeft, ChevronRight, Volume2, CheckCircle2, Star, Sparkles, BookOpen, Play, Pause } from 'lucide-react';
import CourseShell from './CourseShell';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { popularVerses, PopularVerse } from '@/data/popularVerses';
import { getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const VERSES_PROGRESS_KEY = 'popular-verses-progress';

interface VersesProgress {
  [verseId: string]: {
    completed: boolean;
    completedAt?: string | undefined;
    timesCompleted: number;
    currentAyah: number;
  };
}

const loadVersesProgress = (): VersesProgress => {
  try {
    const saved = localStorage.getItem(VERSES_PROGRESS_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const saveVersesProgress = (progress: VersesProgress) => {
  localStorage.setItem(VERSES_PROGRESS_KEY, JSON.stringify(progress));
};

interface PopularVersesCourseProps {
  onClose: () => void;
}

const VerseCard: React.FC<{
  verse: PopularVerse;
  onSelect: () => void;
  progress?: { completed: boolean; timesCompleted: number } | undefined;
}> = ({ verse, onSelect, progress }) => (
  <button
    onClick={onSelect}
    className={cn(
      "w-full bg-card rounded-xl p-5 border transition-all text-left relative overflow-hidden group",
      progress?.completed 
        ? "border-gold/50 hover:border-gold" 
        : "border-border hover:border-primary/50"
    )}
  >
    {progress?.completed && (
      <div className="absolute top-3 right-3">
        <div className="flex items-center gap-1 bg-gold/20 text-gold px-2 py-0.5 rounded-full text-xs">
          <CheckCircle2 className="w-3 h-3" />
          Learned
          {progress.timesCompleted > 1 && ` (${progress.timesCompleted}x)`}
        </div>
      </div>
    )}
    
    <div className="flex items-start gap-4">
      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
        <Star className="w-6 h-6 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-arabic text-xl text-primary mb-1">{verse.arabicName}</p>
        <p className="font-semibold text-foreground">{verse.name}</p>
        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{verse.description}</p>
        <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
          <span className="bg-muted px-2 py-1 rounded-full">
            Surah {verse.surah}:{verse.ayahs.length > 2 ? `${verse.ayahs[0]}–${verse.ayahs[verse.ayahs.length - 1]}` : verse.ayahs.join('-')}
          </span>
          <span className="bg-muted px-2 py-1 rounded-full">
            {verse.ayahs.length} verse{verse.ayahs.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  </button>
);

const PopularVersesCourse: React.FC<PopularVersesCourseProps> = ({ onClose }) => {
  const { selectedReciter, showTransliteration } = useQuran();
  const [selectedVerse, setSelectedVerse] = useState<PopularVerse | null>(null);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [versesProgress, setVersesProgress] = useState<VersesProgress>(loadVersesProgress);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Scroll to top on mount and when content changes
  useEffect(() => {
    scrollToTopAll();
  }, []);

  useEffect(() => {
    scrollToTopAll();
  }, [selectedVerse, currentAyahIndex]);

  useEffect(() => {
    saveVersesProgress(versesProgress);
  }, [versesProgress]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.onplay = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  const totalAyahs = selectedVerse?.ayahs.length || 0;
  const progress = totalAyahs > 0 ? ((currentAyahIndex + 1) / totalAyahs) * 100 : 0;


  const playCurrentAyah = () => {
    if (!selectedVerse) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const ayahNumber = selectedVerse.ayahs[currentAyahIndex];
    const url = getAudioUrl(selectedReciter.id, selectedVerse.surah, ayahNumber!);

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlaying(false);
      audioRef.current.onerror = () => {
        toast.error('Could not load audio');
        setIsPlaying(false);
      };
    }

    audioRef.current.src = url;
    audioRef.current.onplay = () => setIsPlaying(true);
    audioRef.current.play().catch(() => {
      toast.error('Could not play audio');
      setIsPlaying(false);
    });
    triggerHaptic('light');
  };


  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  const goToNextAyah = () => {
    if (currentAyahIndex < totalAyahs - 1) {
      stopAudio();
      setCurrentAyahIndex(prev => prev + 1);
      triggerHaptic('light');
    }
  };

  const goToPrevAyah = () => {
    if (currentAyahIndex > 0) {
      stopAudio();
      setCurrentAyahIndex(prev => prev - 1);
      triggerHaptic('light');
    }
  };

  const markAsComplete = () => {
    if (!selectedVerse) return;
    
    setVersesProgress(prev => ({
      ...prev,
      [selectedVerse.id]: {
        completed: true,
        completedAt: new Date().toISOString(),
        timesCompleted: (prev[selectedVerse.id]?.timesCompleted || 0) + 1,
        currentAyah: 0,
      }
    }));

    // Award XP
    const currentXp = parseInt(localStorage.getItem('quran-xp') || '0');
    const newXp = currentXp + 50;
    localStorage.setItem('quran-xp', String(newXp));

    toast.success(`Completed ${selectedVerse.name}! +50 XP`);
    triggerHaptic('success');
    
    setSelectedVerse(null);
    setCurrentAyahIndex(0);
  };

  const selectVerse = (verse: PopularVerse) => {
    setSelectedVerse(verse);
    setCurrentAyahIndex(0);
    triggerHaptic('light');
  };

  const backToList = () => {
    stopAudio();
    setSelectedVerse(null);
    setCurrentAyahIndex(0);
  };

  // Verse List View
  if (!selectedVerse) {
    return (
      <CourseShell
        icon={Sparkles}
        title="Popular Verses"
        subtitle="Essential verses every Muslim should know"
        onClose={onClose}
      >
        {/* Progress Overview */}
        <div
          className="rounded-2xl p-5 mb-6 border border-border/60 shadow-soft"
          style={{
            backgroundColor: 'hsl(var(--card) / 0.55)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground/80">
              Course Progress
            </span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {Object.values(versesProgress).filter(p => p.completed).length} / {popularVerses.length}
            </span>
          </div>
          <div className="relative h-1.5 w-full rounded-full bg-muted/40 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-gold transition-all duration-500"
              style={{ width: `${(Object.values(versesProgress).filter(p => p.completed).length / popularVerses.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Verse List */}
        <div className="space-y-3">
          {popularVerses.map(verse => (
            <VerseCard
              key={verse.id}
              verse={verse}
              onSelect={() => selectVerse(verse)}
              progress={versesProgress[verse.id]}
            />
          ))}
        </div>
      </CourseShell>
    );
  }

  // Verse Learning View
  return (
    <div className="fixed inset-0 bg-app z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <Button variant="ghost" size="icon" onClick={backToList}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="text-center">
          <p className="font-semibold text-sm">{selectedVerse.name}</p>
          <p className="text-xs text-muted-foreground">
            Verse {currentAyahIndex + 1} of {totalAyahs}
          </p>
        </div>
        <div className="w-10" /> {/* Spacer for centering */}
      </div>

      {/* Progress */}
      <Progress value={progress} className="h-1 rounded-none" />

      {/* Content */}
      <div className="flex-1 overflow-y-auto scrollbar-none p-4">
        <div className="max-w-lg mx-auto space-y-6">
          {/* Virtues Card (only on first ayah) */}
          {currentAyahIndex === 0 && (
            <div className="bg-gold/10 rounded-xl p-4 border border-gold/20">
              <div className="flex items-center gap-2 mb-3">
                <Star className="w-4 h-4 text-gold" />
                <span className="text-sm font-medium text-gold">Virtues</span>
              </div>
              <ul className="space-y-2">
                {selectedVerse.virtues.map((virtue, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-foreground/80">
                    <CheckCircle2 className="w-4 h-4 text-gold mt-0.5 flex-shrink-0" />
                    {virtue}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Arabic Text */}
          <div className="card-frosted rounded-2xl p-6 border border-border/50">
            <div className="flex items-center justify-center mb-4">
              <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                {selectedVerse.surah}:{selectedVerse.ayahs[currentAyahIndex]}
              </span>
            </div>

            <p className="font-arabic text-2xl leading-[2.2] text-center text-foreground mb-6" dir="rtl">
              {selectedVerse.arabic[currentAyahIndex]}
            </p>

            {showTransliteration && (
              <p className="text-sm text-muted-foreground text-center italic mb-4 leading-relaxed">
                {selectedVerse.transliteration[currentAyahIndex]}
              </p>
            )}

            <div className="border-t border-border/50 pt-4">
              <p className="text-sm text-foreground/80 leading-relaxed">
                {selectedVerse.translation[currentAyahIndex]}
              </p>
            </div>
          </div>

          {currentAyahIndex === totalAyahs - 1 && (
            <Button variant="gold" className="w-full rounded-full" onClick={markAsComplete}>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Complete
            </Button>
          )}
        </div>
      </div>

      {/* Floating playback dock */}
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <div className="mx-auto w-fit flex items-center gap-3 rounded-full border border-border/50 bg-card/50 backdrop-blur-xl shadow-lg px-3 py-2">
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={goToPrevAyah}
            disabled={currentAyahIndex === 0}
            aria-label="Previous ayah"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <Button
            size="icon"
            className="h-14 w-14 rounded-full shadow-[0_0_24px_hsl(var(--primary)/0.45)]"
            onClick={isPlaying ? stopAudio : playCurrentAyah}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={goToNextAyah}
            disabled={currentAyahIndex === totalAyahs - 1}
            aria-label="Next ayah"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PopularVersesCourse;
