import React from 'react';
import { Pause, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface PlaybackProgressBarProps {
  isVisible: boolean;
  currentAyah: number;
  startAyah: number;
  endAyah: number;
  isPlaying: boolean;
  isLoading: boolean;
  isLooping: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const PlaybackProgressBar: React.FC<PlaybackProgressBarProps> = ({
  isVisible,
  currentAyah,
  startAyah,
  endAyah,
  isPlaying,
  isLoading,
  isLooping,
  onPause,
  onResume,
  onStop,
}) => {
  if (!isVisible) return null;

  const totalAyahs = endAyah - startAyah + 1;
  const currentPosition = currentAyah - startAyah + 1;
  const progressPercent = (currentPosition / totalAyahs) * 100;

  return (
    <div className={cn(
      "fixed bottom-20 left-0 right-0 z-40 px-4 animate-fade-in",
      "transition-all duration-300"
    )}>
      <div className="max-w-lg mx-auto bg-card/95 backdrop-blur-xs border border-border rounded-2xl shadow-lg p-3">
        <div className="flex items-center gap-3">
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
            <div className="flex items-center justify-between text-sm mb-1.5">
              <span className="font-medium text-foreground">
                Ayah {currentAyah}
              </span>
              <span className="text-muted-foreground text-xs">
                {currentPosition}/{totalAyahs} {isLooping && '🔄'}
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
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
      </div>
    </div>
  );
};

export default PlaybackProgressBar;
