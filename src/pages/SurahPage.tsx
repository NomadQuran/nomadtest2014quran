import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Info, ChevronLeft, ChevronRight, Maximize2, Play, ArrowUp } from 'lucide-react';
import Header from '@/components/layout/Header';

import AyahCard from '@/components/surah/AyahCard';
import AyahWordByWord from '@/components/surah/AyahWordByWord';
import WordByWordToggle from '@/components/surah/WordByWordToggle';
import SurahInfoDialog from '@/components/surah/SurahInfoDialog';
import RangePlaybackHeader from '@/components/surah/RangePlaybackHeader';
import RangePlayerControls from '@/components/surah/RangePlayerControls';
import FocusModeView from '@/components/surah/FocusModeView';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { surahList, surahMap } from '@/data/surahs';
import { useQuranData } from '@/hooks/useQuranData';
import { useQuran } from '@/context/QuranContext';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { useAudio } from '@/context/AudioContext';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';
import { buildTajweedForSurah, prefetchTajweedData } from '@/lib/tajweedOverlay';
import NomadMenu, { recordSurahVisit, toggleAyahBookmark } from '@/components/home/NomadMenu';
import SurahDisplayToggles from '@/components/surah/SurahDisplayToggles';

// Phase 1: Measured windowed virtualization. Each AyahWrapper reports its
// rendered height to a shared heights map via ResizeObserver. The page only
// mounts cards inside [windowStart, windowEnd]; everything else is replaced
// by accurately-sized top/bottom spacers, eliminating the giant shrinking
// spacer that caused mid-scroll layout corrections.

const AyahWrapper = React.memo(({ index, ayahRefs, wordByWordMode, onEnterFocusMode, onMeasure, children }: {
  index: number;
  ayahRefs: React.MutableRefObject<Map<number, HTMLDivElement>>;
  wordByWordMode: boolean;
  onEnterFocusMode: (i: number) => void;
  onMeasure: (index: number, height: number) => void;
  children: React.ReactNode;
}) => {
  const innerRef = useRef<HTMLDivElement | null>(null);

  const refCb = useCallback((el: HTMLDivElement | null) => {
    innerRef.current = el;
    if (el) ayahRefs.current.set(index, el);
    else ayahRefs.current.delete(index);
  }, [index, ayahRefs]);

  // Observe own size and report up. ResizeObserver fires once on mount with
  // the final layout height, so we get accurate measurements without polling.
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect.height;
      if (h && h > 0) onMeasure(index, h);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, onMeasure]);

  const handleClick = useCallback(() => {
    if (!wordByWordMode) onEnterFocusMode(index);
  }, [wordByWordMode, onEnterFocusMode, index]);

  return (
    <div
      ref={refCb}
      onClick={handleClick}
      className={cn(!wordByWordMode && "cursor-pointer")}
      // contain: layout style — keep layout effects scoped per row but skip
      // content-visibility (the JS window already prevents off-screen mounts,
      // and c-v's intrinsic-size estimation was the source of jitter).
      style={{ contain: 'layout style' }}
    >
      {children}
    </div>
  );
});
AyahWrapper.displayName = 'AyahWrapper';

// Phase 6: dedicated memoized row to keep React reconciliation cheap during
// scroll. The inline map closure used to recreate every prop object on each
// scroll-driven setWindowRange, defeating React.memo on AyahCard. Stable
// props + React.memo means only rows whose inputs actually changed re-render.
type AyahData = { plainArabic: string; tajweedHtml: string; arabic: string; translation: string; transliteration: string; hasTajweed?: boolean };

interface AyahRowProps {
  ayah: AyahData;
  index: number;
  ayahNum: number;
  surahNum: number;
  wordByWordMode: boolean;
  isAyahPlaying: boolean;
  isThisPlaying: boolean;
  isThisLoading: boolean;
  isCurrentAyah: boolean;
  rangePlaybackActive: boolean;
  isPinned: boolean;
  skipAnimation: boolean;
  solidWhiteCard: boolean;
  solidBeigeCard: boolean;
  ayahCardOpacity: number;
  memorizedLevel: number;
  showTransliteration: boolean;
  showTranslation: boolean;
  useTajweed: boolean;
  tajweedColorMode: 'dark' | 'light';
  arabicFontSize: number;
  tajweedFontSize: number;
  ayahRefs: React.MutableRefObject<Map<number, HTMLDivElement>>;
  onEnterFocusMode: (i: number) => void;
  onMeasure: (index: number, height: number) => void;
  onTogglePin: (n: number) => void;
  onUpdateProgress: (s: number, a: number, l: number) => void;
  onPlayAyah: (s: number, a: number) => Promise<void>;
  onStopAudio: () => void;
}

