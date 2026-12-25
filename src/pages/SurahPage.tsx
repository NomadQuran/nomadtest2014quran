import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from '@/lib/router-compat';
import { Helmet } from 'react-helmet-async';
import { Info, ChevronLeft, ChevronRight, Maximize2, Play, ArrowUp, BookOpen, Timer } from 'lucide-react';
import Header from '@/components/layout/Header';

import AyahCard from '@/components/surah/AyahCard';
import AyahWordByWord from '@/components/surah/AyahWordByWord';
import WordByWordToggle from '@/components/surah/WordByWordToggle';
import SurahInfoDialog from '@/components/surah/SurahInfoDialog';
import RangePlaybackHeader from '@/components/surah/RangePlaybackHeader';
import RangePlayerControls from '@/components/surah/RangePlayerControls';
import FocusModeView from '@/components/surah/FocusModeView';
import MushafPageView from '@/components/surah/MushafPageView';
import MushafRangePanel from '@/components/surah/MushafRangePanel';
import TimingCalibrationPanel from '@/components/surah/TimingCalibrationPanel';
import { useAdmin } from '@/hooks/useAdmin';

import { getSurahFirstPage } from '@/lib/mushafPageData';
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
import { buildTajweedForSurah, ensureColrv2TajweedForSurah, prefetchTajweedData } from '@/lib/tajweedOverlay';
import NomadMenu, { recordSurahVisit, toggleAyahBookmark } from '@/components/home/NomadMenu';
import SurahDisplayToggles from '@/components/surah/SurahDisplayToggles';

// Surah rows are all mounted and rely on browser-native CSS virtualization.
// This keeps the document height stable on iPhone, avoiding JS spacer
// corrections that can fight natural scroll and deep-link alignment.

