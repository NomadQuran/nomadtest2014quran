import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Play, Pause, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useAudioPlayer } from '@/context/AudioPlayerContext';

const MiniPlayer: React.FC = () => {
  const { isPlaying, isLoading, currentTrack, pause, resume, stop, rangePlayback, pauseRange, resumeRange, stopRange } = useAudioPlayer();
  const navigate = useNavigate();
  const location = useLocation();

  // Don't show if no track
  if (!currentTrack) return null;

  const isOnSurahPage = location.pathname === `/surah/${currentTrack.surahNumber}`;
  if (isOnSurahPage) return null;

  const isRange = rangePlayback.surahNumber > 0 && rangePlayback.start > 0;
  const totalAyahs = isRange ? rangePlayback.end - rangePlayback.start + 1 : 0;
  const currentPosition = isRange ? rangePlayback.current - rangePlayback.start + 1 : 0;
  const progressPercent = totalAyahs > 0 ? (currentPosition / totalAyahs) * 100 : 0;

  const handlePlayPause = () => {
    if (isPlaying) {
      isRange ? pauseRange() : pause();
    } else {
      isRange ? resumeRange() : resume();
    }
  };

  const handleStop = () => {
    isRange ? stopRange() : stop();
  };

  const handleNavigate = () => {
    navigate(`/surah/${currentTrack.surahNumber}`);
  };

  return (
    <div className="fixed bottom-20 left-0 right-0 z-40 px-4 animate-fade-in">
      <div
        className="max-w-lg mx-auto rounded-2xl border border-border/30 shadow-lg overflow-hidden"
        style={{
          backgroundColor: 'hsl(var(--card) / 0.95)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {/* Range progress bar (thin, on top) */}
        {isRange && totalAyahs > 1 && (
          <Progress value={progressPercent} className="h-1 rounded-none" />
        )}

        <div className="p-3 flex items-center gap-3">
          {/* Play/Pause */}
          <Button
            variant={isPlaying ? "default" : "outline"}
            size="icon"
            className="h-10 w-10 shrink-0 rounded-full"
            onClick={handlePlayPause}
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

          {/* Track Info - tappable to navigate */}
          <button
            onClick={handleNavigate}
            className="flex-1 min-w-0 text-left"
          >
            <p className="text-sm font-medium text-foreground truncate">
              {currentTrack.surahName} · Ayah {currentTrack.ayahNumber}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {isRange
                ? `${currentPosition}/${totalAyahs} ${rangePlayback.loop ? '🔄' : ''}`
                : currentTrack.reciterName
              }
            </p>
          </button>

          {/* Close */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
            onClick={handleStop}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MiniPlayer;
