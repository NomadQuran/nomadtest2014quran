import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Info, ChevronLeft, ChevronRight, X, Maximize2, Minimize2, Play, Pause, BookmarkPlus, BookmarkCheck, Repeat, Repeat1, ListMusic, RotateCcw, Settings2, SkipForward, Check } from 'lucide-react';
import { useVirtualizedList } from '@/hooks/useVirtualizedList';
import PlaybackControlSheet from '@/components/surah/PlaybackControlSheet';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import AyahCard from '@/components/surah/AyahCard';
import AyahWordByWord from '@/components/surah/AyahWordByWord';
import WordByWordToggle from '@/components/surah/WordByWordToggle';
import SurahInfoDialog from '@/components/surah/SurahInfoDialog';
import RangePlaybackHeader from '@/components/surah/RangePlaybackHeader';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { surahList } from '@/data/surahs';
import { useQuranData } from '@/hooks/useQuranData';
import { useQuran } from '@/context/QuranContext';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { useAudio } from '@/context/AudioContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';
import { buildTajweedForSurah, prefetchTajweedData } from '@/lib/tajweedOverlay';

// Virtualization threshold - only virtualize long surahs
const VIRTUALIZATION_THRESHOLD = 50;

const SurahPage: React.FC = () => {
  const { surahNumber } = useParams<{ surahNumber: string }>();
  const navigate = useNavigate();
  const [ayahs, setAyahs] = useState<{ plainArabic: string; tajweedHtml: string; arabic: string; translation: string; transliteration: string; hasTajweed?: boolean }[]>([]);
  const [surahReady, setSurahReady] = useState(false);
  const [bismillahTranslation, setBismillahTranslation] = useState<string>('');
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [focusedAyahIndex, setFocusedAyahIndex] = useState(0);
  const [repeatMode, setRepeatMode] = useState<'none' | 'ayah' | 'surah'>('none');
  const focusScrollRef = useRef<HTMLDivElement>(null);
  const [surahPlaybackIndex, setSurahPlaybackIndex] = useState(0);
  
  // Interval playback state
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(() => {
    const s = surahList.find(s => s.number === Number(surahNumber));
    return s?.numberOfAyahs || 1;
  });

  // Reset range controls when surah changes
  useEffect(() => {
    const s = surahList.find(s => s.number === Number(surahNumber));
    const total = s?.numberOfAyahs || 1;
    setRangeStart(1);
    setRangeEnd(total);
  }, [surahNumber]);
  const [rangeLoop, setRangeLoop] = useState(true);
  const [showRangeHeader, setShowRangeHeader] = useState(false);
  const [showRangeControls, setShowRangeControls] = useState(false);
  const [rangeRepeatCount, setRangeRepeatCount] = useState(1);
  const [rangeContinueNext, setRangeContinueNext] = useState(false);
  const [wordByWordMode, setWordByWordMode] = useState(() => {
    const saved = localStorage.getItem('quran-wbw-mode');
    return saved ? JSON.parse(saved) : false;
  });
  
  // Pinned ayah state (stored per surah)
  const [skipAnimation, setSkipAnimation] = useState(false);
  const [pinnedAyah, setPinnedAyah] = useState<number | null>(() => {
    if (!surahNumber) return null;
    const stored = localStorage.getItem(`pinned-ayah-${surahNumber}`);
    return stored ? JSON.parse(stored) : null;
  });
  
  const ayahRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  
  
  // Lift DOM reads out of render - compute once per surah load
  const [solidWhiteCard, setSolidWhiteCard] = useState(false);
  const [solidBeigeCard, setSolidBeigeCard] = useState(false);
  
  useEffect(() => {
    setSolidWhiteCard(document.documentElement.dataset.solidWhiteCard === '1');
    setSolidBeigeCard(document.documentElement.dataset.solidBeigeCard === '1');
  }, [surahNumber]);

  const { loading, error, fetchSurah } = useQuranData();

  // Virtualization for long surahs
  const { containerRef: virtualContainerRef, visibleRange, shouldVirtualize, spacerTopHeight, spacerBottomHeight, refresh: refreshVirtualization } = useVirtualizedList({
    itemCount: ayahs.length,
    estimatedItemHeight: 280,
    overscan: 4,
    threshold: VIRTUALIZATION_THRESHOLD,
    enabled: surahReady && !loading,
  });

  const { useTajweed, selectedEdition, progress, updateProgress, showTranslation, showTransliteration, arabicFontSize, tajweedFontSize } = useQuran();

  const surah = surahList.find(s => s.number === Number(surahNumber));
  const currentAyahNumber = focusedAyahIndex + 1;
  const ayahProgress = progress.find(p => p.surahNumber === Number(surahNumber) && p.ayahNumber === currentAyahNumber);
  const isMemorized = ayahProgress && ayahProgress.level >= 1;

  // Global audio engine
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback: globalRange, startRangePlayback, stopRangePlayback } = useAudio();

  // Derive range state from global audio
  const rangePlaybackActive = globalRange !== null && globalRange.surahNumber === Number(surahNumber);
  const currentRangeAyah = globalRange?.current ?? 1;

  // Sync focused ayah with range playback
  useEffect(() => {
    if (rangePlaybackActive) {
      setFocusedAyahIndex(currentRangeAyah - 1);
    }
  }, [currentRangeAyah, rangePlaybackActive]);

  // Sync range header visibility with range playback state
  useEffect(() => {
    if (rangePlaybackActive) {
      setShowRangeHeader(true);
    } else {
      setShowRangeHeader(false);
    }
  }, [rangePlaybackActive]);


  // Auto-scroll to current ayah during range playback
  useEffect(() => {
    if (rangePlaybackActive && currentRangeAyah && !focusMode) {
      // Small delay to ensure DOM is ready, especially on loop restart
      const timer = setTimeout(() => {
        const ayahElement = ayahRefs.current.get(currentRangeAyah);
        if (ayahElement) {
          ayahElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [currentRangeAyah, rangePlaybackActive, focusMode]);

  // Scroll to top in focus mode when ayah changes
  useEffect(() => {
    if (focusMode) {
      focusScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [focusedAyahIndex, focusMode]);

  // Auto-replay for ayah repeat mode
  useEffect(() => {
    if (repeatMode === 'ayah' && !isPlaying && focusMode && surahNumber && !rangePlaybackActive) {
      const timer = setTimeout(() => {
        playAyah(Number(surahNumber), currentAyahNumber);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, repeatMode, focusMode, surahNumber, currentAyahNumber, playAyah, rangePlaybackActive]);

  // Auto-play when surah playback index changes in surah repeat mode
  useEffect(() => {
    if (repeatMode === 'surah' && surahNumber && !rangePlaybackActive) {
      playAyah(Number(surahNumber), surahPlaybackIndex + 1);
    }
  }, [surahPlaybackIndex]);

  // Range playback controls — delegate to global AudioContext
  const handleRangePlay = useCallback((start: number, end: number, loop: boolean, repeatCount: number = 1, continueNextSurah: boolean = false) => {
    if (!surahNumber) return;
    setRangeStart(start);
    setRangeEnd(end);
    setRangeLoop(loop);
    startRangePlayback(Number(surahNumber), start, end, loop, repeatCount, continueNextSurah);
    setShowRangeHeader(true);
    setShowRangeControls(false);
    const repeatInfo = repeatCount > 1 ? ` • ${repeatCount}x each` : '';
    const nextSurahInfo = continueNextSurah ? ' → next surah' : '';
    toast.info(`Playing ayahs ${start} to ${end}${loop ? ' (looping)' : ''}${repeatInfo}${nextSurahInfo}`);
  }, [surahNumber, startRangePlayback]);

  const handleRangePause = useCallback(() => {
    pauseAudio();
  }, [pauseAudio]);

  const handleRangeResume = useCallback(() => {
    resumePlayback();
  }, [resumePlayback]);

  const handleRangeStop = useCallback(() => {
    stopRangePlayback();
    setShowRangeHeader(false);
  }, [stopRangePlayback]);

  const handleRangeHeaderBack = useCallback(() => {
    navigate('/');
  }, [navigate]);

  // Toggle pinned ayah
  const togglePinnedAyah = useCallback((ayahNum: number) => {
    setPinnedAyah(prev => {
      const newValue = prev === ayahNum ? null : ayahNum;
      if (surahNumber) {
        if (newValue === null) {
          localStorage.removeItem(`pinned-ayah-${surahNumber}`);
        } else {
          localStorage.setItem(`pinned-ayah-${surahNumber}`, JSON.stringify(newValue));
        }
      }
      return newValue;
    });
  }, [surahNumber]);

  // Load pinned ayah when surah changes
  useEffect(() => {
    if (surahNumber) {
      const stored = localStorage.getItem(`pinned-ayah-${surahNumber}`);
      setPinnedAyah(stored ? JSON.parse(stored) : null);
    }
  }, [surahNumber]);

  const goToNextAyah = useCallback(() => {
    if (focusedAyahIndex < ayahs.length - 1) {
      triggerHaptic('light');
      setFocusedAyahIndex(prev => prev + 1);
      stopAudio();
      focusScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [focusedAyahIndex, ayahs.length, stopAudio]);

  const goToPrevAyah = useCallback(() => {
    if (focusedAyahIndex > 0) {
      triggerHaptic('light');
      setFocusedAyahIndex(prev => prev - 1);
      stopAudio();
      focusScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [focusedAyahIndex, stopAudio]);

  const handlePlayPause = async () => {
    if (!surahNumber) return;
    if (isPlaying) {
      stopAudio();
    } else {
      await playAyah(Number(surahNumber), currentAyahNumber);
    }
  };

  const handleToggleMemorized = () => {
    if (!surahNumber) return;
    triggerHaptic('medium');
    if (isMemorized) {
      updateProgress(Number(surahNumber), currentAyahNumber, 0);
      toast.info('Removed from memorized');
    } else {
      updateProgress(Number(surahNumber), currentAyahNumber, 1);
      incrementDailyChallengeProgress('memorize');
      toast.success('Added to memorized!');
    }
  };

  const toggleRepeatMode = () => {
    const modes: ('none' | 'ayah' | 'surah')[] = ['none', 'ayah', 'surah'];
    const currentIndex = modes.indexOf(repeatMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setRepeatMode(nextMode);
    setSurahPlaybackIndex(focusedAyahIndex);
    
    const modeLabels = { none: 'Repeat off', ayah: 'Repeat ayah', surah: 'Repeat surah' };
    toast.info(modeLabels[nextMode]);
  };

  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: goToNextAyah,
    onSwipeRight: goToPrevAyah,
    threshold: 50,
  });

  // Fetch Bismillah translation from Surah 1 Ayah 1
  useEffect(() => {
    const loadBismillahTranslation = async () => {
      if (!surahNumber || Number(surahNumber) === 1 || Number(surahNumber) === 9) return;
      
      const data = await fetchSurah(1, false, selectedEdition?.languageCode || 'en', selectedEdition);
      if (data && data.translation.length > 0) {
        const firstAyah = data.translation.find(a => a.numberInSurah === 1);
        if (firstAyah) {
          setBismillahTranslation(firstAyah.text);
        }
      }
    };

    loadBismillahTranslation();
  }, [selectedEdition?.languageCode, selectedEdition, surahNumber, fetchSurah]);

  // Pre-fetch tajweed data whenever surah changes
  useEffect(() => {
    if (surahNumber) prefetchTajweedData(Number(surahNumber));
  }, [surahNumber]);

  useEffect(() => {
    let cancelled = false;

    // Immediately hide previous surah content — show skeletons until new data is ready
    setAyahs([]);
    setSurahReady(false);
    setFocusedAyahIndex(0);

    const loadSurah = async () => {
      if (!surahNumber) return;

      const num = Number(surahNumber);
      const lang = selectedEdition?.languageCode || 'en';

      // Fetch plain KFGQPC data only — tajweed is an overlay, not a separate text
      const plainData = await fetchSurah(num, false, lang, selectedEdition);
      if (cancelled || !plainData) return;

      const translationByAyah = new Map(plainData.translation.map(a => [a.numberInSurah, a.text] as const));
      const transliterationByAyah = new Map(plainData.transliteration.map(a => [a.numberInSurah, a.text] as const));

      // Build tajweed HTML overlay — must complete fully before displaying
      const kfgqpcAyahs = plainData.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
      const tajweedMap = await buildTajweedForSurah(num, kfgqpcAyahs);
      if (cancelled) return;

      const combinedAyahs = plainData.arabic.map((arabic) => ({
        plainArabic: arabic.text,
        tajweedHtml: tajweedMap.get(arabic.numberInSurah) || arabic.text,
        arabic: arabic.text,
        translation: translationByAyah.get(arabic.numberInSurah) || '',
        transliteration: transliterationByAyah.get(arabic.numberInSurah) || '',
        hasTajweed: tajweedMap.has(arabic.numberInSurah),
      }));

      // Atomic update: set ayahs and mark ready in same tick — no flash possible
      setAyahs(combinedAyahs);
      setSurahReady(true);
    };

    loadSurah();
    return () => { cancelled = true; };
  }, [surahNumber, fetchSurah, selectedEdition?.languageCode, selectedEdition]);

  // Update range end when ayahs load
  useEffect(() => {
    if (ayahs.length > 0 && rangeEnd === 1) {
      setRangeEnd(ayahs.length);
    }
  }, [ayahs.length, rangeEnd]);

  // Auto-play all ayahs when navigating from "continue to next surah"
  const autoPlayTriggered = useRef<string | null>(null);
  const expectedAyahCount = surah?.numberOfAyahs || 0;
  
  useEffect(() => {
    const shouldAutoPlay = sessionStorage.getItem('autoPlayNextSurah');
    if (shouldAutoPlay && ayahs.length === expectedAyahCount && expectedAyahCount > 0 && surahNumber && autoPlayTriggered.current !== surahNumber) {
      autoPlayTriggered.current = surahNumber;
      sessionStorage.removeItem('autoPlayNextSurah');
      const timer = setTimeout(() => {
        startRangePlayback(Number(surahNumber), 1, expectedAyahCount, false, 1, true);
        setShowRangeHeader(true);
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [ayahs.length, surahNumber, expectedAyahCount, startRangePlayback]);

  if (!surah) {
    return <div>Surah not found</div>;
  }

  const enterFocusMode = (index: number) => {
    setFocusedAyahIndex(index);
    setFocusMode(true);
    triggerHaptic('medium');
  };

  const exitFocusMode = () => {
    const ayahToScrollTo = focusedAyahIndex + 1;
    setSkipAnimation(true);
    setFocusMode(false);
    triggerHaptic('light');
    // Only stop audio if range playback is NOT active (let it continue in normal view)
    if (!rangePlaybackActive) {
      stopAudio();
    }
    // Scroll to the ayah that was being viewed in focus mode
    requestAnimationFrame(() => {
      const ayahElement = ayahRefs.current.get(ayahToScrollTo);
      if (ayahElement) {
        ayahElement.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
    });
  };

  // Focus mode - full screen swipeable ayah view
  if (focusMode && ayahs.length > 0) {
    const currentAyah = ayahs[focusedAyahIndex];
    const isFatihaBismillah = Number(surahNumber) === 1 && currentAyahNumber === 1;
    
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
              <p className="font-semibold text-foreground">{surah.englishName}</p>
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
              variant={isMemorized ? "gold" : "ghost"}
              size="icon"
              onClick={handleToggleMemorized}
              className={cn(
                isMemorized ? "text-secondary-foreground" : "text-muted-foreground hover:text-gold"
              )}
            >
              {isMemorized ? (
                <BookmarkCheck className="w-5 h-5" />
              ) : (
                <BookmarkPlus className="w-5 h-5" />
              )}
            </Button>
            {/* Play/Pause: direct action when range is active, otherwise open settings */}
            {rangePlaybackActive ? (
              <Button
                variant={isPlaying ? "gold" : "ghost"}
                size="icon"
                onClick={isPlaying ? handleRangePause : handleRangeResume}
                disabled={isLoading}
                className={cn(isPlaying && "animate-pulse-gold")}
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5" />
                )}
              </Button>
            ) : (
              <PlaybackControlSheet
                key={surahNumber}
                totalAyahs={ayahs.length}
                isPlaying={false}
                isLoading={isLoading}
                currentAyah={currentRangeAyah}
                onPlay={handleRangePlay}
                onPause={handleRangePause}
                onStop={handleRangeStop}
                isLastSurah={Number(surahNumber) >= 114}
              />
            )}
            {/* Minimize: exit focus mode but keep range playing */}
            <Button variant="ghost" size="icon" onClick={exitFocusMode} className="text-muted-foreground">
              <Minimize2 className="w-5 h-5" />
            </Button>
            {/* X: stop range completely and exit */}
            {rangePlaybackActive && (
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => {
                  handleRangeStop();
                  exitFocusMode();
                }} 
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
                style={{ 
                  width: `${((currentRangeAyah - rangeStart + 1) / (rangeEnd - rangeStart + 1)) * 100}%` 
                }}
              />
            </div>
          </div>
        )}

        {/* Ayah content - scrollable */}
        <div ref={focusScrollRef} className="flex-1 overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
          <div className="min-h-full p-6 flex flex-col justify-center">
            {/* Arabic text */}
            {(currentAyah.hasTajweed && useTajweed) ? (
              <div className={cn("mb-6 rounded-2xl border border-border overflow-hidden text-center")} style={{ backgroundColor: document.documentElement.dataset.solidBeigeCard === '1' ? '#e8dcc8' : '#ffffff' }}>
                <p 
                  className="tajweed-text text-center inline-block"
                  style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: isFatihaBismillah ? '2.5' : '3', padding: '1.5rem', maxWidth: '100%', whiteSpace: isFatihaBismillah ? 'nowrap' : 'normal', overflow: 'visible' }}
                  dir="rtl"
                  dangerouslySetInnerHTML={{ __html: currentAyah.tajweedHtml }}
                />
              </div>
            ) : (
              <p className="arabic-text text-foreground leading-loose mb-6 text-center" style={{ fontSize: `${1.875 * arabicFontSize}rem` }}>
                {currentAyah.plainArabic}
              </p>
            )}

            {/* Transliteration */}
            {showTransliteration && currentAyah.transliteration && (
              <p className="text-base text-primary/80 italic mb-4 text-center leading-relaxed">
                {currentAyah.transliteration}
              </p>
            )}

            {/* Translation */}
            {showTranslation && (
              <p className="text-lg text-muted-foreground text-center leading-relaxed pb-4">
                {currentAyah.translation}
              </p>
            )}
          </div>
        </div>

        {/* Navigation footer */}
        <div className="p-4 border-t border-border flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPrevAyah}
            disabled={focusedAyahIndex === 0}
            className="gap-1 w-28"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          {!rangePlaybackActive && (
            <Button
              variant={isPlaying && currentTrack?.surahNumber === Number(surahNumber) && currentTrack?.ayahNumber === currentAyahNumber ? "gold" : "secondary"}
              size="icon"
              onClick={() => {
                if (isPlaying && currentTrack?.surahNumber === Number(surahNumber) && currentTrack?.ayahNumber === currentAyahNumber) {
                  pauseAudio();
                } else {
                  playAyah(Number(surahNumber), currentAyahNumber);
                }
              }}
              disabled={isLoading}
              className="rounded-full w-10 h-10"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : isPlaying && currentTrack?.surahNumber === Number(surahNumber) && currentTrack?.ayahNumber === currentAyahNumber ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5" />
              )}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={goToNextAyah}
            disabled={focusedAyahIndex === ayahs.length - 1}
            className="gap-1 w-28"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Swipe hint */}
        <p className="text-center text-xs text-muted-foreground pb-4">
          Swipe left or right to navigate
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Fixed background image layer - uses lvh to prevent resize on mobile */}
      <div 
        className="fixed top-0 left-0 right-0 -z-10 bg-center"
        style={{ 
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
          height: '100lvh',
          minHeight: '100vh',
        }}
      />
      {/* Overlay for readability */}
      <div 
        className="fixed top-0 left-0 right-0 -z-10"
        style={{ 
          backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`,
          height: '100lvh',
          minHeight: '100vh',
        }}
      />
      
      <div className={cn("min-h-screen", !showRangeHeader && "pb-4")}>
      {showRangeHeader ? (
        <RangePlaybackHeader
          currentAyah={currentRangeAyah}
          startAyah={rangeStart}
          endAyah={rangeEnd}
          isPlaying={isPlaying}
          isLoading={isLoading}
          isLooping={globalRange?.loop ?? rangeLoop}
          repeatInfo={(globalRange?.repeatCount ?? 1) > 1 ? `${globalRange?.currentRepeat ?? 1}/${globalRange?.repeatCount ?? 1}` : undefined}
          onPause={handleRangePause}
          onResume={handleRangeResume}
          onStop={handleRangeStop}
          onBack={handleRangeHeaderBack}
        />
      ) : (
        <Header
          title={surah.englishName}
          subtitle={`${surah.numberOfAyahs} verses`}
          showBack
          rightAction={
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" onClick={() => ayahs.length > 0 && enterFocusMode(0)}>
                <Maximize2 className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setInfoDialogOpen(true)}>
                <Info className="w-5 h-5" />
              </Button>
            </div>
          }
        />
      )}

      <main className="max-w-lg mx-auto px-4 py-4">
        {/* Surah Header Card */}
        <div className="rounded-2xl p-6 mb-6" style={{ background: `linear-gradient(135deg, hsl(var(--custom-surah-header, var(--primary))), hsl(var(--custom-surah-header, var(--primary)) / 0.85))` }}>
          <div className="text-center">
            <p className="font-arabic text-4xl mb-2" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))' }}>
              {surah.name}
            </p>
            <p className="text-sm" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.8)' }}>
              {surah.summary}
            </p>
          </div>

          {/* Range Player Controls - always render using static surah data */}
            <div className="mt-5 pt-5" style={{ borderTop: '1px solid hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.2)' }}>
              {/* Toggle to show/hide range controls */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setShowRangeControls(!showRangeControls)}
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
                    <ChevronRight className={cn(
                      "w-4 h-4 transition-transform",
                      showRangeControls && "rotate-90"
                    )} />
                  </div>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRangePlay(rangeStart, rangeEnd, rangeLoop, rangeRepeatCount, rangeContinueNext);
                    setShowRangeControls(false);
                  }}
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
                  {/* Now Playing indicator */}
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
                      <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        {rangeStart}
                      </span>
                    </div>
                    <Slider
                      value={[rangeStart]}
                      onValueChange={(value) => {
                        const newStart = value[0];
                        setRangeStart(newStart);
                        if (newStart > rangeEnd) setRangeEnd(newStart);
                      }}
                      min={1}
                      max={ayahs.length || surah.numberOfAyahs}
                      step={1}
                      className="py-2"
                    />
                  </div>

                  {/* End Ayah */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-foreground font-medium">End Ayah</span>
                      <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        {rangeEnd}
                      </span>
                    </div>
                    <Slider
                      value={[rangeEnd]}
                      onValueChange={(value) => {
                        const newEnd = value[0];
                        setRangeEnd(newEnd);
                        if (newEnd < rangeStart) setRangeStart(newEnd);
                      }}
                      min={1}
                      max={ayahs.length || surah.numberOfAyahs}
                      step={1}
                      className="py-2"
                    />
                  </div>

                  {/* Repeat Each Ayah */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Repeat1 className={cn(
                          "w-4 h-4",
                          rangeRepeatCount > 1 ? "text-primary" : "text-muted-foreground"
                        )} />
                        <span className="text-sm text-foreground font-medium">Repeat Each Ayah</span>
                      </div>
                      <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        {rangeRepeatCount}x
                      </span>
                    </div>
                    <Slider
                      value={[rangeRepeatCount]}
                      onValueChange={(value) => setRangeRepeatCount(value[0])}
                      min={1}
                      max={5}
                      step={1}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground px-1">
                      <span>1x</span>
                      <span>2x</span>
                      <span>3x</span>
                      <span>4x</span>
                      <span>5x</span>
                    </div>
                  </div>

                  {/* Range summary */}
                  <div className="bg-muted/50 rounded-xl p-3 text-center">
                    <p className="text-sm text-muted-foreground">Selected Range</p>
                    <p className="text-lg font-semibold text-foreground">
                      Ayah {rangeStart} → {rangeEnd}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {rangeEnd - rangeStart + 1} {rangeEnd - rangeStart + 1 === 1 ? 'verse' : 'verses'}
                      {rangeRepeatCount > 1 && ` • ${rangeRepeatCount}x each`}
                    </p>
                  </div>

                  {/* Loop & Next Surah Toggles */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const newVal = !rangeLoop;
                        setRangeLoop(newVal);
                        if (newVal) setRangeContinueNext(false);
                      }}
                      className={cn(
                        "relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center",
                        rangeLoop
                          ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.02]"
                          : "bg-muted/40 text-muted-foreground border-border/50"
                      )}
                    >
                      {rangeLoop && (
                        <span className="absolute top-2 right-2 bg-primary-foreground/20 rounded-full p-0.5">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center",
                        rangeLoop ? "bg-primary-foreground/20" : "bg-muted"
                      )}>
                        <RotateCcw className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-semibold">Loop</span>
                      <span className={cn("text-xs", rangeLoop ? "text-primary-foreground/80" : "text-muted-foreground")}>
                        Repeat range
                      </span>
                    </button>

                    {Number(surahNumber) < 114 && (
                      <button
                        type="button"
                        onClick={() => {
                          const newVal = !rangeContinueNext;
                          setRangeContinueNext(newVal);
                          if (newVal) setRangeLoop(false);
                        }}
                        className={cn(
                          "relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center",
                          rangeContinueNext
                            ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.02]"
                            : "bg-muted/40 text-muted-foreground border-border/50"
                        )}
                      >
                        {rangeContinueNext && (
                          <span className="absolute top-2 right-2 bg-primary-foreground/20 rounded-full p-0.5">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center",
                          rangeContinueNext ? "bg-primary-foreground/20" : "bg-muted"
                        )}>
                          <SkipForward className="w-5 h-5" />
                        </div>
                        <span className="text-sm font-semibold">Next Surah</span>
                        <span className={cn("text-xs", rangeContinueNext ? "text-primary-foreground/80" : "text-muted-foreground")}>
                          Auto-continue
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2">
                    {rangePlaybackActive && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRangeStop}
                        className="flex-1 bg-card text-foreground border-border"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Stop
                      </Button>
                    )}
                    <Button
                      variant={rangePlaybackActive && isPlaying ? "destructive" : "default"}
                      size="sm"
                      onClick={() => {
                        if (rangePlaybackActive) {
                          if (isPlaying) {
                            handleRangePause();
                          } else {
                            handleRangeResume();
                          }
                        } else {
                          handleRangePlay(rangeStart, rangeEnd, rangeLoop, rangeRepeatCount, rangeContinueNext);
                        }
                        setShowRangeControls(false);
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
        </div>

        {/* View Mode Toggle with Surah Navigation */}
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => {
              if (surah.number > 1) {
                navigate(`/surah/${surah.number - 1}`);
              }
            }}
            disabled={surah.number <= 1}
            className="shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <WordByWordToggle
            isWordByWord={wordByWordMode}
            onToggle={() => {
              if (loading) return;
              const newValue = !wordByWordMode;
              setWordByWordMode(newValue);
              localStorage.setItem('quran-wbw-mode', JSON.stringify(newValue));
              triggerHaptic('light');
            }}
          />

          <Button
            variant="secondary"
            size="icon"
            onClick={() => {
              if (surah.number < 114) {
                navigate(`/surah/${surah.number + 1}`);
              }
            }}
            disabled={surah.number >= 114}
            className="shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        {/* Bismillah */}
        {surah.number !== 1 && surah.number !== 9 && (
          <div className="text-center py-6 mb-4">
            <p className="font-arabic text-2xl text-foreground">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>
            {showTranslation && bismillahTranslation && (
              <p className="text-muted-foreground text-sm mt-2">
                {bismillahTranslation}
              </p>
            )}
          </div>
        )}

        {/* Ayahs */}
        {(!surahReady || loading) ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12 text-destructive">
            <p>{error}</p>
            <Button 
              variant="outline" 
              onClick={() => window.location.reload()}
              className="mt-4"
            >
              Try Again
            </Button>
          </div>
        ) : (
          <div ref={virtualContainerRef} className="space-y-4">
            {shouldVirtualize && <div style={{ height: spacerTopHeight }} />}
            {ayahs.map((ayah, index) => {
              // Skip items outside visible range when virtualized
              if (shouldVirtualize && (index < visibleRange.start || index >= visibleRange.end)) return null;
              
              return (
                <div 
                  key={index} 
                  ref={(el) => {
                    if (el) ayahRefs.current.set(index + 1, el);
                  }}
                  onClick={() => !wordByWordMode && enterFocusMode(index)}
                  className={cn(!wordByWordMode && "cursor-pointer")}
                >
                  {wordByWordMode ? (
                    <AyahWordByWord
                      surahNumber={Number(surahNumber)}
                      ayahNumber={index + 1}
                      index={index}
                      isCurrentlyPlaying={rangePlaybackActive && currentRangeAyah === index + 1}
                      skipAnimation={skipAnimation}
                    />
                  ) : (
                    <AyahCard
                      surahNumber={Number(surahNumber)}
                      ayahNumber={index + 1}
                      arabicText={useTajweed && ayah.hasTajweed ? ayah.tajweedHtml : ayah.plainArabic}
                      translation={ayah.translation}
                      transliteration={ayah.transliteration}
                      isTajweed={useTajweed && ayah.hasTajweed}
                      index={index}
                      isCurrentlyPlaying={rangePlaybackActive && currentRangeAyah === index + 1}
                      isRangePlaybackActive={rangePlaybackActive}
                      isPinned={pinnedAyah === index + 1}
                      onTogglePin={togglePinnedAyah}
                      skipAnimation={skipAnimation}
                      solidWhiteCard={solidWhiteCard}
                      solidBeigeCard={solidBeigeCard}
                    />
                  )}
                </div>
              );
            })}
            {shouldVirtualize && <div style={{ height: spacerBottomHeight }} />}
          </div>
        )}
      </main>

      {/* Surah Info Dialog */}
      <SurahInfoDialog
        open={infoDialogOpen}
        onOpenChange={setInfoDialogOpen}
        surahNumber={surah.number}
        surahName={surah.englishName}
        arabicName={surah.name}
        revelationType={surah.revelationType}
        numberOfAyahs={surah.numberOfAyahs}
      />

      
      </div>
    </>
  );
};

export default SurahPage;