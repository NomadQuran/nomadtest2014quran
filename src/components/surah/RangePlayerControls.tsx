import React from 'react';
import { Play, Pause, X, ChevronRight, Settings2, RotateCcw, SkipForward, Check, Repeat1 } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RangePlayerControlsProps {
  surahNumber: number;
  totalAyahs: number;
  rangeStart: number;
  rangeEnd: number;
  rangeLoop: boolean;
  rangeRepeatCount: number;
  rangeContinueNext: boolean;
  showRangeControls: boolean;
  rangePlaybackActive: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  currentRangeAyah: number;
  onSetRangeStart: (v: number) => void;
  onSetRangeEnd: (v: number) => void;
  onSetRangeLoop: (v: boolean) => void;
  onSetRangeRepeatCount: (v: number) => void;
  onSetRangeContinueNext: (v: boolean) => void;
  onToggleControls: () => void;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const RangePlayerControls: React.FC<RangePlayerControlsProps> = ({
  surahNumber,
  totalAyahs,
  rangeStart,
  rangeEnd,
  rangeLoop,
  rangeRepeatCount,
  rangeContinueNext,
  showRangeControls,
  rangePlaybackActive,
  isPlaying,
  isLoading,
  currentRangeAyah,
  onSetRangeStart,
  onSetRangeEnd,
  onSetRangeLoop,
  onSetRangeRepeatCount,
  onSetRangeContinueNext,
  onToggleControls,
  onPlay,
  onPause,
  onResume,
  onStop,
}) => {
  return (
    <div className="mt-5 pt-5" style={{ borderTop: '1px solid hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.2)' }}>
      {/* Toggle to show/hide range controls */}
      <div className="flex items-center justify-between">
        <button
          onClick={onToggleControls}
          className="flex-1 flex items-center justify-between transition-colors"
          style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.9)' }}
        >
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4" />
            <span className="text-sm font-medium">Range Player</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium px-2 py-1" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))' }}>
              Ayah {rangeStart} → {rangeEnd}
            </span>
            <ChevronRight className={cn("w-4 h-4 transition-transform", showRangeControls && "rotate-90")} />
          </div>
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onPlay(); }}
          className="ml-3 w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0"
          style={{ 
            backgroundColor: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.2)',
            color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))'
          }}
        >
          <Play className="w-4 h-4 ml-0.5" />
        </button>
      </div>

      {/* Collapsible range controls */}
      {showRangeControls && (
        <div className="mt-4 space-y-4 bg-card/95 backdrop-blur-sm rounded-xl p-4 -mx-2">
          {rangePlaybackActive && (
            <div className="bg-primary/10 rounded-xl p-3 text-center">
              <p className="text-xs text-muted-foreground">Now Playing</p>
              <p className="text-lg font-semibold text-primary">Ayah {currentRangeAyah}</p>
            </div>
          )}

          {/* Start Ayah */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground font-medium">Start Ayah</span>
              <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{rangeStart}</span>
            </div>
            <Slider
              value={[rangeStart]}
              onValueChange={(value) => {
                onSetRangeStart(value[0]);
                if (value[0] > rangeEnd) onSetRangeEnd(value[0]);
              }}
              min={1} max={totalAyahs} step={1} className="py-2"
            />
          </div>

          {/* End Ayah */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground font-medium">End Ayah</span>
              <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{rangeEnd}</span>
            </div>
            <Slider
              value={[rangeEnd]}
              onValueChange={(value) => {
                onSetRangeEnd(value[0]);
                if (value[0] < rangeStart) onSetRangeStart(value[0]);
              }}
              min={1} max={totalAyahs} step={1} className="py-2"
            />
          </div>

          {/* Repeat Each Ayah */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat1 className={cn("w-4 h-4", rangeRepeatCount > 1 ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Repeat Each Ayah</span>
              </div>
              <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{rangeRepeatCount}x</span>
            </div>
            <Slider value={[rangeRepeatCount]} onValueChange={(value) => onSetRangeRepeatCount(value[0])} min={1} max={5} step={1} className="py-2" />
            <div className="flex justify-between text-xs text-muted-foreground px-1">
              <span>1x</span><span>2x</span><span>3x</span><span>4x</span><span>5x</span>
            </div>
          </div>

          {/* Range summary */}
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <p className="text-sm text-muted-foreground">Selected Range</p>
            <p className="text-lg font-semibold text-foreground">Ayah {rangeStart} → {rangeEnd}</p>
            <p className="text-xs text-muted-foreground">
              {rangeEnd - rangeStart + 1} {rangeEnd - rangeStart + 1 === 1 ? 'verse' : 'verses'}
              {rangeRepeatCount > 1 && ` • ${rangeRepeatCount}x each`}
            </p>
          </div>

          {/* Loop & Next Surah Toggles */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => { onSetRangeLoop(!rangeLoop); if (!rangeLoop) onSetRangeContinueNext(false); }}
              className={cn(
                "relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center",
                rangeLoop ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.02]" : "bg-muted/40 text-muted-foreground border-border/50"
              )}
            >
              {rangeLoop && <span className="absolute top-2 right-2 bg-primary-foreground/20 rounded-full p-0.5"><Check className="w-3.5 h-3.5" /></span>}
              <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", rangeLoop ? "bg-primary-foreground/20" : "bg-muted")}>
                <RotateCcw className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold">Loop</span>
              <span className={cn("text-xs", rangeLoop ? "text-primary-foreground/80" : "text-muted-foreground")}>Repeat range</span>
            </button>

            {surahNumber < 114 && (
              <button
                type="button"
                onClick={() => { onSetRangeContinueNext(!rangeContinueNext); if (!rangeContinueNext) onSetRangeLoop(false); }}
                className={cn(
                  "relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center",
                  rangeContinueNext ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.02]" : "bg-muted/40 text-muted-foreground border-border/50"
                )}
              >
                {rangeContinueNext && <span className="absolute top-2 right-2 bg-primary-foreground/20 rounded-full p-0.5"><Check className="w-3.5 h-3.5" /></span>}
                <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", rangeContinueNext ? "bg-primary-foreground/20" : "bg-muted")}>
                  <SkipForward className="w-5 h-5" />
                </div>
                <span className="text-sm font-semibold">Next Surah</span>
                <span className={cn("text-xs", rangeContinueNext ? "text-primary-foreground/80" : "text-muted-foreground")}>Auto-continue</span>
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            {rangePlaybackActive && (
              <Button variant="outline" size="sm" onClick={onStop} className="flex-1 bg-card text-foreground border-border">
                <X className="w-4 h-4 mr-1" /> Stop
              </Button>
            )}
            <Button
              variant={rangePlaybackActive && isPlaying ? "destructive" : "default"}
              size="sm"
              onClick={() => {
                if (rangePlaybackActive) { isPlaying ? onPause() : onResume(); } else { onPlay(); }
              }}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
              ) : rangePlaybackActive && isPlaying ? (
                <Pause className="w-4 h-4 mr-2" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              {rangePlaybackActive ? (isPlaying ? 'Pause' : 'Resume') : 'Play Range'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(RangePlayerControls);
