import React from 'react';
import { ArrowLeft, Play, Pause, X, RotateCcw, ChevronLeft, ChevronRight, SkipBack, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RangePlaybackHeaderProps {
  surahName?: string | undefined;
  currentAyah: number;
  startAyah: number;
  endAyah: number;
  isPlaying: boolean;
  isLoading: boolean;
  isLooping: boolean;
  repeatInfo?: string | undefined;
  canPrevSurah?: boolean | undefined;
  canNextSurah?: boolean | undefined;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onBack: () => void;
  onPrevAyah?: (() => void) | undefined;
  onNextAyah?: (() => void) | undefined;
  onPrevSurah?: (() => void) | undefined;
  onNextSurah?: (() => void) | undefined;
}

const btn = 'h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-foreground active:scale-95 transition-transform disabled:opacity-35';

const RangePlaybackHeader: React.FC<RangePlaybackHeaderProps> = ({
  surahName, currentAyah, startAyah, endAyah, isPlaying, isLoading, isLooping, repeatInfo,
  canPrevSurah = true, canNextSurah = true,
  onPause, onResume, onStop, onBack, onPrevAyah, onNextAyah, onPrevSurah, onNextSurah,
}) => {
  const totalAyahs = Math.max(1, endAyah - startAyah + 1);
  const currentPosition = Math.min(totalAyahs, Math.max(1, currentAyah - startAyah + 1));
  const progressPercent = (currentPosition / totalAyahs) * 100;

  return (
    <header className="fixed top-0 inset-x-0 z-40 pt-[env(safe-area-inset-top)] px-3 animate-fade-in">
      <div className="card-frosted max-w-lg mx-auto mt-2 rounded-3xl border border-border/40 shadow-lg px-2 pt-2 pb-2.5">
        <div className="flex items-center gap-1">
          <button onClick={onBack} aria-label="Back" className={cn(btn, 'bg-muted/40')}><ArrowLeft className="w-5 h-5" /></button>
          <div className="flex-1 min-w-0 text-center px-1">
            <p className="text-sm font-semibold truncate">{surahName ?? 'Surah'}</p>
            <p className="text-xs text-muted-foreground tabular-nums flex items-center justify-center gap-1">
              Ayah {currentAyah} · {currentPosition}/{totalAyahs}
              {isLooping && <RotateCcw className="w-3 h-3 text-primary" />}
              {repeatInfo && <span>{repeatInfo}</span>}
            </p>
          </div>
          <button onClick={onStop} aria-label="Stop" className={cn(btn, 'bg-muted/40 text-muted-foreground')}><X className="w-4 h-4" /></button>
        </div>

        <div className="mx-2 mt-2 h-1 rounded-full bg-muted/50 overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="flex items-center justify-center gap-2 mt-2">
          <button onClick={onPrevSurah} disabled={!canPrevSurah} aria-label="Previous surah" className={cn(btn, 'bg-muted/40')}><SkipBack className="w-4 h-4" /></button>
          <button onClick={onPrevAyah} aria-label="Previous ayah" className={btn}><ChevronLeft className="w-5 h-5" /></button>
          <button
            onClick={isPlaying ? onPause : onResume}
            disabled={isLoading}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="h-12 w-12 rounded-full flex items-center justify-center bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.45)] active:scale-95 transition-transform"
          >
            {isLoading ? <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              : isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>
          <button onClick={onNextAyah} aria-label="Next ayah" className={btn}><ChevronRight className="w-5 h-5" /></button>
          <button onClick={onNextSurah} disabled={!canNextSurah} aria-label="Next surah" className={cn(btn, 'bg-muted/40')}><SkipForward className="w-4 h-4" /></button>
        </div>
      </div>
    </header>
  );
};

export default RangePlaybackHeader;
