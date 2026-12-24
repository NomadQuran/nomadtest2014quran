import { Button } from '@/components/ui/button';
import MushafActionControls from './MushafActionControls';
import { useMushafRecite } from '@/hooks/useMushafRecite';
import { reciteWordHidden } from '@/lib/mushafRecite';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Bookmark, Globe, Play, Pause, ChevronDown, X, Square, SkipBack, SkipForward, Repeat, Gauge, Settings2, Eye, EyeOff, RotateCcw, Menu, Search, Settings, BookOpen, Mic } from 'lucide-react';
import { toast } from 'sonner';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import MushafAyahActionSheet, { type MushafAyahTarget } from './MushafAyahActionSheet';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import ReciterSelector from '@/components/settings/ReciterSelector';
import { getAyahLineRectsForPage, prefetchTajweedGlyphs } from '@/lib/tajweedGlyphs';
import { readHighlights, ayahKey, MUSHAF_HIGHLIGHTS_KEY, type HighlightMap } from '@/lib/mushafHighlights';
import { toggleAyahBookmark, isAyahBookmarked } from '@/components/home/NomadMenu';
import { isPageBookmarked, togglePageBookmark, MUSHAF_PAGE_BOOKMARKS_KEY } from '@/lib/mushafPageBookmarks';
import RangePlayerControls, { type RangeEndAtPreset } from './RangePlayerControls';
import MushafPlayAudioPanel from './MushafPlayAudioPanel';
import MushafNavigationSheet from './MushafNavigationSheet';
import { recordMushafPage } from '@/lib/mushafNavigation';
import { mushafPageRanges } from '@/lib/mushafEditionPages';
import { mushafPageUrl, prefetchMushafPages } from '@/lib/mushafPageCache';
import SvgMushafPage from './SvgMushafPage';
import DigitalKhattMushafPage from './DigitalKhattMushafPage';
import { hizbOfPage } from '@/data/pageHizb';
import MushafTypeSheet from '@/components/settings/MushafTypeSheet';
import { useHideBottomNav } from '@/hooks/useHideBottomNav';
import { getShowTajweed, getMushafType, getMushafPaper, getMushafSpreadMode, MUSHAF_SETTINGS_EVENT, isDigitalKhattEdition } from '@/lib/mushafCatalog';
import { nextMushafPage, prevMushafPage, spreadPages, MUSHAF_LARGE_SCREEN, MUSHAF_WIDE_SCREEN, shouldShowMushafSpread } from '@/lib/mushafSpread';


interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
  onOpenNomadMenu?: (() => void) | undefined;
  onOpenTimingTool?: (() => void) | undefined;
  /** Lesson Plan-only mode: single tap plays an ayah, minimal header, no popups. */
  lessonPlan?: {
    title: string;
    subtitle?: string | undefined;
    /** Replaces the Mushaf bottom chrome with the Lesson Plan control bar. */
    bottomBar?: React.ReactNode | undefined;
    onAyahTap?: ((surah: number, ayah: number) => void) | undefined;
    /** Ayah range that Hide & Reveal (memorisation) mode can cover. */
    hideRange?: { surah: number; from: number; to: number } | undefined;
  } | undefined;
}



const TOTAL_PAGES = 604;

// HiIAmMoot's tajweed mushaf: 604 pre-rendered pages (1340×1890 PNG)
// with matching per-word bounding-box metadata in glyphs.sql.
const pageUrl = mushafPageUrl;

const aspectRatioFor = () => '1340 / 1890';

interface DBAnnotation {
  id: string;
  surah: number;
  ayah: number;
  x: number; y: number; width: number; height: number;
}

const SURAH_FIRST_PAGE: Record<number, number> = {
  1:1,2:2,3:50,4:77,5:106,6:128,7:151,8:177,9:187,10:208,11:221,12:235,13:249,14:255,15:262,
  16:267,17:282,18:293,19:305,20:312,21:322,22:332,23:342,24:350,25:359,26:367,27:377,28:385,
  29:396,30:404,31:411,32:415,33:418,34:428,35:434,36:440,37:446,38:453,39:458,40:467,41:477,
  42:483,43:489,44:496,45:499,46:502,47:507,48:511,49:515,50:518,51:520,52:523,53:526,54:528,
  55:531,56:534,57:537,58:542,59:545,60:549,61:551,62:553,63:554,64:556,65:558,66:560,67:562,
  68:564,69:566,70:568,71:570,72:572,73:574,74:575,75:577,76:578,77:580,78:582,79:583,80:585,
  81:586,82:587,83:587,84:589,85:590,86:591,87:591,88:592,89:593,90:594,91:595,92:595,93:596,
  94:596,95:597,96:597,97:598,98:598,99:599,100:599,101:600,102:600,103:601,104:601,105:601,
  106:602,107:602,108:602,109:603,110:603,111:603,112:604,113:604,114:604,
};

const JUZ_FIRST_PAGE: Record<number, number> = {
  1:1,2:22,3:42,4:62,5:82,6:102,7:121,8:142,9:162,10:182,11:201,12:222,13:242,14:262,15:282,
  16:302,17:322,18:342,19:362,20:382,21:402,22:422,23:442,24:462,25:482,26:502,27:522,28:542,29:562,30:582,
};

function surahForPage(page: number): number {
  let result = 1;
  for (let s = 1; s <= 114; s++) {
    if (SURAH_FIRST_PAGE[s]! <= page) result = s;
    else break;
  }
  return result;
}

function juzForPage(page: number): number {
  let result = 1;
  for (let j = 1; j <= 30; j++) {
    if (JUZ_FIRST_PAGE[j]! <= page) result = j;
    else break;
  }
  return result;
}

const NO_RECTS: DBAnnotation[] = [];
const LONG_PRESS_MS = 300;
const LONG_PRESS_MOVE_TOLERANCE = 14; // px — allow small finger drift

