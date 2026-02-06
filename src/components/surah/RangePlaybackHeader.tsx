import React from 'react';
import { ArrowLeft, Play, Pause, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface RangePlaybackHeaderProps {
  currentAyah: number;
  startAyah: number;
  endAyah: number;
  isPlaying: boolean;
  isLoading: boolean;
  isLooping: boolean;
  repeatInfo?: string;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onBack: () => void;
}

const RangePlaybackHeader: React.FC<RangePlaybackHeaderProps> = ({
  currentAyah,
  startAyah,
  endAyah,
  isPlaying,
  isLoading,
  isLooping,
  repeatInfo,
  onPause,
  onResume,
  onStop,
  onBack,
}) => {
  const totalAyahs = endAyah - startAyah + 1;
  const currentPosition = currentAyah - startAyah + 1;
  const progressPercent = (currentPosition / totalAyahs) * 100;

  return (
    <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border/50 animate-fade-in">
      <div className="flex items-center gap-2 h-16 px-4 max-w-lg mx-auto">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 shrink-0"
          onClick={onBack}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>

        {/* Play/Pause Button */}
        <Button
          variant={isPlaying ? "default" : "outline"}
          size="icon"
          className="h-10 w-10 shrink-0"
          onClick={isPlaying ? onPause : onResume}
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4" />
          )}
        </Button>

        {/* Progress Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="font-medium text-foreground">
              Ayah {currentAyah}
            </span>
            <span className="text-muted-foreground text-xs">
              {currentPosition}/{totalAyahs} {isLooping && <RotateCcw className="inline w-3 h-3 text-primary" />}{repeatInfo && ` ${repeatInfo}`}
            </span>
          </div>
          <Progress value={progressPercent} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground mt-0.5">
            <span>{startAyah}</span>
            <span>{endAyah}</span>
          </div>
        </div>

        {/* Stop Button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
          onClick={onStop}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
};

export default RangePlaybackHeader;
