import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Minimize2, Play, Pause, CheckCircle2, Sun, Moon, SkipBack, SkipForward } from 'lucide-react';
import PlaybackControlSheet from '@/components/surah/PlaybackControlSheet';
import { Button } from '@/components/ui/button';
import { useQuran } from '@/context/QuranContext';
import { useAudio } from '@/context/AudioContext';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { cn } from '@/lib/utils';
import { RangePlaybackState } from '@/context/AudioContext';
import { applyTajweedMode } from '@/lib/tajweedRender';
import { useTajweedFontVersion } from '@/hooks/useTajweedRender';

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
  onPrevSurah?: () => void;
  onNextSurah?: () => void;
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
  onPrevSurah,
  onNextSurah,
}) => {
  const { useTajweed, showTransliteration, showTranslation, tajweedColorMode, arabicFontSize, tajweedFontSize } = useQuran();
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio } = useAudio();
  const FOCUS_THEMES = [
    { id: 'dark', label: 'Dark', swatch: 'hsl(var(--background))' },
    { id: 'sepia', label: 'Sepia', swatch: 'hsl(38 45% 82%)' },
    { id: 'blue', label: 'Baby blue', swatch: 'hsl(205 70% 85%)' },
    { id: 'green', label: 'Light green', swatch: 'hsl(120 35% 84%)' },
    { id: 'lavender', label: 'Lavender', swatch: 'hsl(260 45% 88%)' },
    { id: 'mint', label: 'Mint', swatch: 'hsl(165 45% 85%)' },
    { id: 'white', label: 'Paper white', swatch: 'hsl(40 20% 96%)' },
  ];
  const focusScrollRef = useRef<HTMLDivElement>(null);
  const [focusTheme, setFocusTheme] = useState<string>(() => {
    try {
      const t = localStorage.getItem('focus-mode-theme');
      if (t) return t;
      return localStorage.getItem('focus-mode-sepia') === '1' ? 'sepia' : 'dark';
    } catch { return 'dark'; }
  });
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const pickTheme = (id: string) => {
    setFocusTheme(id);
    setThemeMenuOpen(false);
    try { localStorage.setItem('focus-mode-theme', id); } catch { /* ignore */ }
  };
  const sepia = focusTheme !== 'dark';
  // Sepia is a light background, so Tajweed must use light-mode colours.
  const effectiveTajweedMode = sepia ? 'light' : tajweedColorMode;

  const currentAyahNumber = focusedAyahIndex + 1;
  const currentAyah = ayahs[focusedAyahIndex];
  const isFatihaBismillah = surahNumber === 1 && currentAyahNumber === 1;
  const tajweedFontVersion = useTajweedFontVersion();
  const focusTajweedHtml = useMemo(() => {
    if (!currentAyah?.tajweedHtml) return '';
    if (!currentAyah.hasTajweed || !useTajweed) return currentAyah.tajweedHtml;
    return applyTajweedMode(currentAyah.tajweedHtml, surahNumber, effectiveTajweedMode);
  }, [currentAyah?.tajweedHtml, currentAyah?.hasTajweed, useTajweed, surahNumber, effectiveTajweedMode, tajweedFontVersion]);

  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: onGoNext,
    onSwipeRight: onGoPrev,
    threshold: 50,
  });

  if (!currentAyah) return null;

  const isCurrentPlaying = isPlaying && currentTrack?.surahNumber === surahNumber && currentTrack?.ayahNumber === currentAyahNumber;
  const progressPct = rangePlaybackActive
    ? ((currentRangeAyah - rangeStart + 1) / (rangeEnd - rangeStart + 1)) * 100
    : (currentAyahNumber / ayahs.length) * 100;

  return (
    <div className={cn("fixed inset-0 bg-background z-50", sepia && "focus-sepia", sepia && `focus-theme-${focusTheme}`, "flex flex-col overflow-hidden")}  {...swipeHandlers}>
      {/* Ambient depth */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[140%] h-[60%] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[120%] h-[50%] rounded-full bg-gold/5 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,hsl(var(--background))_100%)]" />
      </div>

      {/* Floating header */}
      <div className="relative z-10 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <div className="card-frosted rounded-2xl border border-border/30 shadow-lg px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className={cn(
                "flex items-center justify-center w-9 h-9 rounded-full text-sm font-semibold shrink-0 border",
                isMemorized ? "bg-gold/15 text-gold border-gold/30" : "bg-primary/10 text-primary border-primary/20"
              )}>
                {rangePlaybackActive ? currentRangeAyah : currentAyahNumber}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-foreground text-sm truncate">{surahName}</p>
                <p className="text-[11px] text-muted-foreground">
                  {rangePlaybackActive
                    ? `${currentRangeAyah - rangeStart + 1} of ${rangeEnd - rangeStart + 1} in range${globalRange && globalRange.repeatCount > 1 ? ` · play ${globalRange.currentRepeat}/${globalRange.repeatCount}` : ''}`
                    : `Ayah ${currentAyahNumber} of ${ayahs.length}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <Button variant="ghost" size="icon" onClick={onToggleMemorized} className={cn("rounded-full h-9 w-9", isMemorized ? "text-emerald-500" : "text-muted-foreground")}>
                <CheckCircle2 className={cn("w-5 h-5", isMemorized && "fill-emerald-500/20 stroke-emerald-500")} />
              </Button>
              <div className="relative">
                <Button variant="ghost" size="icon" onClick={() => setThemeMenuOpen(o => !o)} className="rounded-full h-9 w-9 text-muted-foreground" aria-label="Reading colour">
                  {sepia ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </Button>
                {themeMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setThemeMenuOpen(false)} />
                    <div className="absolute right-0 top-11 z-50 flex flex-col gap-2 p-2 rounded-full bg-card border border-border/40 shadow-xl">
                      {FOCUS_THEMES.map(t => (
                        <button
                          key={t.id}
                          onClick={() => pickTheme(t.id)}
                          aria-label={t.label}
                          title={t.label}
                          className={cn("w-7 h-7 rounded-full border border-border/60 transition-transform", focusTheme === t.id && "ring-2 ring-primary ring-offset-2 ring-offset-card scale-110")}
                          style={{ backgroundColor: t.swatch }}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
              {!rangePlaybackActive && (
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
              <Button variant="ghost" size="icon" onClick={onExit} className="rounded-full h-9 w-9 text-muted-foreground">
                <Minimize2 className="w-5 h-5" />
              </Button>
              {rangePlaybackActive && (
                <Button variant="ghost" size="icon" onClick={() => { onRangeStop(); onExit(); }} className="rounded-full h-9 w-9 text-muted-foreground hover:text-destructive">
                  <X className="w-5 h-5" />
                </Button>
              )}
            </div>
          </div>
          <div className="mt-2.5 h-[3px] bg-muted/40 rounded-full overflow-hidden">
            <div className={cn("h-full rounded-full transition-all duration-500", rangePlaybackActive ? "bg-primary" : "bg-primary/60")} style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* Ayah content */}
      <div ref={focusScrollRef} className="relative z-10 flex-1 overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
        <div className="min-h-full px-4 py-6 flex flex-col justify-center">
          <div key={currentAyahNumber} className="card-frosted rounded-3xl border border-border/30 shadow-xl px-5 py-8 animate-fade-in">
            {(currentAyah.hasTajweed && useTajweed) ? (
              <p
                className="tajweed-text text-center inline-block w-full mb-6"
                style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: isFatihaBismillah ? '2.5' : '3', maxWidth: '100%', whiteSpace: isFatihaBismillah ? 'nowrap' : 'normal', overflow: 'visible' }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: focusTajweedHtml }}
              />
            ) : (
              <p className="arabic-text text-foreground leading-loose mb-6 text-center" style={{ fontSize: `${1.875 * arabicFontSize}rem` }}>
                {currentAyah.plainArabic}
              </p>
            )}
            {(showTransliteration && currentAyah.transliteration) || showTranslation ? (
              <div className="mx-auto mb-5 h-px w-16 bg-border/50" />
            ) : null}
            {showTransliteration && currentAyah.transliteration && (
              <p className="text-[15px] text-primary/80 italic mb-4 text-center leading-relaxed">
                {currentAyah.transliteration}
              </p>
            )}
            {showTranslation && (
              <p className="text-base text-foreground/85 text-center leading-relaxed">
                {currentAyah.translation}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Floating dock */}
      <div className="relative z-10 flex flex-col items-center pb-[max(env(safe-area-inset-bottom),1rem)] pt-2">
        <div className="card-frosted rounded-full border border-border/30 shadow-xl flex items-center gap-2 p-1.5">
          <Button variant="ghost" size="icon" onClick={(e) => { e.currentTarget.blur(); onPrevSurah?.(); }} disabled={surahNumber <= 1 || !onPrevSurah} className="rounded-full h-10 w-10 bg-muted/40 text-foreground focus-visible:ring-0 focus-visible:ring-offset-0" aria-label="Previous surah">
            <SkipBack className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={(e) => { e.currentTarget.blur(); onGoPrev(); }} disabled={focusedAyahIndex === 0} className="rounded-full h-11 w-11 text-foreground hover:bg-transparent active:bg-muted/60 focus-visible:ring-0 focus-visible:ring-offset-0 [@media(hover:hover)]:hover:bg-muted/50" aria-label="Previous ayah">
            <ChevronLeft className="w-5 h-5" />
          </Button>
          {rangePlaybackActive ? (
            <Button
              size="icon"
              onClick={isPlaying ? onRangePause : onRangeResume}
              disabled={isLoading}
              className={cn("rounded-full h-14 w-14 shadow-lg", isPlaying ? "bg-gold text-background hover:bg-gold/90 shadow-gold/30" : "bg-primary text-primary-foreground shadow-primary/30")}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isLoading ? <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </Button>
          ) : (
            <Button
              size="icon"
              onClick={() => { if (isCurrentPlaying) pauseAudio(); else playAyah(surahNumber, currentAyahNumber); }}
              disabled={isLoading}
              className={cn("rounded-full h-14 w-14 shadow-lg", isCurrentPlaying ? "bg-gold text-background hover:bg-gold/90 shadow-gold/30" : "bg-primary text-primary-foreground shadow-primary/30")}
              aria-label={isCurrentPlaying ? "Pause" : "Play"}
            >
              {isLoading ? <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : isCurrentPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={(e) => { e.currentTarget.blur(); onGoNext(); }} disabled={focusedAyahIndex === ayahs.length - 1} className="rounded-full h-11 w-11 text-foreground hover:bg-transparent active:bg-muted/60 focus-visible:ring-0 focus-visible:ring-offset-0 [@media(hover:hover)]:hover:bg-muted/50" aria-label="Next ayah">
            <ChevronRight className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={(e) => { e.currentTarget.blur(); onNextSurah?.(); }} disabled={surahNumber >= 114 || !onNextSurah} className="rounded-full h-10 w-10 bg-muted/40 text-foreground focus-visible:ring-0 focus-visible:ring-offset-0" aria-label="Next surah">
            <SkipForward className="w-4 h-4" />
          </Button>
        </div>
        <p className="mt-2 text-[10px] tracking-wide text-muted-foreground/60">Swipe to move between ayahs</p>
      </div>
    </div>
  );
};

export default React.memo(FocusModeView);
