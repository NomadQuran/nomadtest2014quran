import React from 'react';
import { Play, Pause, X, SkipForward, SkipBack, RotateCcw } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';
import { surahList } from '@/data/surahs';
import { cn } from '@/lib/utils';
import { useLocation, useNavigate } from 'react-router-dom';
import { Progress } from '@/components/ui/progress';

const MiniPlayer: React.FC = () => {
  const {
    currentAyah,
    isPlaying,
    isAudioLoading,
    selectedReciter,
    pauseAudio,
    resumeAudio,
    stopAudio,
    rangePlayback,
    pauseRangePlayback,
    resumeRangePlayback,
    stopRangePlayback,
    skipNextAyah,
    skipPrevAyah,
  } = useQuran();
  const location = useLocation();
  const navigate = useNavigate();

  const isSurahPage = location.pathname.startsWith('/surah/');

  if (!currentAyah || isSurahPage) return null;

  const surah = surahList.find(s => s.number === currentAyah.surah);
  const surahName = surah?.englishName || `Surah ${currentAyah.surah}`;

  const isRangeActive = rangePlayback.surahNumber > 0;
  const rangeTotal = rangePlayback.end - rangePlayback.start + 1;
  const rangeCurrent = rangePlayback.current - rangePlayback.start + 1;
  const rangeProgress = rangeTotal > 0 ? (rangeCurrent / rangeTotal) * 100 : 0;

  const canSkipPrev = isRangeActive && rangePlayback.current > rangePlayback.start;
  const canSkipNext = isRangeActive && (rangePlayback.current < rangePlayback.end || rangePlayback.loop);

  const handlePlayPause = () => {
    if (isRangeActive) {
      if (isPlaying) {
        pauseRangePlayback();
      } else {
        resumeRangePlayback();
      }
    } else {
      if (isPlaying) {
        pauseAudio();
      } else {
        resumeAudio();
      }
    }
  };

  const handleStop = () => {
    if (isRangeActive) {
      stopRangePlayback();
    }
    stopAudio();
  };

  return (
    <div className="fixed left-0 right-0 z-40 px-3 transition-all duration-300 animate-fade-in-up bottom-[4.5rem]">
      <div
        className="max-w-md mx-auto rounded-2xl border border-border/40 shadow-lg overflow-hidden"
        style={{
          backgroundColor: 'hsl(var(--card) / 0.92)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        {/* Range progress bar */}
        {isRangeActive && (
          <Progress value={rangeProgress} className="h-1 rounded-none" />
        )}

        <div className="flex items-center gap-2 px-3 py-2.5">
          {/* Info — left side */}
          <div
            className="flex-1 min-w-0 cursor-pointer"
            onClick={() => navigate(`/surah/${currentAyah.surah}?ayah=${currentAyah.ayah}`)}
          >
            <p className="text-sm font-semibold text-foreground truncate">
              {surahName} · Ayah {currentAyah.ayah}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {isRangeActive ? (
                <>
                  {rangeCurrent}/{rangeTotal}
                  {rangePlayback.loop && <RotateCcw className="inline w-3 h-3 ml-1 text-primary" />}
                  {rangePlayback.repeatCount > 1 && ` · ${rangePlayback.currentRepeat}/${rangePlayback.repeatCount}`}
                  <span className="ml-1">· {selectedReciter.name}</span>
                </>
              ) : (
                selectedReciter.name
              )}
            </p>
          </div>

          {/* Playback controls — center/right */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Previous */}
            {isRangeActive && (
              <button
                onClick={skipPrevAyah}
                disabled={!canSkipPrev}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                  canSkipPrev
                    ? "text-foreground hover:bg-muted/60"
                    : "text-muted-foreground/40"
                )}
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            {/* Play/Pause */}
            <button
              onClick={handlePlayPause}
              disabled={isAudioLoading}
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors",
                isPlaying
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/15 text-primary"
              )}
            >
              {isAudioLoading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>

            {/* Next */}
            {isRangeActive && (
              <button
                onClick={skipNextAyah}
                disabled={!canSkipNext}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                  canSkipNext
                    ? "text-foreground hover:bg-muted/60"
                    : "text-muted-foreground/40"
                )}
              >
                <SkipForward className="w-4 h-4" />
              </button>
            )}

            {/* Stop/dismiss */}
            <button
              onClick={handleStop}
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MiniPlayer;