const AyahRow = React.memo(({
  ayah, index, ayahNum, surahNum, wordByWordMode, isAyahPlaying,
  isThisPlaying, isThisLoading, isCurrentAyah, rangePlaybackActive,
  isPinned, skipAnimation, solidWhiteCard, solidBeigeCard, ayahCardOpacity,
  memorizedLevel, showTransliteration, showTranslation, useTajweed, tajweedColorMode,
  arabicFontSize, tajweedFontSize, ayahRefs, onEnterFocusMode, onMeasure,
  onTogglePin, onUpdateProgress, onPlayAyah, onStopAudio,
}: AyahRowProps) => (
  <div style={{ marginBottom: 16 }}>
    <AyahWrapper
      index={index}
      ayahRefs={ayahRefs}
      wordByWordMode={wordByWordMode}
      onEnterFocusMode={onEnterFocusMode}
      onMeasure={onMeasure}
    >
      {wordByWordMode ? (
        <AyahWordByWord
          surahNumber={surahNum}
          ayahNumber={ayahNum}
          index={index}
          isCurrentlyPlaying={isAyahPlaying}
          skipAnimation={skipAnimation}
          memorizedLevel={memorizedLevel}
          showTransliteration={showTransliteration}
          showTranslation={showTranslation}
          isThisPlaying={isThisPlaying}
          isThisLoading={isThisLoading}
          onPlayAyah={onPlayAyah}
          onStopAudio={onStopAudio}
          onUpdateProgress={onUpdateProgress}
        />
      ) : (
        <AyahCard
          surahNumber={surahNum}
          ayahNumber={ayahNum}
          arabicText={useTajweed && ayah.hasTajweed ? ayah.tajweedHtml : ayah.plainArabic}
          translation={ayah.translation}
          transliteration={ayah.transliteration}
          isTajweed={useTajweed && ayah.hasTajweed}
          index={index}
          isCurrentlyPlaying={isAyahPlaying}
          isRangePlaybackActive={rangePlaybackActive}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          skipAnimation={skipAnimation}
          solidWhiteCard={solidWhiteCard}
          solidBeigeCard={solidBeigeCard}
          ayahCardOpacity={ayahCardOpacity}
          memorizedLevel={memorizedLevel}
          showTransliteration={showTransliteration}
          showTranslation={showTranslation}
          useTajweed={useTajweed}
          tajweedColorMode={tajweedColorMode}
          arabicFontSize={arabicFontSize}
          tajweedFontSize={tajweedFontSize}
          onUpdateProgress={onUpdateProgress}
          isThisPlaying={isThisPlaying}
          isThisLoading={isThisLoading}
          isCurrentAyah={isCurrentAyah}
          onPlayAyah={onPlayAyah}
          onStopAudio={onStopAudio}
        />
      )}
    </AyahWrapper>
  </div>
));
AyahRow.displayName = 'AyahRow';


