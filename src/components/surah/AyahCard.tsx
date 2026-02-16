import React, { useState, useEffect } from 'react';
import { Play, Pause, BookmarkPlus, BookmarkCheck, CheckCircle2, Pin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuran } from '@/context/QuranContext';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';

interface AyahCardProps {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  transliteration?: string;
  isTajweed?: boolean;
  index: number;
  isCurrentlyPlaying?: boolean;
  isRangePlaybackActive?: boolean;
  isPinned?: boolean;
  onTogglePin?: (ayahNumber: number) => void;
  skipAnimation?: boolean;
}

const AyahCard: React.FC<AyahCardProps> = ({
  surahNumber,
  ayahNumber,
  arabicText,
  translation,
  transliteration,
  isTajweed,
  index,
  isCurrentlyPlaying = false,
  isRangePlaybackActive = false,
  isPinned = false,
  onTogglePin,
  skipAnimation = false,
}) => {
  const { 
    showTransliteration,
    showTranslation,
    useTajweed,
    currentAyah, 
    setCurrentAyah,
    setIsPlaying: setGlobalIsPlaying,
    progress,
    updateProgress
  } = useQuran();
  
  const [isThisPlaying, setIsThisPlaying] = useState(false);
  
  const { isPlaying, isLoading, play, stop } = useQuranAudio({
    onEnded: () => {
      setIsThisPlaying(false);
      setGlobalIsPlaying(false);
    },
  });
  
  const isCurrentAyah = currentAyah?.surah === surahNumber && currentAyah?.ayah === ayahNumber;
  const ayahProgress = progress.find(p => p.surahNumber === surahNumber && p.ayahNumber === ayahNumber);
  const isMemorized = ayahProgress && ayahProgress.level >= 1;
  const isMastered = ayahProgress && ayahProgress.level >= 3;

  // Sync local state with hook state
  useEffect(() => {
    if (!isCurrentAyah && isThisPlaying) {
      stop();
      setIsThisPlaying(false);
    }
  }, [isCurrentAyah, isThisPlaying, stop]);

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

  // Update local state based on hook state
  useEffect(() => {
    if (isCurrentAyah) {
      setIsThisPlaying(isPlaying);
    }
  }, [isPlaying, isCurrentAyah]);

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

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTogglePin?.(ayahNumber);
    if (!isPinned) {
      toast.success('Pinned as reading position');
    } else {
      toast.info('Unpinned');
    }
  };

  return (
    <div 
      className={cn(
        "rounded-2xl p-5 shadow-soft border transition-all duration-300 backdrop-blur-md",
        !skipAnimation && "animate-fade-in-up",
        isPinned
          ? "border-gold ring-2 ring-gold/40 shadow-[0_4px_20px_-4px_hsl(var(--gold)/0.4)]"
          : isCurrentlyPlaying 
            ? "border-primary ring-2 ring-primary/30 shadow-lg" 
            : isCurrentAyah 
              ? "border-gold shadow-glow" 
              : "border-border/50 hover:border-primary/30",
        isMemorized && !isCurrentlyPlaying && !isPinned && "ring-2 ring-gold/30"
      )}
      style={{ 
        animationDelay: skipAnimation ? undefined : `${index * 50}ms`,
        backgroundColor: isPinned
          ? 'hsl(var(--gold) / 0.15)'
          : isRangePlaybackActive
            ? (isCurrentlyPlaying 
                ? 'hsl(var(--custom-ayah-card) / 0.85)' 
                : 'hsl(var(--primary) / 0.15)')
            : 'hsl(var(--custom-ayah-card) / 0.85)'
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium",
            isPinned ? "bg-gold text-primary-foreground" : isMemorized ? "bg-gold/20 text-gold" : "bg-primary/10 text-primary"
          )}>
            {ayahNumber}
          </span>
          {isPinned && (
            <span className="text-xs text-gold bg-gold/10 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Pin className="w-3 h-3" />
              Left off here
            </span>
          )}
          {isMastered && !isPinned && (
            <CheckCircle2 className="w-5 h-5 text-gold" />
          )}
          {isMemorized && !isMastered && !isPinned && (
            <span className="text-xs text-gold bg-gold/10 px-2 py-0.5 rounded-full">
              Memorized
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-1">
          <Button
            variant={isPinned ? "gold" : "ghost"}
            size="icon"
            onClick={handleTogglePin}
            className={cn(
              "h-8 w-8",
              isPinned ? "text-secondary-foreground" : "text-muted-foreground hover:text-gold"
            )}
          >
            <Pin className={cn("w-4 h-4", isPinned && "fill-current")} />
          </Button>
          <Button
            variant={isMemorized ? "gold" : "ghost"}
            size="icon"
            onClick={handleToggleMemorized}
            className={cn(
              "h-8 w-8",
              isMemorized ? "text-secondary-foreground" : "text-muted-foreground hover:text-gold"
            )}
          >
            {isMemorized ? (
              <BookmarkCheck className="w-4 h-4" />
            ) : (
              <BookmarkPlus className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant={isThisPlaying ? "gold" : "ghost"}
            size="icon"
            onClick={handlePlayPause}
            disabled={isLoading}
            className={cn(
              "h-8 w-8",
              isThisPlaying && "animate-pulse-gold"
            )}
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isThisPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Arabic text */}
      {(isTajweed && useTajweed) ? (
        <div className="mb-4 p-4 bg-background/50 rounded-xl border border-border/30">
          <p 
            className="tajweed-text text-center"
            style={{ fontSize: '1.85rem', lineHeight: '2.8' }}
            dangerouslySetInnerHTML={{ __html: sanitizeTajweedHTML(arabicText) }}
          />
        </div>
      ) : (
        <p 
          className="arabic-text text-2xl leading-loose mb-4 text-right"
          style={{ color: 'hsl(var(--custom-arabic-text))' }}
        >
          {/* Strip HTML tags when rendering plain (non-tajweed) mode */}
          {arabicText.replace(/<[^>]*>/g, '')}
        </p>
      )}

      {/* Transliteration */}
      {showTransliteration && transliteration && (
        <p 
          className="text-sm italic mb-3 leading-relaxed"
          style={{ color: 'hsl(var(--custom-transliteration-text))' }}
        >
          {transliteration}
        </p>
      )}

      {/* Translation */}
      {showTranslation && (
        <p 
          className="leading-relaxed"
          style={{ color: 'hsl(var(--custom-translation-text))' }}
        >
          {translation}
        </p>
      )}
    </div>
  );
};

export default AyahCard;