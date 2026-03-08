import React, { useEffect, useState } from 'react';
import { Play, Pause, BookmarkPlus, BookmarkCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import WordByWordView from './WordByWordView';
import { useWordByWord, VerseWords } from '@/hooks/useWordByWord';
import { useQuran } from '@/context/QuranContext';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';

interface AyahWordByWordProps {
  surahNumber: number;
  ayahNumber: number;
  index: number;
  isCurrentlyPlaying?: boolean;
  skipAnimation?: boolean;
}

const AyahWordByWord: React.FC<AyahWordByWordProps> = ({
  surahNumber,
  ayahNumber,
  index,
  isCurrentlyPlaying = false,
  skipAnimation = false,
}) => {
  const [verseWords, setVerseWords] = useState<VerseWords | null>(null);
  const [isThisPlaying, setIsThisPlaying] = useState(false);

  const { fetchVerseWords, loading: wbwLoading } = useWordByWord();
  const {
    showTransliteration,
    showTranslation,
    currentAyah,
    setCurrentAyah,
    setIsPlaying: setGlobalIsPlaying,
    progress,
    updateProgress,
  } = useQuran();

  const { isPlaying, isLoading, play, stop } = useQuranAudio({
    onEnded: () => {
      setIsThisPlaying(false);
      setGlobalIsPlaying(false);
    },
  });

  const isCurrentAyah = currentAyah?.surah === surahNumber && currentAyah?.ayah === ayahNumber;
  const ayahProgress = progress.find(p => p.surahNumber === surahNumber && p.ayahNumber === ayahNumber);
  const isMemorized = ayahProgress && ayahProgress.level >= 1;

  // Fetch word-by-word data
  useEffect(() => {
    const loadWords = async () => {
      const data = await fetchVerseWords(surahNumber, ayahNumber);
      if (data) {
        setVerseWords(data);
      }
    };
    loadWords();
  }, [surahNumber, ayahNumber, fetchVerseWords]);

  // Sync local state with hook state
  useEffect(() => {
    if (!isCurrentAyah && isThisPlaying) {
      stop();
      setIsThisPlaying(false);
    }
  }, [isCurrentAyah, isThisPlaying, stop]);

  // Update local state based on hook state
  useEffect(() => {
    if (isCurrentAyah) {
      setIsThisPlaying(isPlaying);
    }
  }, [isPlaying, isCurrentAyah]);

  const handlePlayPause = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (isThisPlaying) {
      stop();
      setIsThisPlaying(false);
      setGlobalIsPlaying(false);
    } else {
      setCurrentAyah({ surah: surahNumber, ayah: ayahNumber });
      await play(surahNumber, ayahNumber);
      setIsThisPlaying(true);
      setGlobalIsPlaying(true);
    }
  };

  const handleToggleMemorized = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMemorized) {
      updateProgress(surahNumber, ayahNumber, 0);
      toast.info('Removed from memorized');
    } else {
      updateProgress(surahNumber, ayahNumber, 1);
      incrementDailyChallengeProgress('memorize');
      toast.success('Added to memorized! Practice in Learn mode', {
        action: {
          label: 'Practice',
          onClick: () => window.location.href = '/learn',
        },
      });
    }
  };

  return (
    <div
      className={cn(
        "bg-card rounded-2xl p-5 shadow-soft border transition-colors duration-200",
        !skipAnimation && "animate-fade-in-up",
        isCurrentlyPlaying
          ? "border-primary ring-2 ring-primary/30 shadow-lg bg-primary/5"
          : isCurrentAyah
            ? "border-gold shadow-glow"
            : "border-border/50 hover:border-primary/30",
        isMemorized && !isCurrentlyPlaying && "ring-2 ring-gold/30"
      )}
      style={{ animationDelay: skipAnimation ? undefined : `${index * 50}ms` }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium",
            isMemorized ? "bg-gold/20 text-gold" : "bg-primary/10 text-primary"
          )}>
            {ayahNumber}
          </span>
          {isMemorized && (
            <span className="text-xs text-gold bg-gold/10 px-2 py-0.5 rounded-full">
              Memorized
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={isMemorized ? "gold" : "ghost"}
            size="icon"
            onClick={handleToggleMemorized}
            className={cn(
              isMemorized ? "text-secondary-foreground" : "text-muted-foreground hover:text-gold"
            )}
          >
            {isMemorized ? (
              <BookmarkCheck className="w-5 h-5" />
            ) : (
              <BookmarkPlus className="w-5 h-5" />
            )}
          </Button>
          <Button
            variant={isThisPlaying ? "gold" : "ghost"}
            size="icon"
            onClick={handlePlayPause}
            disabled={isLoading}
            className={cn(
              isThisPlaying && "animate-pulse-gold"
            )}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isThisPlaying ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </Button>
        </div>
      </div>

      {/* Word by Word Content */}
      {wbwLoading && !verseWords ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 justify-center">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-20 w-20 rounded-xl" />
            ))}
          </div>
        </div>
      ) : verseWords ? (
        <WordByWordView
          words={verseWords.words}
          showTranslation={showTranslation}
          showTransliteration={showTransliteration}
        />
      ) : (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading word data...
        </div>
      )}
    </div>
  );
};

export default AyahWordByWord;