const SurahPage: React.FC = () => {
  const { surahNumber } = useParams<{ surahNumber: string }>();
  const surahNum = useMemo(() => Number(surahNumber), [surahNumber]);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [ayahs, setAyahs] = useState<{ plainArabic: string; tajweedHtml: string; arabic: string; translation: string; transliteration: string; hasTajweed?: boolean }[]>([]);
  const [surahReady, setSurahReady] = useState(false);
  // Phase 1 windowed virtualization state. heightsRef holds measured per-row
  // heights; heightsVersion bumps to trigger spacer recompute when sizes
  // change. windowRange is the slice of indices currently mounted.
  const DEFAULT_ROW_HEIGHT = 560;
  const ROW_GAP = 16; // matches marginBottom on each rendered row
  const OVERSCAN_PX = 1500; // ~3 cards above & below viewport
  const heightsRef = useRef<Map<number, number>>(new Map());
  const [heightsVersion, setHeightsVersion] = useState(0);
  // Coalesce many ResizeObserver fires (e.g. 6-12 cards mounting in one frame)
  // into a single state bump per animation frame.
  const heightsBumpRafRef = useRef<number | null>(null);
  const computeWindowRef = useRef<(() => void) | null>(null);
  const [windowRange, setWindowRange] = useState<{ start: number; end: number }>({ start: 0, end: 12 });
  const [bismillahTranslation, setBismillahTranslation] = useState<string>('');
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [nomadMenuOpen, setNomadMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [focusedAyahIndex, setFocusedAyahIndex] = useState(0);
  const [repeatMode, setRepeatMode] = useState<'none' | 'ayah' | 'surah'>('none');
  const focusScrollRef = useRef<HTMLDivElement>(null);
  const [surahPlaybackIndex, setSurahPlaybackIndex] = useState(0);
  
  // Range playback state — supports cross-surah ranges (e.g. Surah 2 Ayah 30 → Surah 5 Ayah 10)
  const [rangeStartSurah, setRangeStartSurah] = useState(surahNum);
  const [rangeStartAyah, setRangeStartAyah] = useState(1);
  const [rangeEndSurah, setRangeEndSurah] = useState(surahNum);
  const [rangeEndAyah, setRangeEndAyah] = useState(() => {
    const s = surahMap.get(surahNum);
    return s?.numberOfAyahs || 1;
  });
  // Legacy aliases for the in-surah header / focus mode (which only show
  // an ayah-window for the current surah).
  const rangeStart = rangeStartSurah === surahNum ? rangeStartAyah : 1;
  const rangeEnd = rangeEndSurah === surahNum
    ? rangeEndAyah
    : (surahMap.get(surahNum)?.numberOfAyahs || 1);
  const setRangeStart = (v: number) => { setRangeStartSurah(surahNum); setRangeStartAyah(v); };
  const setRangeEnd = (v: number) => { setRangeEndSurah(surahNum); setRangeEndAyah(v); };

  // Listen for open-nomad-menu event (e.g. from bookmark toast)
  useEffect(() => {
    const openMenu = () => setNomadMenuOpen(true);
    window.addEventListener('open-nomad-menu', openMenu);
    return () => window.removeEventListener('open-nomad-menu', openMenu);
  }, []);

  // Reset range controls when surah changes
  useEffect(() => {
    const s = surahMap.get(surahNum);
    const total = s?.numberOfAyahs || 1;
    setRangeStartSurah(surahNum);
    setRangeStartAyah(1);
    setRangeEndSurah(surahNum);
    setRangeEndAyah(total);
    // Clear stale DOM refs from previous surah
    ayahRefs.current.clear();
  }, [surahNumber, surahNum]);
  const [rangeLoop, setRangeLoop] = useState(true);
  const [showRangeHeader, setShowRangeHeader] = useState(false);
  const [showRangeControls, setShowRangeControls] = useState(false);
  const [rangeRepeatCount, setRangeRepeatCount] = useState(1);
  const [wordByWordMode, setWordByWordMode] = useState(() => {
    const saved = localStorage.getItem('quran-wbw-mode');
    return saved ? JSON.parse(saved) : false;
  });
  
  // Pinned ayahs state (multiple pins per surah)
  const [skipAnimation, setSkipAnimation] = useState(false);
  const [pinnedAyahs, setPinnedAyahs] = useState<Set<number>>(() => {
    if (!surahNumber) return new Set();
    try {
      const stored = localStorage.getItem(`pinned-ayahs-${surahNumber}`);
      return stored ? new Set(JSON.parse(stored) as number[]) : new Set();
    } catch { return new Set(); }
  });
  
  const ayahRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  
  
  // Lift DOM reads out of render - compute once per surah load
  const [solidWhiteCard, setSolidWhiteCard] = useState(false);
  const [solidBeigeCard, setSolidBeigeCard] = useState(false);
  const [ayahCardOpacity, setAyahCardOpacity] = useState(() => {
    return parseFloat(localStorage.getItem('ayah-card-opacity') || '0.85');
  });
  
  useEffect(() => {
    setSolidWhiteCard(document.documentElement.dataset.solidWhiteCard === '1');
    setSolidBeigeCard(document.documentElement.dataset.solidBeigeCard === '1');
    setAyahCardOpacity(parseFloat(localStorage.getItem('ayah-card-opacity') || '0.85'));
  }, [surahNumber]);

  const { loading, error, fetchSurah, fetchBismillahTranslation } = useQuranData();

  const virtualContainerRef = useRef<HTMLDivElement>(null);

  const { useTajweed, setUseTajweed, tajweedColorMode, selectedEdition, progress, updateProgress, showTranslation, setShowTranslation, showTransliteration, setShowTransliteration, arabicFontSize, tajweedFontSize } = useQuran();

  // Persist + broadcast solid card toggles. Mirrors logic in
  // ExtendedThemeSelector so the in-surah popover stays in sync with the
  // settings page and ThemeInitializer.
  const applySolidWhite = useCallback((v: boolean) => {
    setSolidWhiteCard(v);
    localStorage.setItem('ayah-card-solid-white', v ? 'true' : 'false');
    document.documentElement.dataset.solidWhiteCard = v ? '1' : '0';
    if (v) {
      // Mutually exclusive with beige
      setSolidBeigeCard(false);
      localStorage.setItem('ayah-card-solid-beige', 'false');
      document.documentElement.dataset.solidBeigeCard = '0';
    }
  }, []);
  const applySolidBeige = useCallback((v: boolean) => {
    setSolidBeigeCard(v);
    localStorage.setItem('ayah-card-solid-beige', v ? 'true' : 'false');
    document.documentElement.dataset.solidBeigeCard = v ? '1' : '0';
    if (v) {
      setSolidWhiteCard(false);
      localStorage.setItem('ayah-card-solid-white', 'false');
      document.documentElement.dataset.solidWhiteCard = '0';
    }
  }, []);
  const { isAuthenticated, updateSettings } = useProfile();
  const showTransliterationRef = useRef(showTransliteration);
  showTransliterationRef.current = showTransliteration;

  // Pre-compute progress lookup map: O(n) once instead of O(n) per card
  const progressMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of progress) {
      map.set(`${p.surahNumber}:${p.ayahNumber}`, p.level);
    }
    return map;
  }, [progress]);

  const surah = surahMap.get(surahNum);
  const currentAyahNumber = focusedAyahIndex + 1;
  const currentAyahLevel = progressMap.get(`${surahNum}:${currentAyahNumber}`) ?? 0;
  const isMemorized = currentAyahLevel >= 1;

  // Global audio engine
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback: globalRange, startRangePlayback, stopRangePlayback } = useAudio();

  // Derive range state from global audio
  const rangePlaybackActive = globalRange !== null && globalRange.surahNumber === surahNum;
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
      // Make sure the target ayah is mounted (progressive render may not
      // have reached it yet on long surahs).
      ensureMounted(currentRangeAyah - 1);
      // Small delay to ensure DOM is ready, especially on loop restart
      const timer = setTimeout(() => {
        const ayahElement = ayahRefs.current.get(currentRangeAyah);
        if (ayahElement) {
          ayahElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [currentRangeAyah, rangePlaybackActive, focusMode, ayahs.length]);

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
        playAyah(surahNum, currentAyahNumber);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, repeatMode, focusMode, surahNumber, currentAyahNumber, playAyah, rangePlaybackActive]);

  // Auto-play when surah playback index changes in surah repeat mode
  useEffect(() => {
    if (repeatMode === 'surah' && surahNumber && !rangePlaybackActive) {
      playAyah(surahNum, surahPlaybackIndex + 1);
    }
  }, [surahPlaybackIndex]);

  // Range playback controls — delegate to global AudioContext.
  // Single-surah path used by FocusModeView's PlaybackControlSheet.
  const handleRangePlay = useCallback((
    start: number,
    end: number,
    loop: boolean,
    repeatCount: number = 1,
    _continueNextSurah: boolean = false,
  ) => {
    if (!surahNumber) return;
    setRangeStartSurah(surahNum);
    setRangeStartAyah(start);
    setRangeEndSurah(surahNum);
    setRangeEndAyah(end);
    setRangeLoop(loop);
    startRangePlayback(surahNum, start, surahNum, end, loop, repeatCount);
    setShowRangeHeader(true);
    setShowRangeControls(false);
    const repeatInfo = repeatCount > 1 ? ` • ${repeatCount}x each` : '';
    toast.info(`Playing ayahs ${start} to ${end}${loop ? ' (looping)' : ''}${repeatInfo}`);
  }, [surahNumber, startRangePlayback, surahNum]);

  // Cross-surah path used by RangePlayerControls.
  const handleRangePlayCrossSurah = useCallback(() => {
    if (!surahNumber) return;
    startRangePlayback(rangeStartSurah, rangeStartAyah, rangeEndSurah, rangeEndAyah, rangeLoop, rangeRepeatCount);
    setShowRangeHeader(true);
    setShowRangeControls(false);
    const startName = surahMap.get(rangeStartSurah)?.englishName || `Surah ${rangeStartSurah}`;
    const endName = surahMap.get(rangeEndSurah)?.englishName || `Surah ${rangeEndSurah}`;
    const sameSurah = rangeStartSurah === rangeEndSurah;
    const summary = sameSurah
      ? `${startName} ${rangeStartAyah}–${rangeEndAyah}`
      : `${startName} ${rangeStartAyah} → ${endName} ${rangeEndAyah}`;
    const repeatInfo = rangeRepeatCount > 1 ? ` • ${rangeRepeatCount}x each` : '';
    toast.info(`Playing ${summary}${rangeLoop ? ' (looping)' : ''}${repeatInfo}`);
  }, [surahNumber, startRangePlayback, rangeStartSurah, rangeStartAyah, rangeEndSurah, rangeEndAyah, rangeLoop, rangeRepeatCount]);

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

  const handleToggleRangeControls = useCallback(() => {
    setShowRangeControls(prev => !prev);
  }, []);

  const handleRangePlayAndClose = useCallback(() => {
    handleRangePlayCrossSurah();
    setShowRangeControls(false);
  }, [handleRangePlayCrossSurah]);

  // Sync pins to ayah-bookmarks for NomadMenu
  const syncPinsToBookmarks = useCallback((surahNum: number, pins: Set<number>) => {
    try {
      const raw = localStorage.getItem('ayah-bookmarks');
      let bookmarks: { surahNumber: number; ayahNumber: number; timestamp: number }[] = raw ? JSON.parse(raw) : [];
      // Remove existing bookmarks for this surah
      bookmarks = bookmarks.filter(b => b.surahNumber !== surahNum);
      // Add all current pins
      for (const ayahNum of pins) {
        bookmarks.unshift({ surahNumber: surahNum, ayahNumber: ayahNum, timestamp: Date.now() });
      }
      localStorage.setItem('ayah-bookmarks', JSON.stringify(bookmarks));
    } catch {}
  }, []);

  // Toggle pinned ayah (multiple allowed)
  const togglePinnedAyah = useCallback((ayahNum: number) => {
    setPinnedAyahs(prev => {
      const next = new Set(prev);
      if (next.has(ayahNum)) {
        next.delete(ayahNum);
      } else {
        next.add(ayahNum);
      }
      if (surahNumber) {
        if (next.size === 0) {
          localStorage.removeItem(`pinned-ayahs-${surahNumber}`);
        } else {
          localStorage.setItem(`pinned-ayahs-${surahNumber}`, JSON.stringify([...next]));
        }
        // Sync pins to ayah-bookmarks for NomadMenu
        syncPinsToBookmarks(Number(surahNumber), next);
        
        // Sync pinned ayahs and bookmarks to cloud
        if (isAuthenticated) {
          // Build full pinned_ayahs map from localStorage
          const pinnedMap: Record<string, number[]> = {};
          for (let i = 1; i <= 114; i++) {
            try {
              const stored = localStorage.getItem(`pinned-ayahs-${i}`);
              if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  pinnedMap[String(i)] = parsed;
                }
              }
            } catch {}
          }
          // Update current surah in the map
          if (next.size === 0) {
            delete pinnedMap[surahNumber];
          } else {
            pinnedMap[surahNumber] = [...next];
          }
          
          const bookmarksRaw = localStorage.getItem('ayah-bookmarks');
          const bookmarks = bookmarksRaw ? JSON.parse(bookmarksRaw) : [];
          
          updateSettings({ 
            pinned_ayahs: pinnedMap as any, 
            ayah_bookmarks: bookmarks as any 
          });
        }
      }
      return next;
    });
  }, [surahNumber, isAuthenticated, updateSettings, syncPinsToBookmarks]);

  // Load pinned ayahs when surah changes
  useEffect(() => {
    if (surahNumber) {
      try {
        const stored = localStorage.getItem(`pinned-ayahs-${surahNumber}`);
        setPinnedAyahs(stored ? new Set(JSON.parse(stored) as number[]) : new Set());
      } catch { setPinnedAyahs(new Set()); }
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
      await playAyah(surahNum, currentAyahNumber);
    }
  };

  const handleToggleMemorized = () => {
    if (!surahNumber) return;
    triggerHaptic('medium');
    if (isMemorized) {
      updateProgress(surahNum, currentAyahNumber, 0);
      toast.info('Removed from memorized');
    } else {
      updateProgress(surahNum, currentAyahNumber, 1);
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




  // Fetch Bismillah translation using lightweight cached fetch
  useEffect(() => {
    if (!surahNumber || surahNum === 1 || surahNum === 9) return;
    
    fetchBismillahTranslation(selectedEdition?.languageCode || 'en', selectedEdition)
      .then(text => { if (text) setBismillahTranslation(text); })
      .catch(() => {});
  }, [selectedEdition?.languageCode, selectedEdition, surahNumber, fetchBismillahTranslation]);

  // Pre-fetch tajweed data only when tajweed is enabled
  useEffect(() => {
    if (surahNumber && useTajweed) prefetchTajweedData(surahNum);
  }, [surahNumber, useTajweed]);

  useEffect(() => {
    let cancelled = false;

    // Immediately hide previous surah content — show skeletons until new data is ready
    setAyahs([]);
    setSurahReady(false);
    heightsRef.current.clear();
    setWindowRange({ start: 0, end: 12 });
    setFocusedAyahIndex(0);

    const loadSurah = async () => {
      if (!surahNumber) return;

      const num = surahNum;
      const lang = selectedEdition?.languageCode || 'en';

      // Always fetch transliteration so it's available when toggled on
      const plainData = await fetchSurah(num, false, lang, selectedEdition, { skipTransliteration: false });
      if (cancelled || !plainData) return;

      const translationByAyah = new Map(plainData.translation.map(a => [a.numberInSurah, a.text] as const));
      const transliterationByAyah = new Map(plainData.transliteration.map(a => [a.numberInSurah, a.text] as const));

      // Show plain text immediately — tajweed overlay will be applied async
      const initialAyahs = plainData.arabic.map((arabic) => ({
        plainArabic: arabic.text,
        tajweedHtml: arabic.text, // placeholder until tajweed loads
        arabic: arabic.text,
        translation: translationByAyah.get(arabic.numberInSurah) || '',
        transliteration: transliterationByAyah.get(arabic.numberInSurah) || '',
        hasTajweed: false,
      }));

      // When tajweed is OFF, plain text is final — paint immediately.
      // When tajweed is ON, build the overlay BEFORE first paint so row
      // heights are stable from the first frame. Swapping plain → tajweed
      // mid-scroll caused every measured height to change at once, which
      // shifted the virtual top spacer and made the page jump.
      if (useTajweed) {
        const kfgqpcAyahs = plainData.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
        try {
          const tajweedMap = await buildTajweedForSurah(num, kfgqpcAyahs);
          if (cancelled) return;
          if (tajweedMap.size > 0) {
            const withTajweed = initialAyahs.map((ayah, i) => {
              const tajweedHtml = tajweedMap.get(i + 1);
              return tajweedHtml ? { ...ayah, tajweedHtml, hasTajweed: true } : ayah;
            });
            setAyahs(withTajweed);
          } else {
            setAyahs(initialAyahs);
          }
        } catch {
          setAyahs(initialAyahs);
        }
      } else {
        setAyahs(initialAyahs);
      }
      setSurahReady(true);
      recordSurahVisit(num);
    };

    loadSurah();
    return () => { cancelled = true; };
    // Note: `useTajweed` is intentionally NOT in deps. Toggling tajweed is
    // handled by the dedicated effect below which swaps the overlay in
    // place with scroll-anchor preservation, instead of refetching the
    // whole surah and resetting scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, surahNum, fetchSurah, selectedEdition?.languageCode, selectedEdition]);

  // Smooth tajweed toggle: when `useTajweed` flips after the surah is
  // already on screen, build (or strip) the overlay and merge it into the
  // existing ayah array WITHOUT remounting / clearing scroll. We capture
  // the topmost on-screen ayah's viewport offset before the swap, then
  // after layout settles we scroll by the delta so the same ayah stays
  // pinned to the same screen position — no jumps.
  const prevUseTajweedRef = useRef(useTajweed);
  useEffect(() => {
    if (prevUseTajweedRef.current === useTajweed) return;
    prevUseTajweedRef.current = useTajweed;
    if (!surahReady || ayahs.length === 0) return;

    let cancelled = false;

    // 1. Capture anchor: topmost ayah whose bottom is below viewport top.
    let anchor: { num: number; offset: number } | null = null;
    for (let n = 1; n <= ayahs.length; n++) {
      const el = ayahRefs.current.get(n);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0) { anchor = { num: n, offset: r.top }; break; }
    }

    // (restore happens inline inside applyNext's tick loop below)

    const applyNext = (next: typeof ayahs) => {
      if (cancelled) return;
      setAyahs(next);
      // Restore anchor on subsequent frames, but bail as soon as layout is
      // stable (two frames with sub-pixel delta). The old 24-frame
      // unconditional loop locked the main thread for ~400ms whenever
      // tajweed toggled and fought every ResizeObserver fire.
      let frames = 0;
      let stable = 0;
      const tick = () => {
        if (cancelled) return;
        if (!anchor) return;
        const el = ayahRefs.current.get(anchor.num);
        if (el) {
          const r = el.getBoundingClientRect();
          const delta = r.top - anchor.offset;
          if (Math.abs(delta) > 0.5) {
            window.scrollBy(0, delta);
            stable = 0;
          } else {
            stable++;
          }
        }
        if (stable < 2 && frames++ < 8) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    if (useTajweed) {
      // Tajweed ON — fetch (cached) overlay and merge. Only spawn new ayah
      // objects for rows whose overlay actually changes; reuse identical
      // references for the rest so React.memo on AyahRow short-circuits.
      const kfgqpcAyahs = ayahs.map((a, i) => ({ verse: i + 1, text: a.plainArabic }));
      buildTajweedForSurah(surahNum, kfgqpcAyahs).then((tajweedMap) => {
        if (cancelled) return;
        if (tajweedMap.size === 0) return;
        let changed = false;
        const next = ayahs.map((ayah, i) => {
          const html = tajweedMap.get(i + 1);
          if (!html) return ayah;
          if (ayah.hasTajweed && ayah.tajweedHtml === html) return ayah;
          changed = true;
          return { ...ayah, tajweedHtml: html, hasTajweed: true };
        });
        if (!changed) return;
        applyNext(next);
      }).catch(() => {});
    } else {
      // Tajweed OFF — strip overlay back to plain. Skip rows that are
      // already plain so their object identity is preserved.
      let changed = false;
      const next = ayahs.map((a) => {
        if (!a.hasTajweed && a.tajweedHtml === a.plainArabic) return a;
        changed = true;
        return { ...a, hasTajweed: false, tajweedHtml: a.plainArabic };
      });
      if (!changed) return;
      applyNext(next);
    }

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useTajweed, surahReady, surahNum]);

  // Phase 1: Measured windowed virtualization. Compute the visible window
  // from scroll position + measured per-ayah heights. Only ayahs in
  // [windowRange.start, windowRange.end) are rendered; everything else is
  // replaced by accurately-sized top/bottom spacer divs.
  const onMeasure = useCallback((idx: number, height: number) => {
    const prev = heightsRef.current.get(idx);
    // Snap to whole pixels and require >2px change to avoid feedback loops.
    const next = Math.round(height);
    if (prev && Math.abs(prev - next) < 2) return;
    heightsRef.current.set(idx, next);
    // Recompute the visible window directly (no listener teardown).
    computeWindowRef.current?.();
    // Coalesce spacer-re-render bumps so 6-12 cards mounting at once
    // produce a single state update per frame instead of a cascade.
    if (heightsBumpRafRef.current !== null) return;
    heightsBumpRafRef.current = requestAnimationFrame(() => {
      heightsBumpRafRef.current = null;
      setHeightsVersion((v) => v + 1);
    });
  }, []);

  // Force the window to include a target index (used for deep-link scroll,
  // range-playback auto-scroll, etc.).
  const ensureMounted = useCallback((targetIdx0Based: number) => {
    setWindowRange((r) => {
      if (targetIdx0Based >= r.start && targetIdx0Based < r.end) return r;
      const start = Math.max(0, targetIdx0Based - 4);
      const end = targetIdx0Based + 6;
      return { start, end };
    });
  }, []);

  useEffect(() => {
    if (!surahReady || ayahs.length === 0) return;
    const total = ayahs.length;

    let rafId: number | null = null;

    const compute = () => {
      const container = virtualContainerRef.current;
      if (!container) return;
      const containerTop = container.getBoundingClientRect().top + window.scrollY;
      const scrollTop = window.scrollY;
      const viewportH = window.innerHeight;
      const topBound = Math.max(0, scrollTop - containerTop - OVERSCAN_PX);
      const bottomBound = scrollTop - containerTop + viewportH + OVERSCAN_PX;

      let acc = 0;
      let start = 0;
      for (let i = 0; i < total; i++) {
        const h = (heightsRef.current.get(i) ?? DEFAULT_ROW_HEIGHT) + ROW_GAP;
        if (acc + h > topBound) { start = i; break; }
        acc += h;
        start = i + 1;
      }
      let end = start;
      let acc2 = acc;
      for (let i = start; i < total; i++) {
        if (acc2 > bottomBound) break;
        acc2 += (heightsRef.current.get(i) ?? DEFAULT_ROW_HEIGHT) + ROW_GAP;
        end = i + 1;
      }
      // Ensure at least 6 cards rendered (small surahs / very fast scroll).
      end = Math.max(end, Math.min(total, start + 6));

      setWindowRange((r) => {
        if (r.start === start && r.end === end) return r;
        return { start, end };
      });
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        compute();
      });
    };

    compute();
    computeWindowRef.current = compute;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (computeWindowRef.current === compute) computeWindowRef.current = null;
    };
  }, [surahReady, ayahs.length]);

  // Scroll to specific ayah from query param (?ayah=N)
  const scrolledToAyahRef = useRef<string | null>(null);
  useEffect(() => {
    if (!surahReady || ayahs.length === 0) return;
    const ayahParam = searchParams.get('ayah');
    if (!ayahParam) return;
    const ayahNum = parseInt(ayahParam, 10);
    if (!Number.isFinite(ayahNum) || ayahNum < 1 || ayahNum > ayahs.length) return;
    const key = `${surahNum}:${ayahNum}`;
    if (scrolledToAyahRef.current === key) return;
    scrolledToAyahRef.current = key;

    const targetIdx = ayahNum - 1;
    // Force-expand the progressive render window so the target ayah is mounted.
    ensureMounted(targetIdx);

    // Estimate scroll position from accumulated row heights so we can jump even
    // when the target row isn't mounted yet. Once it mounts, refine alignment
    // so the target ayah sits just below the sticky header (not centered, to
    // avoid the previous ayah occupying the top of the viewport).
    const HEADER_OFFSET = 96;
    const estimateTop = () => {
      const container = virtualContainerRef.current;
      if (!container) return null;
      const containerTop = container.getBoundingClientRect().top + window.scrollY;
      let acc = 0;
      for (let i = 0; i < targetIdx; i++) {
        acc += (heightsRef.current.get(i) ?? DEFAULT_ROW_HEIGHT) + ROW_GAP;
      }
      return containerTop + acc - HEADER_OFFSET;
    };

    let attempts = 0;
    const maxAttempts = 12;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      ensureMounted(targetIdx);
      const el = ayahRefs.current.get(targetIdx);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
        window.scrollTo({ top: Math.max(0, y), left: 0, behavior: 'instant' });
      } else {
        const y = estimateTop();
        if (y != null) window.scrollTo({ top: Math.max(0, y), left: 0, behavior: 'instant' });
      }
      attempts++;
      if (attempts < maxAttempts) {
        setTimeout(tick, attempts < 3 ? 80 : 200);
      }
    };
    // Defer past ScrollToTop's initial scroll-to-0.
    const timer = setTimeout(() => requestAnimationFrame(tick), 50);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [surahReady, ayahs.length, searchParams, surahNum, ensureMounted]);

  // Auto-play all ayahs when navigating from "continue to next surah"
  const autoPlayTriggered = useRef<string | null>(null);
  const expectedAyahCount = surah?.numberOfAyahs || 0;
  
  useEffect(() => {
    const shouldAutoPlay = sessionStorage.getItem('autoPlayNextSurah');
    if (shouldAutoPlay && surahNumber && autoPlayTriggered.current !== surahNumber) {
      autoPlayTriggered.current = surahNumber;
      sessionStorage.removeItem('autoPlayNextSurah');
      // Audio is already playing from the global AudioContext
      // Don't show range header — scroll first ayah to center of screen
      setShowRangeHeader(false);
      // (Cross-surah continuation now handled via explicit End Surah picker.)
      // Wait for DOM to render ayah cards, then scroll first one to center
      const scrollToFirst = () => {
        const firstAyah = ayahRefs.current.get(0);
        if (firstAyah) {
          firstAyah.scrollIntoView({ behavior: 'instant', block: 'center' });
        } else {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
      };
      // Retry to handle async rendering
      requestAnimationFrame(() => {
        setTimeout(scrollToFirst, 100);
      });
    }
  }, [surahNumber]);

  // Auto-navigate to next surah when range playback advances to a different surah
  useEffect(() => {
    if (globalRange && globalRange.surahNumber !== surahNum) {
      // Set flag so the new page auto-starts range playback
      sessionStorage.setItem('autoPlayNextSurah', 'true');
      navigate(`/surah/${globalRange.surahNumber}`, { replace: true });
    }
  }, [globalRange?.surahNumber, surahNum, navigate]);

  const enterFocusMode = useCallback((index: number) => {
    setFocusedAyahIndex(index);
    setFocusMode(true);
    triggerHaptic('medium');
  }, []);

  const exitFocusMode = useCallback(() => {
    setFocusedAyahIndex(prev => {
      const ayahToScrollTo = prev + 1;
      requestAnimationFrame(() => {
        const ayahElement = ayahRefs.current.get(ayahToScrollTo);
        if (ayahElement) {
          ayahElement.scrollIntoView({ behavior: 'instant', block: 'center' });
        }
      });
      return prev;
    });
    setSkipAnimation(true);
    setFocusMode(false);
    triggerHaptic('light');
    if (!rangePlaybackActive) {
      stopAudio();
    }
  }, [rangePlaybackActive, stopAudio]);

  // Phase 1+2: compute window bounds and accurate top/bottom spacer sizes
  // from measured heights. These replace the giant shrinking spacer.
  // NOTE: must be declared before any early return so hook order stays stable
  // when focus mode or the "Surah not found" guard is active.
  const totalAyahs = ayahs.length;
  const winStart = surahReady ? Math.min(windowRange.start, Math.max(0, totalAyahs - 1)) : 0;
  const winEnd = surahReady ? Math.min(windowRange.end, totalAyahs) : 0;
  const { topSpacerH, bottomSpacerH } = useMemo(() => {
    let top = 0;
    for (let i = 0; i < winStart; i++) top += (heightsRef.current.get(i) ?? DEFAULT_ROW_HEIGHT) + ROW_GAP;
    let bottom = 0;
    for (let i = winEnd; i < totalAyahs; i++) bottom += (heightsRef.current.get(i) ?? DEFAULT_ROW_HEIGHT) + ROW_GAP;
    return { topSpacerH: top, bottomSpacerH: bottom };
  }, [winStart, winEnd, totalAyahs, heightsVersion]);

  if (!surah) {
    return <div>Surah not found</div>;
  }

  // Focus mode - use extracted component
  if (focusMode && ayahs.length > 0 && surah) {
    return (
      <FocusModeView
        surahNumber={surahNum}
        surahName={surah.englishName}
        ayahs={ayahs}
        focusedAyahIndex={focusedAyahIndex}
        isMemorized={isMemorized}
        rangePlaybackActive={rangePlaybackActive}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        currentRangeAyah={currentRangeAyah}
        globalRange={globalRange}
        solidBeigeCard={solidBeigeCard}
        onGoNext={goToNextAyah}
        onGoPrev={goToPrevAyah}
        onToggleMemorized={handleToggleMemorized}
        onRangePause={handleRangePause}
        onRangeResume={handleRangeResume}
        onRangeStop={handleRangeStop}
        onRangePlay={handleRangePlay}
        onExit={exitFocusMode}
      />
    );
  }


  return (
    <>
      <Helmet>
        <title>{`Surah ${surah.englishName} (${surah.name}) - Nomad Quran`}</title>
        <meta name="description" content={`Read, listen and memorize Surah ${surah.englishName} — ${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses with audio recitation, tajweed and translations on Nomad Quran.`} />
        <link rel="canonical" href={`https://nomadquran.com/surah/${surah.number}`} />
        <meta property="og:title" content={`Surah ${surah.englishName} (${surah.name}) - Nomad Quran`} />
        <meta property="og:description" content={`Surah ${surah.englishName} — ${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses with audio, tajweed and translations.`} />
        <meta property="og:url" content={`https://nomadquran.com/surah/${surah.number}`} />
        <meta property="og:type" content="article" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          "headline": `Surah ${surah.englishName} (${surah.name})`,
          "name": `Surah ${surah.englishName}`,
          "description": `${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses. ${surah.revelationType} revelation.`,
          "inLanguage": ["ar", "en"],
          "isPartOf": { "@type": "Book", "name": "The Noble Quran" },
          "author": { "@type": "Organization", "name": "Nomad Quran" },
          "publisher": { "@type": "Organization", "name": "Nomad Quran" },
          "url": `https://nomadquran.com/surah/${surah.number}`
        })}</script>
      </Helmet>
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
          onTitleClick={() => setNomadMenuOpen(true)}
          rightAction={
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                <ArrowUp className="w-5 h-5" />
              </Button>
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
          <SurahDisplayToggles
            showTranslation={showTranslation}
            showTransliteration={showTransliteration}
            useTajweed={useTajweed}
            solidWhiteCard={solidWhiteCard}
            solidBeigeCard={solidBeigeCard}
            onToggleTranslation={setShowTranslation}
            onToggleTransliteration={setShowTransliteration}
            onToggleTajweed={setUseTajweed}
            onToggleSolidWhite={applySolidWhite}
            onToggleSolidBeige={applySolidBeige}
            trigger={
              <button type="button" className="block w-full text-center rounded-xl -m-2 p-2 transition-colors hover:bg-white/5 active:bg-white/10 cursor-pointer">
                <p className="font-arabic text-4xl mb-2" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))' }}>
                  {surah.name}
                </p>
                <p className="text-sm" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.8)' }}>
                  {surah.summary}
                </p>
              </button>
            }
          />

          <RangePlayerControls
            surahNumber={surahNum}
            rangeStartSurah={rangeStartSurah}
            rangeStartAyah={rangeStartAyah}
            rangeEndSurah={rangeEndSurah}
            rangeEndAyah={rangeEndAyah}
            rangeLoop={rangeLoop}
            rangeRepeatCount={rangeRepeatCount}
            showRangeControls={showRangeControls}
            rangePlaybackActive={rangePlaybackActive}
            isPlaying={isPlaying}
            isLoading={isLoading}
            currentRangeAyah={currentRangeAyah}
            onSetRangeStartSurah={setRangeStartSurah}
            onSetRangeStartAyah={setRangeStartAyah}
            onSetRangeEndSurah={setRangeEndSurah}
            onSetRangeEndAyah={setRangeEndAyah}
            onSetRangeLoop={setRangeLoop}
            onSetRangeRepeatCount={setRangeRepeatCount}
            onToggleControls={handleToggleRangeControls}
            onPlay={handleRangePlayAndClose}
            onPause={handleRangePause}
            onResume={handleRangeResume}
            onStop={handleRangeStop}
          />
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
            className="shrink-0 !opacity-100"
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
              if (isAuthenticated) {
                updateSettings({ word_by_word_mode: newValue });
              }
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
            className="shrink-0 !opacity-100"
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
          <div ref={virtualContainerRef}>
            {topSpacerH > 0 && <div aria-hidden style={{ height: topSpacerH }} />}
            {ayahs.slice(winStart, winEnd).map((ayah, sliceIdx) => {
              const index = winStart + sliceIdx;
              const ayahNum = index + 1;
              const isAyahPlaying = rangePlaybackActive && currentRangeAyah === ayahNum;
              const trackMatch = currentTrack?.surahNumber === surahNum && currentTrack?.ayahNumber === ayahNum;
              return (
                <AyahRow
                  key={index}
                  ayah={ayah}
                  index={index}
                  ayahNum={ayahNum}
                  surahNum={surahNum}
                  wordByWordMode={wordByWordMode}
                  isAyahPlaying={isAyahPlaying}
                  isThisPlaying={isPlaying && !!trackMatch}
                  isThisLoading={isLoading && !!trackMatch}
                  isCurrentAyah={!!trackMatch}
                  rangePlaybackActive={rangePlaybackActive}
                  isPinned={pinnedAyahs.has(ayahNum)}
                  skipAnimation={skipAnimation}
                  solidWhiteCard={solidWhiteCard}
                  solidBeigeCard={solidBeigeCard}
                  ayahCardOpacity={ayahCardOpacity}
                  memorizedLevel={progressMap.get(`${surahNum}:${ayahNum}`) ?? 0}
                  showTransliteration={showTransliteration}
                  showTranslation={showTranslation}
                  useTajweed={useTajweed}
                  tajweedColorMode={tajweedColorMode}
                  arabicFontSize={arabicFontSize}
                  tajweedFontSize={tajweedFontSize}
                  ayahRefs={ayahRefs}
                  onEnterFocusMode={enterFocusMode}
                  onMeasure={onMeasure}
                  onTogglePin={togglePinnedAyah}
                  onUpdateProgress={updateProgress}
                  onPlayAyah={playAyah}
                  onStopAudio={stopAudio}
                />
              );
            })}
            {bottomSpacerH > 0 && <div aria-hidden style={{ height: bottomSpacerH }} />}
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

      <NomadMenu open={nomadMenuOpen} onClose={() => setNomadMenuOpen(false)} />
      
      </div>
    </>
  );
};

export default SurahPage;
