import React, { useEffect, useState, useCallback } from 'react';
import { Play, Pause, BookmarkPlus, BookmarkCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import WordByWordView from './WordByWordView';
import { useWordByWord, VerseWords } from '@/hooks/useWordByWord';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';

interface AyahWordByWordProps {
  surahNumber: number;
  ayahNumber: number;
  index: number;
  isCurrentlyPlaying?: boolean | undefined;
  skipAnimation?: boolean | undefined;
  memorizedLevel?: number | undefined;
  // Props lifted from contexts to avoid context subscriptions bypassing memo
  showTransliteration: boolean;
  showTranslation: boolean;
  isThisPlaying: boolean;
  isThisLoading: boolean;
  onPlayAyah: (surahNumber: number, ayahNumber: number) => Promise<void>;
  onStopAudio: () => void;
  onUpdateProgress: (surahNumber: number, ayahNumber: number, level: number) => void;
}

const AyahWordByWord: React.FC<AyahWordByWordProps> = ({
  surahNumber,
  ayahNumber,
  index,
  isCurrentlyPlaying = false,
  skipAnimation = false,
  memorizedLevel,
  showTransliteration,
  showTranslation,
  isThisPlaying,
  isThisLoading,
  onPlayAyah,
  onStopAudio,
  onUpdateProgress,
}) => {
  const [verseWords, setVerseWords] = useState<VerseWords | null>(null);

  const { fetchVerseWords, loading: wbwLoading } = useWordByWord();

  const resolvedLevel = memorizedLevel ?? 0;
  const isMemorized = resolvedLevel >= 1;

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

  const handlePlayPause = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (isThisPlaying) {
      onStopAudio();
    } else {
      await onPlayAyah(surahNumber, ayahNumber);
    }
  }, [isThisPlaying, onStopAudio, onPlayAyah, surahNumber, ayahNumber]);

  const handleToggleMemorized = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMemorized) {
      onUpdateProgress(surahNumber, ayahNumber, 0);
      toast.info('Removed from memorized');
    } else {
      onUpdateProgress(surahNumber, ayahNumber, 1);
      incrementDailyChallengeProgress('memorize');
      toast.success('Added to memorized! Practice in Learn mode', {
        action: {
          label: 'Practice',
          onClick: () => window.location.href = '/learn',
        },
      });
    }
  }, [isMemorized, onUpdateProgress, surahNumber, ayahNumber]);

  // Disable staggered row animations on Surah pages to avoid iPhone scroll flashes.
  const shouldAnimate = false;
  const animationDelay = undefined;

  return (
    <div
      className={cn(
        "bg-card rounded-2xl p-5 shadow-soft border transition-all duration-300",
        shouldAnimate && "animate-fade-in-up",
        isCurrentlyPlaying
          ? "border-primary ring-2 ring-primary/30 shadow-lg bg-primary/5"
          : isThisPlaying
            ? "border-gold shadow-glow"
            : "border-border/50 hover:border-primary/30",
        isMemorized && !isCurrentlyPlaying && "ring-2 ring-gold/30"
      )}
      style={{ animationDelay }}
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
            disabled={isThisLoading}
            className={cn(
              isThisPlaying && "animate-pulse-gold"
            )}
          >
            {isThisLoading ? (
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

// Memoize to prevent re-renders when parent state changes but props are same
export default React.memo(AyahWordByWord);