const AyahWrapper = React.memo(({ index, ayahRefs, children }: {
  index: number;
  ayahRefs: React.MutableRefObject<Map<number, HTMLDivElement>>;
  children: React.ReactNode;
}) => {
  const innerRef = useRef<HTMLDivElement | null>(null);

  const refCb = useCallback((el: HTMLDivElement | null) => {
    innerRef.current = el;
    if (el) ayahRefs.current.set(index, el);
    else ayahRefs.current.delete(index);
  }, [index, ayahRefs]);

  return (
    <div
      ref={refCb}
      style={{
        contain: 'layout paint style',
        scrollMarginTop: '96px',
        overflowAnchor: 'none',
      }}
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
type AyahData = { plainArabic: string; tajweedHtml: string; arabic: string; translation: string; transliteration: string; hasTajweed?: boolean | undefined };

const INITIAL_RENDER_COUNT = 20;
const RENDER_BATCH_SIZE = 24;

interface AyahRowProps {
  ayah: AyahData;
  onEnterFocus?: ((index: number) => void) | undefined;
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
  onTogglePin: (n: number) => void;
  onUpdateProgress: (s: number, a: number, l: number) => void;
  onPlayAyah: (s: number, a: number) => Promise<void>;
  onStopAudio: () => void;
}

let lastAyahTap: { index: number; time: number } | null = null;
const handleAyahDoubleTap = (
  e: React.MouseEvent<HTMLDivElement>,
  index: number,
  onEnterFocus?: (index: number) => void,
) => {
  if (!onEnterFocus) return;
  const target = e.target as HTMLElement;
  if (target.closest('button, a, input, select, textarea, [role="button"], [role="menuitem"], [data-no-focus-tap]')) {
    lastAyahTap = null;
    return;
  }
  const now = Date.now();
  if (lastAyahTap && lastAyahTap.index === index && now - lastAyahTap.time < 350) {
    lastAyahTap = null;
    window.getSelection()?.removeAllRanges();
    onEnterFocus(index);
    return;
  }
  lastAyahTap = { index, time: now };
};

const AyahRow = React.memo(({
  ayah, index, ayahNum, surahNum, wordByWordMode, isAyahPlaying,
  isThisPlaying, isThisLoading, isCurrentAyah, rangePlaybackActive,
  isPinned, skipAnimation, solidWhiteCard, solidBeigeCard, ayahCardOpacity,
  memorizedLevel, showTransliteration, showTranslation, useTajweed, tajweedColorMode,
  arabicFontSize, tajweedFontSize, ayahRefs,
  onTogglePin, onUpdateProgress, onPlayAyah, onStopAudio, onEnterFocus,
}: AyahRowProps) => (
  <div onClick={(e) => handleAyahDoubleTap(e, index, onEnterFocus)}>
    <AyahWrapper
      index={index}
      ayahRefs={ayahRefs}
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
  const [ayahs, setAyahs] = useState<{ plainArabic: string; tajweedHtml: string; arabic: string; translation: string; transliteration: string; hasTajweed?: boolean | undefined }[]>([]);
  const [surahReady, setSurahReady] = useState(false);
  const [renderLimit, setRenderLimit] = useState(INITIAL_RENDER_COUNT);
  const HEADER_OFFSET = 96;
  const [bismillahTranslation, setBismillahTranslation] = useState<string>('');
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [nomadMenuOpen, setNomadMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(() => searchParams.get('focus') === '1');
  const [mushafMode, setMushafMode] = useState(() => searchParams.get('mushaf') === '1');
  const [mushafInitialPage, setMushafInitialPage] = useState<number | null>(() => {
    const p = parseInt(searchParams.get('page') || '', 10);
    return Number.isFinite(p) && p >= 1 && p <= 604 ? p : null;
  });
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
  const { isAdmin } = useAdmin();
  const [timingMode, setTimingMode] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);

  // Hide the top bar when scrolling down, reveal it when scrolling up.
  useEffect(() => {
    let lastY = window.scrollY;
    let accum = 0;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      lastY = y;
      if (y < 80) {
        accum = 0;
        setHeaderVisible(true);
        return;
      }
      // Accumulate direction so momentum jitter doesn't flip the header.
      if ((delta > 0 && accum < 0) || (delta < 0 && accum > 0)) accum = 0;
      accum += delta;
      if (accum > 24) {
        accum = 0;
        setHeaderVisible(false);
      } else if (accum < -24) {
        accum = 0;
        setHeaderVisible(true);
      }
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(apply);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchmove', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchmove', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);







  const [rangeRepeatCount, setRangeRepeatCount] = useState(1);
  const [rangeLoopCount, setRangeLoopCount] = useState(1);
  const [rangeEndAtPreset, setRangeEndAtPreset] = useState<'custom' | 'surah' | 'juz' | 'quran'>('custom');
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
    setSolidWhiteCard(document.documentElement.dataset["solidWhiteCard"] === '1');
    setSolidBeigeCard(document.documentElement.dataset["solidBeigeCard"] === '1');
    setAyahCardOpacity(parseFloat(localStorage.getItem('ayah-card-opacity') || '0.85'));
  }, [surahNumber]);

  const { loading, error, fetchSurah, fetchBismillahTranslation } = useQuranData();

  const virtualContainerRef = useRef<HTMLDivElement>(null);

  // ── Scroll-anchor compensation.
  // Ayah cards grow after mount (translations, transliteration, tajweed fonts,
  // progressive batches). iOS Safari has no native scroll anchoring, so those
  // late height changes above the viewport make the page jump under the finger.
  // We keep a reference to the topmost visible card and re-align the scroll
  // position whenever the list resizes.
  useEffect(() => {
    const container = virtualContainerRef.current;
    if (!container || focusMode) return;

    let anchorEl: HTMLElement | null = null;
    let anchorTop = 0;
    let raf = 0;

    const pickAnchor = () => {
      raf = 0;
      const cards = container.children;
      for (let i = 0; i < cards.length; i++) {
        const el = cards[i] as HTMLElement;
        const rect = el.getBoundingClientRect();
        if (rect.bottom > 0) {
          anchorEl = el;
          anchorTop = rect.top;
          return;
        }
      }
      anchorEl = null;
    };

    const schedulePick = () => {
      if (raf) return;
      raf = requestAnimationFrame(pickAnchor);
    };

    const ro = new ResizeObserver(() => {
      if (!anchorEl || !anchorEl.isConnected) {
        pickAnchor();
        return;
      }
      const delta = anchorEl.getBoundingClientRect().top - anchorTop;
      if (Math.abs(delta) > 1) {
        // 'instant' bypasses the global smooth scroll-behavior.
        window.scrollBy({ top: delta, left: 0, behavior: 'instant' as ScrollBehavior });
      }
      anchorTop = anchorEl.getBoundingClientRect().top;
    });
    ro.observe(container);

    pickAnchor();
    window.addEventListener('scroll', schedulePick, { passive: true });
    window.addEventListener('touchmove', schedulePick, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', schedulePick);
      window.removeEventListener('touchmove', schedulePick);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [focusMode, surahNum, surahReady, loading]);
  const { useTajweed, setUseTajweed, tajweedColorMode, selectedEdition, progress, updateProgress, showTranslation, setShowTranslation, showTransliteration, setShowTransliteration, arabicFontSize, tajweedFontSize } = useQuran();

  // Persist + broadcast solid card toggles. Mirrors logic in
  // ExtendedThemeSelector so the in-surah popover stays in sync with the
  // settings page and ThemeInitializer.
  const applySolidWhite = useCallback((v: boolean) => {
    setSolidWhiteCard(v);
    localStorage.setItem('ayah-card-solid-white', v ? 'true' : 'false');
    document.documentElement.dataset["solidWhiteCard"] = v ? '1' : '0';
    if (v) {
      // Mutually exclusive with beige
      setSolidBeigeCard(false);
      localStorage.setItem('ayah-card-solid-beige', 'false');
      document.documentElement.dataset["solidBeigeCard"] = '0';
    }
  }, []);
  const applySolidBeige = useCallback((v: boolean) => {
    setSolidBeigeCard(v);
    localStorage.setItem('ayah-card-solid-beige', v ? 'true' : 'false');
    document.documentElement.dataset["solidBeigeCard"] = v ? '1' : '0';
    if (v) {
      setSolidWhiteCard(false);
      localStorage.setItem('ayah-card-solid-white', 'false');
      document.documentElement.dataset["solidWhiteCard"] = '0';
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

  useEffect(() => {
    if (!surah || typeof document === 'undefined') return;
    const id = 'surah-jsonld';
    let script = document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": `Surah ${surah.englishName} (${surah.name})`,
      "name": `Surah ${surah.englishName}`,
      "description": `${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses. ${surah.revelationType} revelation.`,
      "inLanguage": ["ar", "en"],
      "isPartOf": { "@type": "Book", "name": "The Noble Quran" },
      "author": { "@type": "Organization", "name": "Nomad Quran" },
      "publisher": { "@type": "Organization", "name": "Nomad Quran" },
      "url": `https://nomadquran.com/surah/${surah.number}`,
    });
    return () => {
      script?.remove();
    };
  }, [surah]);

  const currentAyahNumber = focusedAyahIndex + 1;
  const currentAyahLevel = progressMap.get(`${surahNum}:${currentAyahNumber}`) ?? 0;
  const isMemorized = currentAyahLevel >= 1;

  // Global audio engine
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio, rangePlayback: globalRange, startRangePlayback, stopRangePlayback, skipNextAyah, skipPrevAyah } = useAudio();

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
      // Small delay to ensure DOM is ready, especially on loop restart
      const timer = setTimeout(() => {
        const ayahElement = ayahRefs.current.get(currentRangeAyah - 1);
        if (ayahElement) {
          ayahElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  return undefined;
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
  return undefined;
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
    startRangePlayback(rangeStartSurah, rangeStartAyah, rangeEndSurah, rangeEndAyah, rangeLoop, rangeRepeatCount, rangeLoopCount);
    setShowRangeHeader(true);
    setShowRangeControls(false);
    const startName = surahMap.get(rangeStartSurah)?.englishName || `Surah ${rangeStartSurah}`;
    const endName = surahMap.get(rangeEndSurah)?.englishName || `Surah ${rangeEndSurah}`;
    const sameSurah = rangeStartSurah === rangeEndSurah;
    const summary = sameSurah
      ? `${startName} ${rangeStartAyah}–${rangeEndAyah}`
      : `${startName} ${rangeStartAyah} → ${endName} ${rangeEndAyah}`;
    const repeatInfo = rangeRepeatCount > 1 ? ` • ${rangeRepeatCount}x each` : '';
    const loopInfo = rangeLoop ? ' (looping)' : (rangeLoopCount > 1 ? ` • ${rangeLoopCount}x range` : '');
    toast.info(`Playing ${summary}${loopInfo}${repeatInfo}`);
  }, [surahNumber, startRangePlayback, rangeStartSurah, rangeStartAyah, rangeEndSurah, rangeEndAyah, rangeLoop, rangeRepeatCount, rangeLoopCount]);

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

  // Header surah skip: start full-surah range in the adjacent surah; the
  // auto-navigate effect follows the stream to the new page.
  const jumpSurah = useCallback((dir: -1 | 1) => {
    const next = surahNum + dir;
    const s = surahMap.get(next);
    if (!s) return;
    triggerHaptic('light');
    startRangePlayback(next, 1, next, s.numberOfAyahs, globalRange?.loop ?? rangeLoop, globalRange?.repeatCount ?? 1);
    setShowRangeHeader(true);
    navigate(`/surah/${next}`, { replace: true });
  }, [surahNum, startRangePlayback, globalRange?.loop, globalRange?.repeatCount, rangeLoop, navigate]);

  const [rangePanelOpen, setRangePanelOpen] = useState(false);
  const handleToggleRangeControls = useCallback(() => {
    setRangePanelOpen(true);
  }, []);

  const handleRangePlayAndClose = useCallback(() => {
    handleRangePlayCrossSurah();
    setShowRangeControls(false);
    setRangePanelOpen(false);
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

  // Focus mode surah skip: stay in focus mode, start at ayah 1 of the adjacent surah.
  const focusJumpSurah = useCallback((dir: -1 | 1) => {
    const next = surahNum + dir;
    if (!surahMap.get(next)) return;
    triggerHaptic('light');
    if (globalRange) stopRangePlayback(); else stopAudio();
    setFocusedAyahIndex(0);
    navigate(`/surah/${next}?focus=1`, { replace: true });
  }, [surahNum, stopAudio, stopRangePlayback, globalRange, navigate]);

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
    setRepeatMode(nextMode!);
    setSurahPlaybackIndex(focusedAyahIndex);
    
    const modeLabels = { none: 'Repeat off', ayah: 'Repeat ayah', surah: 'Repeat surah' };
    toast.info(modeLabels[nextMode!]);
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
    setRenderLimit(INITIAL_RENDER_COUNT);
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
          const needsDarkTajweedFont = !solidWhiteCard && !solidBeigeCard && tajweedColorMode === 'dark';
          const tajweedMap = await buildTajweedForSurah(num, kfgqpcAyahs, {
            loadFonts: needsDarkTajweedFont ? 'none' : 'await',
          });
          if (needsDarkTajweedFont) {
            await ensureColrv2TajweedForSurah(num, { loadFonts: 'await' });
          }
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
    for (let n = 0; n < ayahs.length; n++) {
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

  useEffect(() => {
    if (!surahReady || ayahs.length === 0) return;
    if (renderLimit >= ayahs.length) return;
    let cancelled = false;
    const scheduleNext = () => {
      const run = () => {
        if (cancelled) return;
        setRenderLimit((current) => {
          if (current >= ayahs.length) return current;
          return Math.min(ayahs.length, current + RENDER_BATCH_SIZE);
        });
      };
      const ric = (window as Window & { requestIdleCallback?: ((cb: () => void, opts?: { timeout: number }) => void) | undefined }).requestIdleCallback;
      if (typeof ric === 'function') {
        ric(run, { timeout: 250 });
      } else {
        window.setTimeout(run, 50);
      }
    };
    scheduleNext();
    return () => { cancelled = true; };
  }, [surahReady, ayahs.length, renderLimit]);

  // Scroll to specific ayah from query param (?ayah=N)
  const scrolledToAyahRef = useRef<string | null>(null);
  useEffect(() => {
    if (!surahReady || ayahs.length === 0) return;
    const ayahParam = searchParams.get('ayah');
    if (!ayahParam) return;
    const ayahNum = parseInt(ayahParam, 10);
    if (!Number.isFinite(ayahNum) || ayahNum < 1 || ayahNum > ayahs.length) return;
    // Make sure every ayah up to (and a small buffer past) the target is mounted,
    // so content-visibility placeholders above the target don't shift layout
    // mid-scroll and miss the card.
    if (renderLimit < ayahNum + 2) {
      setRenderLimit(Math.min(ayahs.length, ayahNum + 6));
      return;
    }
    const key = `${surahNum}:${ayahNum}`;
    if (scrolledToAyahRef.current === key) return;

    const targetIdx = ayahNum - 1;
    let cancelled = false;
    let lastTarget = Number.NaN;
    let stableFrames = 0;
    let attempts = 0;
    const maxAttempts = 40; // ~4s of retries to absorb font + tajweed layout shifts
    const cancelForUserScroll = () => { cancelled = true; };
    window.addEventListener('touchstart', cancelForUserScroll, { passive: true, once: true });
    window.addEventListener('wheel', cancelForUserScroll, { passive: true, once: true });

    const tick = () => {
      if (cancelled) return;
      const el = ayahRefs.current.get(targetIdx);
      if (el) {
        const rect = el.getBoundingClientRect();
        const targetY = Math.max(0, window.scrollY + rect.top - HEADER_OFFSET);
        if (!Number.isFinite(lastTarget) || Math.abs(targetY - lastTarget) > 1) {
          // 'instant' bypasses CSS scroll-behavior: smooth so deep links snap.
          window.scrollTo({ top: targetY, left: 0, behavior: 'instant' as ScrollBehavior });
          lastTarget = targetY;
          stableFrames = 0;
        } else {
          stableFrames++;
        }
        if (stableFrames >= 4) {
          scrolledToAyahRef.current = key;
          return;
        }
      }
      attempts++;
      if (attempts < maxAttempts) {
        setTimeout(() => requestAnimationFrame(tick), attempts < 6 ? 60 : 120);
      }
    };
    // Defer past ScrollToTop's initial scroll-to-0.
    const timer = setTimeout(() => requestAnimationFrame(tick), 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('touchstart', cancelForUserScroll);
      window.removeEventListener('wheel', cancelForUserScroll);
    };
  }, [surahReady, ayahs.length, searchParams, surahNum, renderLimit]);

  // Auto-play all ayahs when navigating from "continue to next surah"
  const autoPlayTriggered = useRef<string | null>(null);
  const expectedAyahCount = surah?.numberOfAyahs || 0;
  
  useEffect(() => {
    const shouldAutoPlay = sessionStorage.getItem('autoPlayNextSurah');
    if (shouldAutoPlay && surahNumber && autoPlayTriggered.current !== surahNumber) {
      autoPlayTriggered.current = surahNumber;
      sessionStorage.removeItem('autoPlayNextSurah');
      // Audio is already playing from the global AudioContext; the range
      // header stays visible (driven by rangePlaybackActive).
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

  const pendingFocusScrollRef = useRef<number | null>(null);
  // After leaving fullscreen, center the last viewed ayah once its card is mounted.
  useEffect(() => {
    if (focusMode || pendingFocusScrollRef.current == null) return;
    const target = pendingFocusScrollRef.current;
    let attempts = 0;
    let stable = 0;
    let lastY = Number.NaN;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const el = ayahRefs.current.get(target);
      if (el) {
        const r = el.getBoundingClientRect();
        const y = Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2);
        if (!Number.isFinite(lastY) || Math.abs(y - lastY) > 1) {
          window.scrollTo({ top: y, left: 0, behavior: 'instant' as ScrollBehavior });
          lastY = y;
          stable = 0;
        } else if (++stable >= 3) {
          pendingFocusScrollRef.current = null;
          return;
        }
      }
      if (++attempts < 30) setTimeout(() => requestAnimationFrame(tick), 50);
      else pendingFocusScrollRef.current = null;
    };
    requestAnimationFrame(tick);
    return () => { cancelled = true; };
  }, [focusMode, renderLimit]);

  const enterFocusMode = useCallback((index: number) => {
    setFocusedAyahIndex(index);
    setFocusMode(true);
    triggerHaptic('medium');
  }, []);

  const exitFocusMode = useCallback(() => {
    pendingFocusScrollRef.current = focusedAyahIndex;
    setRenderLimit(prev => Math.max(prev, Math.min(ayahs.length, focusedAyahIndex + 6)));
    setSkipAnimation(true);
    setFocusMode(false);
    if (new URLSearchParams(window.location.search).has('focus')) {
      navigate(window.location.pathname, { replace: true });
    }
    triggerHaptic('light');
    if (!rangePlaybackActive) {
      stopAudio();
    }
  }, [rangePlaybackActive, stopAudio, focusedAyahIndex, ayahs.length, navigate]);

  if (!surah) {
    return <div>Surah not found</div>;
  }

  // Mushaf page view - full-screen paginated mushaf
  if (mushafMode && surah) {
    return (
      <>
        <MushafPageView
          initialPage={mushafInitialPage ?? getSurahFirstPage(surahNum)}
          onExit={() => { setMushafMode(false); setMushafInitialPage(null); }}
          onOpenNomadMenu={() => setNomadMenuOpen(true)}
          onOpenTimingTool={isAdmin ? () => { triggerHaptic('medium'); setMushafMode(false); setMushafInitialPage(null); setTimingMode(true); } : undefined}

        />
        <NomadMenu open={nomadMenuOpen} onClose={() => setNomadMenuOpen(false)} />
      </>
    );
  }


  // Focus mode - rendered as an overlay so the list stays mounted and the
  // scroll position survives entering/exiting fullscreen.
  const focusOverlay = focusMode && ayahs.length > 0 && surah ? (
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
        onPrevSurah={() => focusJumpSurah(-1)}
        onNextSurah={() => focusJumpSurah(1)}
      />
  ) : focusMode ? (
    <div className="fixed inset-0 z-50 bg-background" />
  ) : null;

  return (
    <>
      {focusOverlay}

      <Helmet>
        <title>{`Surah ${surah.englishName} (${surah.name}) - Nomad Quran`}</title>
        <meta name="description" content={`Read, listen and memorize Surah ${surah.englishName} — ${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses with audio recitation, tajweed and translations on Nomad Quran.`} />
        <link rel="canonical" href={`https://nomadquran.com/surah/${surah.number}`} />
        <meta property="og:title" content={`Surah ${surah.englishName} (${surah.name}) - Nomad Quran`} />
        <meta property="og:description" content={`Surah ${surah.englishName} — ${surah.englishNameTranslation}. ${surah.numberOfAyahs} verses with audio, tajweed and translations.`} />
        <meta property="og:url" content={`https://nomadquran.com/surah/${surah.number}`} />
        <meta property="og:type" content="article" />
      </Helmet>
      <div className={cn("min-h-screen overflow-x-hidden overscroll-x-none touch-pan-y", !showRangeHeader && "pb-4")}>
      {showRangeHeader ? (
        <RangePlaybackHeader
          surahName={surah.englishName}
          currentAyah={currentRangeAyah}
          startAyah={rangeStart}
          endAyah={rangeEnd}
          isPlaying={isPlaying}
          isLoading={isLoading}
          isLooping={globalRange?.loop ?? rangeLoop}
          repeatInfo={(globalRange?.repeatCount ?? 1) > 1 ? `${globalRange?.currentRepeat ?? 1}/${globalRange?.repeatCount ?? 1}` : undefined}
          canPrevSurah={surah.number > 1}
          canNextSurah={surah.number < 114}
          onPause={handleRangePause}
          onResume={handleRangeResume}
          onStop={handleRangeStop}
          onBack={handleRangeHeaderBack}
          onPrevAyah={skipPrevAyah}
          onNextAyah={skipNextAyah}
          onPrevSurah={() => jumpSurah(-1)}
          onNextSurah={() => jumpSurah(1)}
        />
      ) : (
        <Header
          className={cn(
            "fixed top-0 left-0 w-full transition-transform duration-300 will-change-transform",
            headerVisible ? "translate-y-0" : "-translate-y-full"
          )}
          title={surah.englishName}
          subtitle={`${surah.numberOfAyahs} verses`}
          showBack

          onTitleClick={() => setNomadMenuOpen(true)}
          rightAction={
            <div className="flex items-center gap-1">



              <Button variant="ghost" size="icon" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                <ArrowUp className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => { triggerHaptic('medium'); setMushafMode(true); }} aria-label="Mushaf page view">
                <BookOpen className="w-5 h-5" />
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





      <main className={cn("max-w-lg mx-auto px-4 pb-4", showRangeHeader ? "pt-[calc(10rem+env(safe-area-inset-top))]" : "pt-20")}>
        {/* Surah Header Card */}
        <div data-opc="surah-header" className="rounded-2xl p-6 mb-6" style={{ background: `linear-gradient(135deg, hsl(var(--surah-theme-header-bg, var(--custom-surah-header, var(--primary))) / calc(calc(1 * var(--opacity-surah-header, 1)) * var(--surah-theme-header-bg-a, 1))), hsl(var(--surah-theme-header-bg, var(--custom-surah-header, var(--primary))) / calc(calc(0.85 * var(--opacity-surah-header, 1)) * var(--surah-theme-header-bg-a, 1))))` }}>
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
                <p className="font-arabic text-4xl mb-2" style={{ color: 'hsl(var(--surah-theme-header-arabic, var(--custom-surah-header-text, var(--primary-foreground))) / var(--surah-theme-header-arabic-a, 1))' }}>
                  {surah.name}
                </p>
                <p className="text-sm" style={{ color: 'hsl(var(--surah-theme-header-summary, var(--custom-surah-header-text, var(--primary-foreground))) / calc(0.85 * var(--surah-theme-header-summary-a, 1)))' }}>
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
            rangeLoopCount={rangeLoopCount}
            rangeEndAtPreset={rangeEndAtPreset}
            showRangeControls={false}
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
            onSetRangeLoopCount={setRangeLoopCount}
            onSetRangeEndAtPreset={setRangeEndAtPreset}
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
          <div ref={virtualContainerRef} className="space-y-4">
            {ayahs.slice(0, renderLimit).map((ayah, index) => {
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
                  onTogglePin={togglePinnedAyah}
                  onUpdateProgress={updateProgress}
                  onPlayAyah={playAyah}
                  onStopAudio={stopAudio}
                  onEnterFocus={enterFocusMode}
                />
              );
            })}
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

      {rangePanelOpen && (
        <MushafRangePanel
          onClose={() => setRangePanelOpen(false)}
          rangeStartSurah={rangeStartSurah}
          rangeStartAyah={rangeStartAyah}
          rangeEndSurah={rangeEndSurah}
          rangeEndAyah={rangeEndAyah}
          rangeLoop={rangeLoop}
          rangeRepeatCount={rangeRepeatCount}
          rangeLoopCount={rangeLoopCount}
          rangeEndAtPreset={rangeEndAtPreset}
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
          onSetRangeLoopCount={setRangeLoopCount}
          onSetRangeEndAtPreset={setRangeEndAtPreset}
          onPlay={handleRangePlayAndClose}
          onPause={handleRangePause}
          onResume={handleRangeResume}
          onStop={handleRangeStop}
        />
      )}

      {isAdmin && timingMode && (
        <TimingCalibrationPanel
          surahNumber={surahNum}
          numberOfAyahs={surah.numberOfAyahs}
          ayahTexts={ayahs.map((a) => ({ arabic: a.plainArabic || a.arabic, translation: a.translation }))}
          onClose={() => setTimingMode(false)}
        />

      )}


      </div>
    </>
  );
};

export default SurahPage;
