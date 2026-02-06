import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Volume2, CheckCircle2, Star, Sparkles, BookOpen } from 'lucide-react';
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
    completedAt?: string;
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
  progress?: { completed: boolean; timesCompleted: number };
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
            Surah {verse.surah}:{verse.ayahs.join('-')}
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
  const audioQueueRef = useRef<string[]>([]);

  // Scroll to top on mount and when content changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [selectedVerse, currentAyahIndex]);

  useEffect(() => {
    saveVersesProgress(versesProgress);
  }, [versesProgress]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const totalAyahs = selectedVerse?.ayahs.length || 0;
  const progress = totalAyahs > 0 ? ((currentAyahIndex + 1) / totalAyahs) * 100 : 0;

  const playNextInQueue = () => {
    if (audioQueueRef.current.length === 0) {
      setIsPlaying(false);
      return;
    }
    const nextUrl = audioQueueRef.current.shift();
    if (nextUrl && audioRef.current) {
      audioRef.current.src = nextUrl;
      audioRef.current.play().catch(() => setIsPlaying(false));
    }
  };

  const playCurrentAyah = () => {
    if (!selectedVerse) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const ayahNumber = selectedVerse.ayahs[currentAyahIndex];
    const url = getAudioUrl(selectedReciter.id, selectedVerse.surah, ayahNumber);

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

  const playAllAyahs = () => {
    if (!selectedVerse) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const urls = selectedVerse.ayahs.map(ayah => 
      getAudioUrl(selectedReciter.id, selectedVerse.surah, ayah)
    );
    
    audioQueueRef.current = urls.slice(1);

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    
    audioRef.current.onended = playNextInQueue;
    audioRef.current.onplay = () => setIsPlaying(true);
    audioRef.current.onerror = () => {
      toast.error('Could not load audio');
      setIsPlaying(false);
    };

    audioRef.current.src = urls[0];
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
    audioQueueRef.current = [];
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
      <div className="fixed inset-0 bg-background z-50 overflow-y-auto scrollbar-none">
        <div className="max-w-lg mx-auto px-4 py-6 pb-24">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0">
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-gold" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Popular Verses</h2>
                <p className="text-sm text-muted-foreground">Essential verses every Muslim should know</p>
              </div>
            </div>
          </div>

          {/* Progress Overview */}
          <div className="bg-card rounded-xl p-4 mb-6 border border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Course Progress</span>
              <span className="text-sm text-muted-foreground">
                {Object.values(versesProgress).filter(p => p.completed).length} / {popularVerses.length} completed
              </span>
            </div>
            <Progress 
              value={(Object.values(versesProgress).filter(p => p.completed).length / popularVerses.length) * 100} 
              className="h-2" 
            />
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
        </div>
      </div>
    );
  }

  // Verse Learning View
  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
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
          <div className="bg-card rounded-2xl p-6 border border-border">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                {selectedVerse.surah}:{selectedVerse.ayahs[currentAyahIndex]}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={isPlaying ? stopAudio : playCurrentAyah}
                className="text-primary"
              >
                <Volume2 className={cn("w-4 h-4 mr-1", isPlaying && "animate-pulse")} />
                {isPlaying ? 'Stop' : 'Play'}
              </Button>
            </div>
            
            <p className="font-arabic text-2xl leading-[2.2] text-center text-foreground mb-6" dir="rtl">
              {selectedVerse.arabic[currentAyahIndex]}
            </p>

            {showTransliteration && (
              <p className="text-sm text-muted-foreground text-center italic mb-4 leading-relaxed">
                {selectedVerse.transliteration[currentAyahIndex]}
              </p>
            )}

            <div className="border-t border-border pt-4">
              <p className="text-sm text-foreground/80 leading-relaxed">
                {selectedVerse.translation[currentAyahIndex]}
              </p>
            </div>
          </div>

          {/* Play All Button */}
          {totalAyahs > 1 && currentAyahIndex === 0 && (
            <Button
              variant="outline"
              className="w-full"
              onClick={playAllAyahs}
              disabled={isPlaying}
            >
              <Volume2 className="w-4 h-4 mr-2" />
              Play All Verses
            </Button>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="p-4 border-t border-border bg-background">
        <div className="max-w-lg mx-auto flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={goToPrevAyah}
            disabled={currentAyahIndex === 0}
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Previous
          </Button>
          
          {currentAyahIndex === totalAyahs - 1 ? (
            <Button
              variant="gold"
              className="flex-1"
              onClick={markAsComplete}
            >
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Complete
            </Button>
          ) : (
            <Button
              variant="gold"
              className="flex-1"
              onClick={goToNextAyah}
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PopularVersesCourse;
