import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, X, Minimize2, Play, Pause, CheckCircle2 } from 'lucide-react';
import PlaybackControlSheet from '@/components/surah/PlaybackControlSheet';
import { Button } from '@/components/ui/button';
import { useQuran } from '@/context/QuranContext';
import { useAudio } from '@/context/AudioContext';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { cn } from '@/lib/utils';
import { RangePlaybackState } from '@/context/AudioContext';
import { ensureColrv2TajweedForSurah, toColrv2TajweedHtml } from '@/lib/tajweedOverlay';

interface AyahData {
  plainArabic: string;
  tajweedHtml: string;
  arabic: string;
  translation: string;
  transliteration: string;
  hasTajweed?: boolean;
}

interface FocusModeViewProps {
  surahNumber: number;
  surahName: string;
  ayahs: AyahData[];
  focusedAyahIndex: number;
  isMemorized: boolean;
  rangePlaybackActive: boolean;
  rangeStart: number;
  rangeEnd: number;
  currentRangeAyah: number;
  globalRange: RangePlaybackState | null;
  solidBeigeCard: boolean;
  onGoNext: () => void;
  onGoPrev: () => void;
  onToggleMemorized: () => void;
  onRangePause: () => void;
  onRangeResume: () => void;
  onRangeStop: () => void;
  onRangePlay: (start: number, end: number, loop: boolean, repeatCount: number, continueNext: boolean) => void;
  onExit: () => void;
}