const MushafPageView: React.FC<MushafPageViewProps> = ({ initialPage, onExit, onOpenNomadMenu, lessonPlan }) => {
  useHideBottomNav(true);
  const [page, setPage] = useState(initialPage);
  const pageArea = useRef<HTMLDivElement>(null);
  useEffect(() => { pageArea.current?.scrollTo({ top: 0 }); }, [page]);
  const [showChrome, setShowChrome] = useState(true);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  // Ayah boxes per shown page; a page counts as loaded once its boxes arrive.
  const [rectsByPage, setRectsByPage] = useState<Record<number, DBAnnotation[]>>({});
  const setPageRects = useCallback((p: number, rects: DBAnnotation[]) => setRectsByPage((m) => {
    const next: Record<number, DBAnnotation[]> = { [p]: rects };
    for (const k of Object.keys(m)) if (Math.abs(Number(k) - p) === 1) next[Number(k)] = m[Number(k)]!;
    return next;
  }), []);
  const annotations = rectsByPage[page] ?? NO_RECTS;
  const loaded = !!rectsByPage[page];
  const [popupTarget, setPopupTarget] = useState<MushafAyahTarget | null>(null);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [showReciterSheet, setShowReciterSheet] = useState(false);
  const [showBookSettings, setShowBookSettings] = useState(false);
  const [showNavigation, setShowNavigation] = useState(false);
  const [showTajweed, setShowTajweedState] = useState(getShowTajweed);
  const [paper, setPaper] = useState(getMushafPaper);
  const [mushafType, setMushafTypeState] = useState(getMushafType);
  const [spreadMode, setSpreadMode] = useState(getMushafSpreadMode);
  const [screenLayout, setScreenLayout] = useState(() => ({
    large: window.matchMedia(MUSHAF_LARGE_SCREEN).matches,
    wide: window.matchMedia(MUSHAF_WIDE_SCREEN).matches,
  }));
  useEffect(() => {
    const large = window.matchMedia(MUSHAF_LARGE_SCREEN);
    const wide = window.matchMedia(MUSHAF_WIDE_SCREEN);
    const update = () => setScreenLayout({ large: large.matches, wide: wide.matches });
    const queries = [large, wide];
    queries.forEach((mq) => mq.addEventListener ? mq.addEventListener('change', update) : mq.addListener(update));
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    update();
    return () => {
      queries.forEach((mq) => mq.removeEventListener ? mq.removeEventListener('change', update) : mq.removeListener(update));
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  // Both DigitalKhatt editions (1421 and 1405) share this reader; the name predates 1405.
  const isNewMadina = isDigitalKhattEdition(mushafType);
  const reciteEdition = mushafType === 'madani_1405' ? 'madani_1405' : 'madani_1421';
  useEffect(() => {
    const first = mushafPageRanges(mushafType)[page - 1];
    if (first) recordMushafPage({ page, surah: first[0], ayah: first[1] });
  }, [page, mushafType]);
  const spread = isNewMadina && shouldShowMushafSpread(spreadMode, screenLayout.large, screenLayout.wide);
  const pair = spreadPages(page);
  // Book order on screen: the even page on the left, the odd page on the right.
  const shownPages = spread ? [pair.left, pair.right] : [page];
  useEffect(() => { setRectsByPage({}); }, [mushafType]);
  // Hide & Reveal runs on the vector page so words can be hidden one by one (Tarteel's method).
  const [hideMode, setHideMode] = useState(false);
  const advanceRecitePage = useCallback((nextPage: number) => {
    // Speech advances one printed page, even when swipes advance a whole spread.
    setPage(nextPage);
    if (!spread || spreadPages(nextPage).right !== spreadPages(nextPage - 1).right) setSlideDir('next');
  }, [spread]);
  const recite = useMushafRecite(page, advanceRecitePage, reciteEdition);
  const isVector = true; void mushafType; // Vector pages only — scanned images were removed.
  const [svgRatio, setSvgRatio] = useState(0.62);
  useEffect(() => {
    const r = () => { setShowTajweedState(getShowTajweed()); setMushafTypeState(getMushafType()); setPaper(getMushafPaper()); setSpreadMode(getMushafSpreadMode()); };
    window.addEventListener(MUSHAF_SETTINGS_EVENT, r);
    return () => window.removeEventListener(MUSHAF_SETTINGS_EVENT, r);
  }, []);
  // Hide & Reveal (lesson plan only): ayahs in hideRange stay covered until
  // recited along with the audio or tapped to peek.
  const hideRange = lessonPlan?.hideRange;
  // ayah -> number of words revealed (Infinity = whole ayah).
  const [revealed, setRevealed] = useState<Map<number, number>>(() => new Map());
  const [wordCounts, setWordCounts] = useState<Record<string, number>>({});
  const mergeWordCounts = useCallback((counts: Record<string, number>) => setWordCounts((c) => ({ ...c, ...counts })), []);
  const resetHidden = useCallback(() => setRevealed(new Map()), []);
  const inHideRange = (s: number, a: number) =>
    !!hideMode && !!hideRange && s === hideRange.surah && a >= hideRange.from && a <= hideRange.to;
  const revealedCount = (a: number) => revealed.get(a) ?? 0;
  const isHidden = (s: number, a: number) =>
    inHideRange(s, a) && revealedCount(a) < (wordCounts[`${s}:${a}`] ?? Infinity);
  const revealAyah = (a: number) => setRevealed((m) => new Map(m).set(a, Infinity));
  const isWordHidden = useCallback((s: number, a: number, w: number) =>
    !lessonPlan ? hideMode && reciteWordHidden(recite.revealedWords, s, a, w) :
    !!hideMode && !!hideRange && s === hideRange.surah && a >= hideRange.from && a <= hideRange.to
    && w > (revealed.get(a) ?? 0), [hideMode, hideRange?.surah, hideRange?.from, hideRange?.to, revealed, lessonPlan, recite.revealedWords]);
  const firstHiddenAyah = () => {
    if (!hideRange) return null;
    for (let a = hideRange.from; a <= hideRange.to; a++) if (isHidden(hideRange.surah, a)) return a;
    return null;
  };
  const revealNextWord = () => {
    const a = firstHiddenAyah(); if (a == null) return;
    triggerHaptic('light');
    setRevealed((m) => new Map(m).set(a, (m.get(a) ?? 0) + 1));
  };
  const revealNextAyah = () => {
    const a = firstHiddenAyah(); if (a == null) return;
    triggerHaptic('light'); revealAyah(a);
  };
  const [showRangeSheet, setShowRangeSheet] = useState(false);
  const [highlights, setHighlights] = useState<HighlightMap>(() => readHighlights());
  useEffect(() => {
    const refresh = () => setHighlights(readHighlights());
    window.addEventListener('mushaf-highlights-changed', refresh);
    const onStorage = (e: StorageEvent) => { if (e.key === MUSHAF_HIGHLIGHTS_KEY) refresh(); };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('mushaf-highlights-changed', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const firstAyahOnPage = useMemo(() => {
    if (annotations.length > 0) {
      const sorted = [...annotations].sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));
      return { surah: sorted[0]!.surah, ayah: sorted[0]!.ayah };
    }
    return { surah: surahForPage(page), ayah: 1 };
  }, [annotations, page]);
  const [pageBookmarked, setPageBookmarked] = useState(() => isPageBookmarked(page));
  useEffect(() => { setPageBookmarked(isPageBookmarked(page)); }, [page]);
  useEffect(() => {
    const refresh = () => setPageBookmarked(isPageBookmarked(page));
    window.addEventListener('mushaf-page-bookmarks-changed', refresh);
    const onStorage = (e: StorageEvent) => { if (e.key === MUSHAF_PAGE_BOOKMARKS_KEY) refresh(); };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('mushaf-page-bookmarks-changed', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [page]);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSurahPicker, setShowSurahPicker] = useState(false);

  const {
    isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio,
    rangePlayback, startRangePlayback, stopRangePlayback, updateRangeRepeat, skipNextAyah, skipPrevAyah,
    playbackRate, setPlaybackRate,
  } = useAudio();
  const { selectedReciter } = useQuran();
  const startRecite = () => {
    if (!loaded) { toast('Please wait for the page to load'); return; }
    if (!isNewMadina) { toast('Recite is available with the Madani 1421 and 1405 Mushafs'); return; }
    stopAudio(); stopRangePlayback(); setShowChrome(true);
    void recite.start();
  };
  useEffect(() => { recite.stop(); }, [mushafType]); // eslint-disable-line react-hooks/exhaustive-deps

  const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5];




  // Warm a window of neighbouring pages both into the browser image decoder
  // and into Cache Storage, so rapid swiping never waits on the network.
  useEffect(() => {
    const neighbours = [page - 3, page - 2, page - 1, page + 1, page + 2, page + 3].filter(
      (p) => p >= 1 && p <= TOTAL_PAGES,
    );
    neighbours.forEach((p) => {
      const img = new Image();
      img.src = pageUrl(p);
    });
    prefetchMushafPages(neighbours);
  }, [page]);

  const audioLingerTimer = useRef<number | null>(null);
  const cancelAudioLinger = useCallback(() => {
    if (audioLingerTimer.current !== null) {
      window.clearTimeout(audioLingerTimer.current);
      audioLingerTimer.current = null;
    }
  }, []);

  // When audio starts playing, auto-hide the top chrome after 2s so the mushaf
  // page is unobstructed. The bottom transport bar remains visible during
  // playback (mirroring the Quran.com apps) for instant, jitter-free control.
  useEffect(() => {
    if (isPlaying) {
      setShowChrome(true);
      cancelAudioLinger();
      audioLingerTimer.current = window.setTimeout(() => {
        setShowChrome(false);
        audioLingerTimer.current = null;
      }, 2000);
    } else {
      cancelAudioLinger();
      setShowChrome(true);
    }
    return () => cancelAudioLinger();
  }, [isPlaying, cancelAudioLinger]);

  const toggleChrome = useCallback(() => {
    if (recite.status !== 'idle') return;
    cancelAudioLinger();
    setShowChrome((v) => !v);
  }, [cancelAudioLinger, recite.status]);


  useEffect(() => { prefetchTajweedGlyphs(); }, []);

  useEffect(() => {
    let cancelled = false;
    if (isVector) return;
    // Derive per-line ayah boxes from the HiIAmMoot glyph metadata.
    getAyahLineRectsForPage(page)
      .then((rects) => {
        if (!cancelled) setPageRects(page, rects as DBAnnotation[]);
      })
      .catch(() => { /* ignore — annotations stay empty */ });
    return () => { cancelled = true; };
  }, [page, isVector, setPageRects]);


  // Track swipe direction so the page container can animate accordingly.
  // 'next' = advancing (page + 1), 'prev' = going back (page - 1).
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null);
  const goPrev = useCallback(() => {
    setPage((p) => {
      const target = prevMushafPage(p, spread);
      if (target === p) return p;
      triggerHaptic('light');
      setSlideDir('prev');
      return target;
    });
  }, [spread]);
  const goNext = useCallback(() => {
    setPage((p) => {
      const target = nextMushafPage(p, spread);
      if (target === p) return p;
      triggerHaptic('light');
      setSlideDir('next');
      return target;
    });
  }, [spread]);

  const { onTouchStart, onTouchMove, onTouchEnd } = useSwipeGesture({ onSwipeLeft: goPrev, onSwipeRight: goNext, threshold: 50 });
  const pressedAnn = pressedId ? shownPages.flatMap((p) => rectsByPage[p] ?? NO_RECTS).find((x) => x.id === pressedId) : null;

  const surahNum = useMemo(() => surahForPage(page), [page]);
  const juzNum = useMemo(() => juzForPage(page), [page]);
  const surah = surahMap.get(surahNum);
  const surahEn = surah?.englishName ?? `Surah ${surahNum}`;

  // Long-press handling per annotation
  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);
  const pressStartPos = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  useEffect(() => () => clearLongPress(), [page]);

  const startPress = (a: DBAnnotation, e: React.PointerEvent) => {
    if (lessonPlan || e.button !== 0) return;
    longPressFired.current = false;
    pressStartPos.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      triggerHaptic('medium');
      setPressedId(a.id);
      setPopupTarget({
        surah: a.surah, ayah: a.ayah,
      });
    }, LONG_PRESS_MS);
  };

  const movePress = (e: React.PointerEvent) => {
    if (!pressStartPos.current || longPressTimer.current === null) return;
    const dx = e.clientX - pressStartPos.current.x;
    const dy = e.clientY - pressStartPos.current.y;
    if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_TOLERANCE) clearLongPress();
  };

  const cancelPress = () => {
    clearLongPress();
    pressStartPos.current = null;
  };



  const handleAyahClick = (e: React.MouseEvent, a: DBAnnotation) => {
    if (!lessonPlan && (hideMode || recite.status !== 'idle')) { e.stopPropagation(); return; }
    if (lessonPlan && isHidden(a.surah, a.ayah)) {
      e.stopPropagation();
      triggerHaptic('light');
      revealAyah(a.ayah);
      return;
    }
    // A short tap on an ayah acts like a page tap — toggle chrome.
    // Long press already handled by timer.
    if (longPressFired.current) {
      e.stopPropagation();
      longPressFired.current = false;
      return;
    }
    if (lessonPlan) {
      // Lesson Plan: one tap plays that ayah.
      e.stopPropagation();
      triggerHaptic('light');
      if (lessonPlan.onAyahTap) { lessonPlan.onAyahTap(a.surah, a.ayah); return; }
      stopRangePlayback();
      playAyah(a.surah, a.ayah);
      return;
    }
    // let click bubble to root -> toggles chrome
  };

  // Player controls
  const isSurahPlaying = isPlaying && currentTrack?.surahNumber === surahNum;
  const hasActiveAudio = !!currentTrack;

  // Range setup — mirrors SurahPage's cross-surah RangePlayerControls.
  const surahAyahCount = surah?.numberOfAyahs ?? 1;
  const [rangeStartSurah, setRangeStartSurah] = useState(surahNum);
  const [rangeStartAyah, setRangeStartAyah] = useState(1);
  const [rangeEndSurah, setRangeEndSurah] = useState(surahNum);
  const [rangeEndAyah, setRangeEndAyah] = useState(surahAyahCount);
  const [rangeLoop, setRangeLoop] = useState(false);
  const [rangeRepeat, setRangeRepeat] = useState(1);
  const [rangeLoopCount, setRangeLoopCount] = useState(1);
  const [rangeEndAtPreset, setRangeEndAtPreset] = useState<RangeEndAtPreset>('custom');
  const [repeatMode, setRepeatMode] = useState<'off' | '1' | '2' | 'loop'>('off');
  useEffect(() => {
    setRangeStartSurah(surahNum);
    setRangeStartAyah(1);
    setRangeEndSurah(surahNum);
    setRangeEndAyah(surahAyahCount);
    setRangeEndAtPreset('custom');
  }, [surahNum, surahAyahCount]);

  // Unique surahs appearing on the current page, in reading order,
  // with the first ayah of each surah that appears on this page.
  const surahsOnPage = useMemo(() => {
    const map = new Map<number, number>();
    const sorted = [...annotations].sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));
    for (const a of sorted) {
      if (!map.has(a.surah)) map.set(a.surah, a.ayah);
      else if (a.ayah < (map.get(a.surah) ?? Infinity)) map.set(a.surah, a.ayah);
    }
    return Array.from(map.entries()).map(([surah, firstAyah]) => ({ surah, firstAyah }));
  }, [annotations]);

  const startPlaybackFromSurah = useCallback((s: number, startAyah = 1) => {
    const info = surahMap.get(s);
    const endAyah = info?.numberOfAyahs ?? 1;
    const loop = repeatMode === 'loop';
    const repeatCount = repeatMode === '1' ? 2 : repeatMode === '2' ? 3 : 1;
    startRangePlayback(s, startAyah, s, endAyah, loop, repeatCount);
  }, [repeatMode, startRangePlayback]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) {
      pauseAudio();
    } else if (currentTrack) {
      resumePlayback();
    } else if (surahsOnPage.length > 1) {
      // Multi-surah page → ask which surah to start from.
      setShowSurahPicker(true);
    } else {
      startPlaybackFromSurah(surahNum, 1);
    }
  };

  const cycleRepeatMode = () => {
    setRepeatMode((prev) => {
      const next: typeof prev = prev === 'off' ? '1' : prev === '1' ? '2' : prev === '2' ? 'loop' : 'off';
      const loop = next === 'loop';
      const repeatCount = next === '1' ? 2 : next === '2' ? 3 : 1;
      if (rangePlayback) {
        // Live-update settings on the running stream — do NOT restart,
        // otherwise playback jumps/stops.
        updateRangeRepeat(loop, repeatCount, 1);
      }
      return next;
    });
  };

  const handleStartRange = () => {
    startRangePlayback(
      rangeStartSurah, rangeStartAyah,
      rangeEndSurah, rangeEndAyah,
      rangeLoop, rangeRepeat, rangeLoopCount,
    );
    setShowRangeSheet(false);
  };

  const currentRangeAyah = currentTrack?.ayahNumber ?? 0;

  // Per-line rects for the currently playing ayah on this page. Sorted top→bottom
  // so slot indexes are stable across ayahs and the overlay morphs smoothly.
  const playingRectsFor = (p: number) => {
    if (!currentTrack) return NO_RECTS;
    return (rectsByPage[p] ?? NO_RECTS)
      .filter((a) => a.surah === currentTrack.surahNumber && a.ayah === currentTrack.ayahNumber)
      .sort((a, b) => a.y - b.y);
  };

  // Hide & Reveal: playback reveals each ayah as it's reached.
  useEffect(() => {
    if (!hideMode || !hideRange || !currentTrack || !isPlaying) return;
    if (currentTrack.surahNumber !== hideRange.surah) return;
    const n = currentTrack.ayahNumber;
    setRevealed((m) => (m.get(n) === Infinity ? m : new Map(m).set(n, Infinity)));
  }, [hideMode, hideRange?.surah, currentTrack?.surahNumber, currentTrack?.ayahNumber, isPlaying]);


  // Lesson Plan: follow the playing ayah across page turns.
  useEffect(() => {
    if (!lessonPlan || !currentTrack || annotations.length === 0) return;
    const key = (s: number, a: number) => s * 1000 + a;
    const t = key(currentTrack.surahNumber, currentTrack.ayahNumber);
    const keys = annotations.map((a) => key(a.surah, a.ayah));
    if (keys.includes(t)) return;
    // Book view: the ayah may sit on the facing page, which needs no page turn.
    const facing = shownPages.find((p) => p !== page && (rectsByPage[p] ?? NO_RECTS).some((a) => key(a.surah, a.ayah) === t));
    if (facing) { setPage(facing); return; }
    if (t > Math.max(...keys)) goNext();
    else if (t < Math.min(...keys)) goPrev();
  }, [lessonPlan, currentTrack?.surahNumber, currentTrack?.ayahNumber, annotations, goNext, goPrev]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard page turns for screens without touch: the book reads right to left, so Left goes forward.
  const overlayOpen = actionMenuOpen || showNavigation || !!popupTarget || showRangeSheet || showBookSettings || showReciterSheet || showSurahPicker;
  useEffect(() => {
    if (overlayOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowLeft') goNext();
      else if (e.key === 'ArrowRight') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayOpen, goNext, goPrev]);

  const handleBookmarkPage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const added = togglePageBookmark(page, firstAyahOnPage.surah);
    setPageBookmarked(added);
    toast.success(added ? `Page ${page} bookmarked` : 'Page bookmark removed');
  };

  return (
    <div
      className={cn('mushaf-reader-viewport fixed inset-0 z-[200] overflow-hidden', isVector ? `mushaf-paper-white mushaf-paper-${paper}` : 'bg-[#fbf5e6]')}
      data-chrome={showChrome && !popupTarget ? 'visible' : 'hidden'}
      onClick={toggleChrome}
      {...(actionMenuOpen || showNavigation || popupTarget ? {} : { onTouchStart, onTouchMove, onTouchEnd })}
    >
      {isVector && isNewMadina && !spread && shownPages.map((p) => (
        <div
          key={`side-${p % 2}`}
          aria-hidden="true"
          className={cn('digitalkhatt-book-side absolute inset-y-0 pointer-events-none', p % 2 === 0 ? 'left-0' : 'right-0')}
          data-side={p % 2 === 0 ? 'left' : 'right'}
        >
          <span /><span /><span />
        </div>
      ))}
      {/* Page area */}
      <div ref={pageArea} className={cn('absolute inset-0 flex items-center justify-center', isVector && isNewMadina && 'digitalkhatt-page-area')}>
        {!loaded && <Loader2 className="w-7 h-7 animate-spin text-foreground/50 absolute z-10" />}

        <div
          className={cn('relative overflow-visible', isVector && isNewMadina && 'digitalkhatt-page-frame', !isVector && 'bg-[#fbf5e6]')}
          data-spread={spread ? 'true' : undefined}
          style={{
            ...(isVector && isNewMadina ? {
              // Responsive frame CSS preserves the SVG ratio at full phone width.
            } : {
            aspectRatio: isVector ? String(svgRatio) : aspectRatioFor(),
            // Fit the entire mushaf page within the viewport in both
            // portrait and landscape. The page's intrinsic ratio is
            // 1340:1890 (portrait). We pick the height that fits both
            // dimensions: the smaller of the full viewport height, or
            // the viewport width scaled to the page ratio. Width is then
            // derived from the aspect-ratio, guaranteeing the whole page
            // is visible with no cropping on phones, tablets, or desktop.
            // Reserve room for the top and bottom bars so on wide screens
            // (iPad/desktop) the page sits between them instead of under them.
            // On phones the width term is smaller, so nothing changes there.
            height: isVector
              // Vector pages: width-first, edge-to-edge with ~10px gutters.
              ? `min(calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 160px), calc((100vw - 20px) * ${1 / svgRatio}))`
              : `min(calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 160px), calc(100vw * ${1890 / 1340}))`,
            }),
            maxHeight: isVector && isNewMadina ? undefined : '100%',
            maxWidth: '100%',
          }}
        >
          {isNewMadina && spread && shownPages.map((p) => (
            <div key={`book-side-${p % 2}`} aria-hidden="true"
              className={cn('digitalkhatt-book-side absolute inset-y-0 pointer-events-none', p % 2 === 0 ? 'left-0' : 'right-0')}
              data-side={p % 2 === 0 ? 'left' : 'right'}>
              <span /><span /><span />
            </div>
          ))}
          {isVector && loaded && !isNewMadina && (
            <>
              <div className="mushaf-page-meta absolute left-0 right-0 -top-6 flex items-center justify-between px-1 text-[11px] font-medium pointer-events-none">
                <span>{surah?.englishName ?? ''}</span>
                <span>Juz {juzNum}</span>
                <span>Hizb {hizbOfPage(page)}</span>
              </div>
              <div className="mushaf-page-meta absolute left-0 right-0 -bottom-6 text-center text-[11px] font-medium pointer-events-none">{page}</div>
            </>
          )}
          <div
            key={`page-${spread ? pair.right : page}`}
            className={cn(
              'absolute inset-0',
              // Flip the transition animation order vs. the navigation
              // direction so the page visually enters from the opposite side.
              slideDir === 'next' && 'mushaf-slide-prev',
              slideDir === 'prev' && 'mushaf-slide-next',
            )}
          >
            {shownPages.map((p) => {
              const leafRects = rectsByPage[p] ?? NO_RECTS;
              const leafLoaded = !!rectsByPage[p];
              return (
              <div
                key={p}
                data-leaf={p}
                className={cn('absolute inset-y-0', spread ? 'w-1/2' : 'inset-x-0', spread && (p % 2 === 0 ? 'left-0' : 'left-1/2'))}
                // Book view: the page last touched is the one the title, bookmark and Recite act on.
                onClick={() => { if (p !== page && !lessonPlan && recite.status === 'idle') setPage(p); }}
              >
            {isVector && isNewMadina ? (
              <DigitalKhattMushafPage
                key={`digitalkhatt-${mushafType}-${p}`}
                page={p}
                edition={reciteEdition}
                tajweed={showTajweed}
                activeWord={recite.activeWord}
                isWordHidden={hideMode ? isWordHidden : undefined}
                onWordCounts={mergeWordCounts}
                onLoaded={(rects, crop) => {
                  setSvgRatio(crop.w / crop.h);
                  setPageRects(p, rects as DBAnnotation[]);
                }}
              />
            ) : isVector ? (
              <SvgMushafPage
                key={`svg-${mushafType}-${p}`}
                page={p}
                edition="madani_1441"
                tajweed={showTajweed}
                isWordHidden={hideMode ? isWordHidden : undefined}
                onWordCounts={mergeWordCounts}
                onLoaded={(rects, crop) => {
                  setSvgRatio(crop.w / crop.h);
                  setPageRects(p, rects as DBAnnotation[]);
                }}
              />
            ) : null}

                {/* Smooth playing-ayah overlay: fixed slots that morph position/size
                    between the current ayah's per-line rects. Multi-line ayahs get
                    multiple boxes; slots not needed fade out without teleporting. */}
                {leafLoaded && (
                  <PlayingAyahOverlay
                    rects={playingRectsFor(p)}
                    active={isPlaying && !!currentTrack}
                  />
                )}

                {leafLoaded && leafRects.map((a) => {
                  const highlighted = !!pressedAnn && pressedAnn.surah === a.surah && pressedAnn.ayah === a.ayah;
                  const userHighlight = highlights[ayahKey(a.surah, a.ayah)];
                  const isUserHighlighted = !!userHighlight;
                  const hasNote = !!userHighlight?.note;
                  return (
                    <button
                      key={a.id}
                      onClick={(e) => handleAyahClick(e, a)}
                      onPointerDown={(e) => { e.stopPropagation(); startPress(a, e); }}
                      onPointerMove={movePress}
                      onPointerUp={(e) => { if (longPressFired.current) e.stopPropagation(); cancelPress(); }}
                      onPointerCancel={cancelPress}
                      onContextMenu={(e) => e.preventDefault()}
                      aria-label={`Ayah ${a.surah}:${a.ayah}`}
                      className={cn(
                        'absolute mushaf-ayah-highlight rounded-sm',
                        (highlighted
                          ? 'bg-amber-400/30 ring-2 ring-amber-500/60'
                          : isUserHighlighted
                            ? 'bg-yellow-300/35 ring-1 ring-yellow-500/60 mix-blend-multiply'
                            : '')
                      )}
                      title={hasNote ? userHighlight?.note : undefined}
                      style={{
                        left: `${a.x}%`,
                        top: `${a.y}%`,
                        width: `${a.width}%`,
                        height: `${a.height}%`,
                        touchAction: 'manipulation',
                        WebkitTouchCallout: 'none',
                      }}
                    >
                      {hasNote && (
                        <span
                          className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-yellow-500 ring-1 ring-white/80 pointer-events-none"
                          aria-hidden
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              );
            })}
              </div>
            </div>
          </div>

      {popupTarget && <MushafAyahActionSheet key={`${popupTarget.surah}:${popupTarget.ayah}`} target={popupTarget} paper={paper} onClose={() => { setPopupTarget(null); setPressedId(null); }} />}
      {/* Top chrome overlay — frosted app theme (hidden while the ayah popup is open) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'mushaf-top-chrome absolute top-0 left-0 right-0 z-20',
          (showChrome && !popupTarget) ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'
        )}

        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {lessonPlan ? (
        <div className="flex items-center gap-2 px-2 py-2.5 bg-background/25 backdrop-blur-2xl backdrop-saturate-150 border-b border-border/20 shadow-xs">
          <button
            onClick={(e) => { e.stopPropagation(); onExit(); }}
            className="p-2 text-foreground/80 hover:text-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-foreground font-semibold text-[15px] leading-tight truncate">{lessonPlan.title}</div>
            <div className="text-muted-foreground text-[11px] leading-tight mt-0.5 truncate">
              {lessonPlan.subtitle ? `${lessonPlan.subtitle} · ` : ''}Page {page} · {hideMode ? 'Tap a hidden ayah to peek' : 'Tap an ayah to play'}
            </div>
          </div>
          {hideRange && hideMode && (
            <button
              onClick={(e) => { e.stopPropagation(); resetHidden(); }}
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Hide all ayahs again"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}
          {hideRange && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (!hideMode) resetHidden();
                setHideMode((v) => !v);
              }}
              className={cn('p-2 rounded-full', hideMode ? 'text-primary bg-primary/15' : 'text-foreground/80 hover:text-foreground')}
              aria-label={hideMode ? 'Show all ayahs' : 'Hide ayahs to memorise'}
              aria-pressed={hideMode}
            >
              {hideMode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); setShowBookSettings(true); }}
            className="p-2 text-foreground/80 hover:text-foreground"
            aria-label="Book settings"
          >
            <Settings2 className="w-5 h-5" />
          </button>
        </div>
        ) : (
        <div className="mushaf-tarteel-bar flex items-center gap-1 px-2 py-2">
          <Button variant="ghost"
            onClick={(e) => { e.stopPropagation(); onOpenNomadMenu?.(); }}
            className="mushaf-chrome-icon"
            aria-label="Menu"
          >
            <Menu className="w-6 h-6" strokeWidth={2.5} />
          </Button>
          <div className="mushaf-tarteel-capsule flex-1 min-w-0 flex items-center rounded border pl-2 pr-0">
            <Button variant="ghost"
              type="button"
              onClick={(e) => { e.stopPropagation(); setShowChrome(true); setShowNavigation(true); }}
              aria-label="Open Quran navigation" className="mushaf-title-button flex-1 min-w-0 text-left py-1.5 px-0 h-auto block"
            >
              <div className="text-[14px] font-medium leading-tight truncate">{recite.activeWord ? surahMap.get(recite.activeWord.surah)?.englishName ?? surahEn : surahEn}</div>
              <div className="mushaf-chrome-secondary text-[12px] leading-tight mt-0.5 truncate">
                {spread ? `Pages ${pair.right}–${pair.left}` : `Page ${page}`} | Juz {juzNum} | Hizb {hizbOfPage(page)}
                {recite.activeWord && ` | ${recite.activeWord.surah}:${recite.activeWord.ayah}`}
              </div>
            </Button>
            <Button variant="ghost"
              onClick={handleBookmarkPage}
              className={cn('mushaf-chrome-icon mushaf-bookmark-icon', pageBookmarked && 'mushaf-bookmarked')}
              aria-label={pageBookmarked ? 'Remove bookmark' : 'Bookmark page'}
            >
              <Bookmark className="w-5 h-5 fill-current" />
            </Button>
          </div>
          <Button variant="ghost"
            onClick={(e) => { e.stopPropagation(); toast('Search is coming soon'); }}
            className="mushaf-chrome-icon"
            aria-label="Search"
          >
            <Search className="w-6 h-6" strokeWidth={3} />
          </Button>
          <Button variant="ghost"
            onClick={(e) => { e.stopPropagation(); setShowBookSettings(true); }}
            className="mushaf-chrome-icon"
            aria-label="Book settings"
          >
            <Settings className="w-6 h-6" strokeWidth={2.5} />
          </Button>
        </div>
        )}
      </div>

      {/* Bottom chrome overlay — frosted app theme (hidden while the ayah popup is open).
           During active playback the transport bar stays pinned (Quran.com-style)
           so play/skip/repeat/speed remain one tap away without a chrome cycle.
           The inactive "Reciter · Play" bar auto-hides with the top chrome. */}
      {lessonPlan?.bottomBar ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-0 left-0 right-0 z-20"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {hideRange && hideMode && (
            <div className="flex items-center justify-center gap-2 px-3 pb-2">
              <button onClick={(e) => { e.stopPropagation(); revealNextWord(); }} className="px-4 py-2 rounded-full bg-primary/15 text-primary text-sm font-semibold">Next word</button>
              <button onClick={(e) => { e.stopPropagation(); revealNextAyah(); }} className="px-4 py-2 rounded-full bg-primary/15 text-primary text-sm font-semibold">Reveal ayah</button>
            </div>
          )}
          {lessonPlan.bottomBar}
        </div>
      ) : (
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'mushaf-bottom-chrome absolute bottom-0 left-0 right-0 z-20',
          ((showChrome || hasActiveAudio) && !popupTarget) ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {hasActiveAudio ? (
          <div className="mushaf-tarteel-bar mushaf-audio-bar flex items-center justify-between gap-1 px-3 py-3">
            <button
              onClick={(e) => { e.stopPropagation(); stopAudio(); stopRangePlayback(); }}
              className="p-2 text-foreground/80 hover:text-destructive active:scale-90 transition-transform duration-100"
              aria-label="Stop"
            >
              <Square className="w-5 h-5 fill-current" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); skipPrevAyah(); }}
              className="p-2 text-foreground/80 hover:text-foreground active:scale-90 transition-transform duration-100"
              aria-label="Previous ayah"
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              className="p-3 rounded-full bg-primary/15 text-primary hover:bg-primary/25 active:scale-95 transition-transform duration-100"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {/* Only show the spinner on cold start (no track yet). Between-ayah
                  transitions in the stream engine briefly toggle isLoading, which
                  otherwise made the play icon flash into a spinner on every skip. */}
              {isLoading && !currentTrack ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current" />
              )}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); skipNextAyah(); }}
              className="p-2 text-foreground/80 hover:text-foreground active:scale-90 transition-transform duration-100"
              aria-label="Next ayah"
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); cycleRepeatMode(); }}
              className={cn(
                'relative p-2 active:scale-90 transition-transform duration-100',
                repeatMode !== 'off' ? 'text-primary' : 'text-foreground/80 hover:text-foreground'
              )}
              aria-label="Repeat"
            >
              <Repeat className="w-5 h-5" />
              {repeatMode !== 'off' && repeatMode !== 'loop' && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] font-bold text-primary bg-background rounded-full min-w-[16px] h-4 px-0.5 flex items-center justify-center border border-border">
                  {repeatMode}
                </span>
              )}
              {repeatMode === 'loop' && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-primary" />
              )}
            </button>
            <div className="relative">
              <button
                onClick={(e) => { e.stopPropagation(); setShowSpeedMenu((v) => !v); }}
                className="relative p-2 text-foreground/80 hover:text-foreground active:scale-90 transition-transform duration-100"
                aria-label={`Playback speed ${playbackRate}x`}
              >
                <Gauge className="w-5 h-5" />
                <span className="absolute -bottom-0.5 right-0 text-[9px] font-semibold text-primary leading-none">
                  {playbackRate}x
                </span>
              </button>
              {showSpeedMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowSpeedMenu(false)} />
                  <div className="absolute bottom-full right-0 mb-2 z-50 min-w-[110px] rounded-xl bg-card/95 backdrop-blur-xl border border-border/40 shadow-xl overflow-hidden animate-fade-in">
                    {SPEED_OPTIONS.map((r) => (
                      <button
                        key={r}
                        onClick={(e) => { e.stopPropagation(); setPlaybackRate(r); setShowSpeedMenu(false); }}
                        className={cn(
                          'w-full px-3 py-2 text-sm text-left hover:bg-primary/10 transition-colors',
                          r === playbackRate ? 'text-primary font-semibold' : 'text-foreground/80',
                        )}
                      >
                        {r}x{r === 1 ? ' (Normal)' : ''}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); setShowRangeSheet(true); }}
              className="p-2 text-foreground/80 hover:text-foreground active:scale-90 transition-transform duration-100"
              aria-label="Range player settings"
            >
              <Settings2 className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <MushafActionControls
            onListen={() => { recite.stop(); setShowRangeSheet(true); }}
            onRecite={startRecite}
            onStopRecite={recite.stop}
            reciteStatus={recite.status}
            reciteSeconds={recite.seconds}
            hideVerses={hideMode}
            onToggleHide={() => { setHideMode(v => !v); toast(`Hidden Verses: ${hideMode ? 'Disabled' : 'Enabled'}`, { position: 'top-center', duration: 1400 }); }}
            onRevealNextWord={recite.revealNextWord}
            onRevealFullAyah={recite.revealFullAyah}
            hintsReady={recite.wordsReady}
            onExit={onExit}
            onUnavailable={label => toast(`${label} is not connected yet`)}
            onExpandedChange={setActionMenuOpen}
          />
        )}
      </div>
      )}


      <Sheet open={showReciterSheet} onOpenChange={setShowReciterSheet}>
        <SheetContent
          side="bottom"
          onClick={(e) => e.stopPropagation()}
          className="h-[80vh] rounded-t-2xl bg-card/95 backdrop-blur-xl border-t border-border/40 overflow-y-auto z-[220]"
        >
          <SheetHeader>
            <SheetTitle>Choose Reciter</SheetTitle>
          </SheetHeader>
          <div className="mt-4 pb-8">
            <ReciterSelector />
          </div>
        </SheetContent>
      </Sheet>

      {showRangeSheet && (
        <MushafPlayAudioPanel
          page={page}
          onClose={() => setShowRangeSheet(false)}
        />
      )}

      {showSurahPicker && (
        <div
          className="fixed inset-0 z-[240] flex items-center justify-center px-6 bg-black/50 backdrop-blur-xs animate-fade-in"
          onClick={(e) => { e.stopPropagation(); setShowSurahPicker(false); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-card/95 backdrop-blur-xl border border-border/40 shadow-2xl overflow-hidden"
          >
            <div className="px-5 pt-5 pb-3 text-foreground font-semibold text-[17px]">
              Start playback from:
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {surahsOnPage.map(({ surah: s, firstAyah }) => {
                const info = surahMap.get(s);
                return (
                  <button
                    key={s}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSurahPicker(false);
                      triggerHaptic('light');
                      startPlaybackFromSurah(s, firstAyah);
                    }}
                    className="w-full text-left px-5 py-4 text-foreground text-[16px] hover:bg-primary/10 active:bg-primary/15 border-t border-border/30 transition-colors"
                  >
                    {info?.englishName ?? `Surah ${s}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {showNavigation && (
        <MushafNavigationSheet
          page={page}
          paper={paper}
          onClose={() => setShowNavigation(false)}
          onSelect={(target) => {
            recite.stop();
            setSlideDir(target > page ? 'next' : target < page ? 'prev' : null);
            setPage(target);
            setPopupTarget(null);
            setPressedId(null);
            setShowChrome(true);
            setShowNavigation(false);
          }}
        />
      )}
      <MushafTypeSheet open={showBookSettings} onClose={() => setShowBookSettings(false)} />
    </div>
  );
};

export default MushafPageView;

// -----------------------------------------------------------------------------
// PlayingAyahOverlay
// -----------------------------------------------------------------------------
// Renders a fixed pool of absolutely-positioned boxes that morph (via CSS
// transitions on left/top/width/height/opacity) between the per-line rects of
// the currently playing ayah. When the ayah changes, each slot glides to its
// new line rect rather than teleporting; if the new ayah has fewer lines than
// the previous one, the leftover slots fade out in place. If it has more
// lines, the extra slots fade in at their new positions.
//
// This mirrors the Quran.com Android app's highlight, which never unmounts —
// it just animates its geometry.
// -----------------------------------------------------------------------------
const MAX_HIGHLIGHT_SLOTS = 6;

interface Rect { x: number; y: number; width: number; height: number }

const PlayingAyahOverlay: React.FC<{ rects: Rect[]; active: boolean }> = ({ rects, active }) => {
  // Persist last-known rect per slot so a fading-out slot doesn't jump.
  const lastRectsRef = useRef<(Rect | null)[]>(Array(MAX_HIGHLIGHT_SLOTS).fill(null));

  // Assign each incoming rect to the slot whose previous rect is *closest* to
  // it (nearest neighbor in normalized page space). This way, when playback
  // moves from a two-line ayah to the next ayah, the slot that held the
  // BOTTOM line of the previous ayah (spatially adjacent to the top of the
  // next ayah) is the one that glides forward — while the slot that held the
  // TOP line simply fades in place. Without this, sorting top→bottom made the
  // top slot leap across the page.
  const slots: { rect: Rect; visible: boolean }[] = Array.from(
    { length: MAX_HIGHLIGHT_SLOTS },
    (_, i) => ({ rect: lastRectsRef.current[i] ?? { x: 0, y: 0, width: 0, height: 0 }, visible: false }),
  );

  const remainingSlots = new Set<number>(Array.from({ length: MAX_HIGHLIGHT_SLOTS }, (_, i) => i));

  for (const r of rects) {
    let bestSlot = -1;
    let bestDist = Infinity;
    for (const i of remainingSlots) {
      const last = lastRectsRef.current[i];
      // Prefer slots that already hold a rect (continuity); empty slots are
      // ranked by fallback distance so they're only used when needed.
      const dist = last
        ? Math.hypot((last.x + last.width / 2) - (r.x + r.width / 2),
                     (last.y + last.height / 2) - (r.y + r.height / 2))
        : Infinity;
      if (dist < bestDist) { bestDist = dist; bestSlot = i; }
    }
    if (bestSlot === -1) {
      // No slot had a prior rect close enough — pick the first free slot.
      bestSlot = remainingSlots.values().next().value as number;
    }
    remainingSlots.delete(bestSlot);
    lastRectsRef.current[bestSlot] = r;
    slots[bestSlot] = { rect: r, visible: active };
  }


  return (
    <div className="absolute inset-0 pointer-events-none z-[5]" aria-hidden>
      {slots.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-sm bg-emerald-400/30"
          style={{
            left: `${s.rect.x}%`,
            top: `${s.rect.y}%`,
            width: `${s.rect.width}%`,
            height: `${s.rect.height}%`,
            opacity: s.visible ? 1 : 0,
            transition:
              'left 380ms cubic-bezier(0.22, 1, 0.36, 1), ' +
              'top 380ms cubic-bezier(0.22, 1, 0.36, 1), ' +
              'width 380ms cubic-bezier(0.22, 1, 0.36, 1), ' +
              'height 380ms cubic-bezier(0.22, 1, 0.36, 1), ' +
              'opacity 220ms ease-out',
            willChange: 'left, top, width, height, opacity',
          }}
        />
      ))}
    </div>
  );
};
