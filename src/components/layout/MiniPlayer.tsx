import React from 'react';
import { useLocation, useNavigate } from '@/lib/router-compat';
import { Play, Pause, X, SkipBack, SkipForward, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useAudio } from '@/context/AudioContext';
import { surahMap } from '@/data/surahs';

const MiniPlayer: React.FC = () => {
  const {
    isPlaying, isLoading, currentTrack,
    pauseAudio, resumePlayback, stopAudio,
    rangePlayback, skipNextAyah, skipPrevAyah,
  } = useAudio();
  const location = useLocation();
  const navigate = useNavigate();

  if (!currentTrack) return null;

  // Hide when nothing is actively playing or loading (e.g. single ayah finished)
  if (!isPlaying && !isLoading && !rangePlayback) return null;

  // Hide when on the surah page that's currently playing
  const currentSurahPath = `/surah/${currentTrack.surahNumber}`;
  if (location.pathname === currentSurahPath) return null;

  // Lesson plan study screens have their own transport controls
  if (location.pathname.startsWith('/plan')) return null;

  const surah = surahMap.get(currentTrack.surahNumber);
  const hasRange = rangePlayback !== null;

  let progressPercent = 0;
  if (hasRange) {
    const total = rangePlayback.end - rangePlayback.start + 1;
    const pos = rangePlayback.current - rangePlayback.start + 1;
    progressPercent = (pos / total) * 100;
  }

  return (
    <div className="fixed bottom-20 left-0 right-0 z-40 px-4 animate-fade-in">
      <div
        className="max-w-lg mx-auto rounded-2xl border border-border/30 shadow-lg p-3"
        style={{
          backgroundColor: 'hsl(var(--card) / 0.95)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        <div className="flex items-center gap-2">
          {/* Skip Prev (range only) */}
          {hasRange && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={(e) => { e.stopPropagation(); skipPrevAyah(); }}
            >
              <SkipBack className="w-4 h-4" />
            </Button>
          )}

          {/* Play/Pause */}
          <Button
            variant={isPlaying ? "default" : "outline"}
            size="icon"
            className="h-10 w-10 shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              if (isPlaying) pauseAudio();
              else resumePlayback();
            }}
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

          {/* Info — tappable to navigate to surah */}
          <div
            className="flex-1 min-w-0 cursor-pointer"
            onClick={() => navigate(currentSurahPath)}
          >
            <p className="text-sm font-medium text-foreground truncate">
              {surah?.englishName} • Ayah {currentTrack.ayahNumber}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {surah?.name || ''}
              {hasRange && ` • ${rangePlayback.current - rangePlayback.start + 1}/${rangePlayback.end - rangePlayback.start + 1}`}
              {hasRange && rangePlayback.loop && <Repeat className="inline w-3 h-3 ml-1 text-primary" />}
            </p>
            {hasRange && (
              <Progress value={progressPercent} className="h-1 mt-1" />
            )}
          </div>

          {/* Skip Next (range only) */}
          {hasRange && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={(e) => { e.stopPropagation(); skipNextAyah(); }}
            >
              <SkipForward className="w-4 h-4" />
            </Button>
          )}

          {/* Stop */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
            onClick={(e) => { e.stopPropagation(); stopAudio(); }}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default React.memo(MiniPlayer);