const FocusModeView: React.FC<FocusModeViewProps> = ({
  surahNumber,
  surahName,
  ayahs,
  focusedAyahIndex,
  isMemorized,
  rangePlaybackActive,
  rangeStart,
  rangeEnd,
  currentRangeAyah,
  globalRange,
  solidBeigeCard,
  onGoNext,
  onGoPrev,
  onToggleMemorized,
  onRangePause,
  onRangeResume,
  onRangeStop,
  onRangePlay,
  onExit,
}) => {
  const { useTajweed, showTransliteration, showTranslation, tajweedColorMode, arabicFontSize, tajweedFontSize } = useQuran();
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio } = useAudio();
  const focusScrollRef = useRef<HTMLDivElement>(null);

  const currentAyahNumber = focusedAyahIndex + 1;
  const currentAyah = ayahs[focusedAyahIndex];
  const isFatihaBismillah = surahNumber === 1 && currentAyahNumber === 1;
  const useDarkTajweedPalette = !!currentAyah?.hasTajweed && useTajweed && tajweedColorMode === 'dark';
  const focusTajweedHtml = useMemo(() => {
    if (!currentAyah?.tajweedHtml) return '';
    return useDarkTajweedPalette ? toColrv2TajweedHtml(currentAyah.tajweedHtml) : currentAyah.tajweedHtml;
  }, [currentAyah?.tajweedHtml, useDarkTajweedPalette]);

  useEffect(() => {
    if (useDarkTajweedPalette) ensureColrv2TajweedForSurah(surahNumber).catch(() => {});
  }, [surahNumber, useDarkTajweedPalette]);

  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: onGoNext,
    onSwipeRight: onGoPrev,
    threshold: 50,
  });

  if (!currentAyah) return null;

  return (
    <div 
      className="fixed inset-0 bg-background z-50 flex flex-col"
      {...swipeHandlers}
    >
      {/* Focus mode header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <span className={cn(
            "flex items-center justify-center w-10 h-10 rounded-full text-sm font-medium",
            isMemorized ? "bg-gold/20 text-gold" : "bg-primary/10 text-primary"
          )}>
            {currentAyahNumber}
          </span>
          <div>
            <p className="font-semibold text-foreground">{surahName}</p>
            <p className="text-sm text-muted-foreground">
              {rangePlaybackActive 
                ? `Ayah ${currentRangeAyah} (${currentRangeAyah - rangeStart + 1}/${rangeEnd - rangeStart + 1})`
                : `Ayah ${currentAyahNumber} of ${ayahs.length}`
              }
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMemorized}
            className={cn(
              isMemorized ? "text-emerald-500 hover:text-emerald-400" : "text-muted-foreground"
            )}
          >
            <CheckCircle2 className={cn("w-5 h-5", isMemorized && "fill-emerald-500/20 stroke-emerald-500")} />
          </Button>
          {rangePlaybackActive ? (
            <Button
              variant={isPlaying ? "gold" : "ghost"}
              size="icon"
              onClick={isPlaying ? onRangePause : onRangeResume}
              disabled={isLoading}
              className={cn(isPlaying && "animate-pulse-gold")}
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </Button>
          ) : (
            <PlaybackControlSheet
              key={surahNumber}
              totalAyahs={ayahs.length}
              isPlaying={false}
              isLoading={isLoading}
              currentAyah={currentRangeAyah}
              onPlay={onRangePlay}
              onPause={onRangePause}
              onStop={onRangeStop}
              isLastSurah={surahNumber >= 114}
            />
          )}
          <Button variant="ghost" size="icon" onClick={onExit} className="text-muted-foreground">
            <Minimize2 className="w-5 h-5" />
          </Button>
          {rangePlaybackActive && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => { onRangeStop(); onExit(); }} 
              className="text-muted-foreground hover:text-destructive"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Range playback progress bar */}
      {rangePlaybackActive && (
        <div className="px-4 py-2 bg-primary/10 border-b border-border">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Ayah {rangeStart}</span>
            <span className="text-primary font-medium">
              {currentRangeAyah - rangeStart + 1} / {rangeEnd - rangeStart + 1}
              {globalRange && globalRange.repeatCount > 1 && (
                <span className="text-muted-foreground ml-1">
                  (play {globalRange.currentRepeat}/{globalRange.repeatCount})
                </span>
              )}
            </span>
            <span>Ayah {rangeEnd}</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${((currentRangeAyah - rangeStart + 1) / (rangeEnd - rangeStart + 1)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Ayah content - scrollable */}
      <div ref={focusScrollRef} className="flex-1 overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
        <div className="min-h-full p-6 flex flex-col justify-center">
          {(currentAyah.hasTajweed && useTajweed) ? (
            <div className={cn("mb-6 rounded-2xl border border-border overflow-hidden text-center")} style={{ backgroundColor: '#e8dcc8' }}>
              <p 
                className="tajweed-text text-center inline-block"
                style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: isFatihaBismillah ? '2.5' : '3', padding: '1.5rem', maxWidth: '100%', whiteSpace: isFatihaBismillah ? 'nowrap' : 'normal', overflow: 'visible' }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: focusTajweedHtml }}
              />
            </div>
          ) : (
            <p className="arabic-text text-foreground leading-loose mb-6 text-center" style={{ fontSize: `${1.875 * arabicFontSize}rem` }}>
              {currentAyah.plainArabic}
            </p>
          )}
          {showTransliteration && currentAyah.transliteration && (
            <p className="text-base text-primary/80 italic mb-4 text-center leading-relaxed">
              {currentAyah.transliteration}
            </p>
          )}
          {showTranslation && (
            <p className="text-lg text-muted-foreground text-center leading-relaxed pb-4">
              {currentAyah.translation}
            </p>
          )}
        </div>
      </div>

      {/* Navigation footer */}
      <div className="p-4 border-t border-border flex items-center justify-center gap-3">
        <Button variant="outline" size="sm" onClick={onGoPrev} disabled={focusedAyahIndex === 0} className="gap-1 w-28">
          <ChevronLeft className="w-4 h-4" /> Previous
        </Button>
        {!rangePlaybackActive && (
          <Button
            variant={isPlaying && currentTrack?.surahNumber === surahNumber && currentTrack?.ayahNumber === currentAyahNumber ? "gold" : "secondary"}
            size="icon"
            onClick={() => {
              if (isPlaying && currentTrack?.surahNumber === surahNumber && currentTrack?.ayahNumber === currentAyahNumber) {
                pauseAudio();
              } else {
                playAyah(surahNumber, currentAyahNumber);
              }
            }}
            disabled={isLoading}
            className="rounded-full w-10 h-10"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isPlaying && currentTrack?.surahNumber === surahNumber && currentTrack?.ayahNumber === currentAyahNumber ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={onGoNext} disabled={focusedAyahIndex === ayahs.length - 1} className="gap-1 w-28">
          Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground pb-4">
        Swipe left or right to navigate
      </p>
    </div>
  );
};

export default React.memo(FocusModeView);
