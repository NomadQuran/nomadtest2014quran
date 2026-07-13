import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ChevronLeft, Bookmark, Globe, MoreVertical, Play, Pause, ChevronDown, Palette, SlidersHorizontal, X, Square, SkipBack, SkipForward, Repeat, Gauge, Settings2, Bug } from 'lucide-react';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import MushafAyahPopup, { type MushafAyahPopupTarget } from './MushafAyahPopup';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import ReciterSelector from '@/components/settings/ReciterSelector';
import { getAyahLineRectsForPage, prefetchTajweedGlyphs } from '@/lib/tajweedGlyphs';


interface MushafPageViewProps {
  initialPage: number;
  onExit: () => void;
}

const TOTAL_PAGES = 604;

type MushafVariant = 'classic' | 'madani' | 'tajweed';

const VARIANT_ORDER: MushafVariant[] = ['classic', 'madani', 'tajweed'];

const pageUrl = (n: number, variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed':
      // HiIAmMoot's tajweed mushaf: 604 pre-rendered pages (1340×1890 PNG)
      // with matching per-word bounding-box metadata in glyphs.sql.
      return `https://raw.githubusercontent.com/HiIAmMoot/quran-android-tajweed-page-provider/main/images/${String(n).padStart(3, '0')}.png`;
    case 'madani':
      return `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/hafs-wasat/${n}.jpg`;
    case 'classic':
    default:
      return `https://cdn.jsdelivr.net/gh/Five-Prayers/quran-pages@main/quran_pages/${n}.png`;
  }
};


// Fraction of source image (left, top, right, bottom) to trim off before display.
// Tajweed source has marginal tafseer notes on the *outer* edge — which flips per
// page (odd pages = right-side of book, notes on right; even pages = left-side, notes on left).
// Values are persisted via localStorage so a debug slider in the mushaf view can
// fine-tune the crop live.
const TAJWEED_CROP_DEFAULTS = { odd: 0.20, even: 0.20, vert: 0.055 };

const readTajweedCrop = () => {
  const parse = (k: string, d: number) => {
    const v = parseFloat(localStorage.getItem(k) || '');
    return Number.isFinite(v) ? v : d;
  };
  return {
    odd: parse('mushaf-tajweed-crop-odd', TAJWEED_CROP_DEFAULTS.odd),
    even: parse('mushaf-tajweed-crop-even', TAJWEED_CROP_DEFAULTS.even),
    vert: parse('mushaf-tajweed-crop-vert', TAJWEED_CROP_DEFAULTS.vert),
  };
};

// Classic (Five-Prayers 1280×2071) source is taller than the tajweed writing
// area (1340×1890). To reuse the tajweed glyph coords we crop the classic
// image so its remaining aspect matches tajweed's (~0.709), then apply the
// same per-word percentages on top.
const CLASSIC_CROP_DEFAULTS = { l: 0.01, r: 0.01, t: 0.075, b: 0.075 };

const readClassicCrop = () => {
  const parse = (k: string, d: number) => {
    const v = parseFloat(localStorage.getItem(k) || '');
    return Number.isFinite(v) ? v : d;
  };
  return {
    l: parse('mushaf-classic-crop-l', CLASSIC_CROP_DEFAULTS.l),
    r: parse('mushaf-classic-crop-r', CLASSIC_CROP_DEFAULTS.r),
    t: parse('mushaf-classic-crop-t', CLASSIC_CROP_DEFAULTS.t),
    b: parse('mushaf-classic-crop-b', CLASSIC_CROP_DEFAULTS.b),
  };
};

const cropFor = (
  variant: MushafVariant,
  page: number,
  _tajweed: { odd: number; even: number; vert: number },
  classic: { l: number; r: number; t: number; b: number },
): { l: number; t: number; r: number; b: number } => {
  void page;
  if (variant === 'classic') {
    return { l: classic.l, r: classic.r, t: classic.t, b: classic.b };
  }
  return { l: 0, t: 0, r: 0, b: 0 };
};

const sourceAspectFor = (variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed': return 1340 / 1890;
    case 'madani': return 807 / 1205;
    case 'classic':
    default: return 1280 / 2071;
  }
};


const aspectRatioFor = (
  variant: MushafVariant,
  page: number,
  tajweed: { odd: number; even: number; vert: number },
  classic: { l: number; r: number; t: number; b: number },
) => {
  const src = sourceAspectFor(variant);
  const c = cropFor(variant, page, tajweed, classic);
  const w = 1 - c.l - c.r;
  const h = 1 - c.t - c.b;
  return `${src * w} / ${h}`;
};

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
    if (SURAH_FIRST_PAGE[s] <= page) result = s;
    else break;
  }
  return result;
}

function juzForPage(page: number): number {
  let result = 1;
  for (let j = 1; j <= 30; j++) {
    if (JUZ_FIRST_PAGE[j] <= page) result = j;
    else break;
  }
  return result;
}

const LONG_PRESS_MS = 350;

const MushafPageView: React.FC<MushafPageViewProps> = ({ initialPage, onExit }) => {
  const [page, setPage] = useState(initialPage);
  const [showChrome, setShowChrome] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [annotations, setAnnotations] = useState<DBAnnotation[]>([]);
  const [popupTarget, setPopupTarget] = useState<MushafAyahPopupTarget | null>(null);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [showReciterSheet, setShowReciterSheet] = useState(false);
  const [showRangeSheet, setShowRangeSheet] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('mushaf-playback-rate') || '');
    return Number.isFinite(v) && v > 0 ? v : 1;
  });

  const {
    isPlaying, isLoading, currentTrack, playAyah, pauseAudio, resumePlayback, stopAudio,
    rangePlayback, startRangePlayback, stopRangePlayback, skipNextAyah, skipPrevAyah,
  } = useAudio();
  const { selectedReciter } = useQuran();

  // Apply playback rate to the shared <audio> element (single global instance).
  useEffect(() => {
    const el = document.querySelector('audio');
    if (el) el.playbackRate = playbackRate;
    localStorage.setItem('mushaf-playback-rate', String(playbackRate));
  }, [playbackRate, currentTrack]);

  const cyclePlaybackRate = () => {
    const rates = [0.75, 1, 1.25, 1.5, 1.75, 2];
    const i = rates.indexOf(playbackRate);
    setPlaybackRateState(rates[(i + 1) % rates.length] ?? 1);
  };

  const [variant, setVariant] = useState<MushafVariant>(() => {
    const saved = localStorage.getItem('mushaf-variant');
    if (saved === 'classic' || saved === 'madani' || saved === 'tajweed') return saved;
    return 'classic';
  });

  useEffect(() => { localStorage.setItem('mushaf-variant', variant); }, [variant]);

  const [tajweedCrop, setTajweedCrop] = useState(() => readTajweedCrop());
  const [classicCrop, setClassicCrop] = useState(() => readClassicCrop());
  const [showCalibrator, setShowCalibrator] = useState(false);
  const [debugOverlay, setDebugOverlay] = useState<boolean>(() => localStorage.getItem('mushaf-debug-overlay') === '1');
  useEffect(() => { localStorage.setItem('mushaf-debug-overlay', debugOverlay ? '1' : '0'); }, [debugOverlay]);
  const updateTajweedCrop = (patch: Partial<typeof tajweedCrop>) => {
    setTajweedCrop((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('mushaf-tajweed-crop-odd', String(next.odd));
      localStorage.setItem('mushaf-tajweed-crop-even', String(next.even));
      localStorage.setItem('mushaf-tajweed-crop-vert', String(next.vert));
      return next;
    });
  };
  const updateClassicCrop = (patch: Partial<typeof classicCrop>) => {
    setClassicCrop((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('mushaf-classic-crop-l', String(next.l));
      localStorage.setItem('mushaf-classic-crop-r', String(next.r));
      localStorage.setItem('mushaf-classic-crop-t', String(next.t));
      localStorage.setItem('mushaf-classic-crop-b', String(next.b));
      return next;
    });
  };

  useEffect(() => {
    [page - 1, page + 1].forEach((p) => {
      if (p >= 1 && p <= TOTAL_PAGES) {
        const img = new Image();
        img.src = pageUrl(p, variant);
      }
    });
  }, [page, variant]);

  useEffect(() => { setLoaded(false); }, [page, variant]);

  // Auto-hide chrome when audio starts playing; restore when it pauses/stops.
  useEffect(() => {
    if (isPlaying) setShowChrome(false);
    else setShowChrome(true);
  }, [isPlaying]);

  useEffect(() => { prefetchTajweedGlyphs(); }, []);

  useEffect(() => {
    let cancelled = false;
    setAnnotations([]);

    if (variant === 'tajweed' || variant === 'classic') {
      // Reuse the HiIAmMoot glyph metadata for both the tajweed pages and the
      // black & white classic pages (they share the same 15-line Madani layout;
      // classic is cropped to align with tajweed coordinates).
      getAyahLineRectsForPage(page)
        .then((rects) => {
          if (!cancelled) setAnnotations(rects as DBAnnotation[]);
        })
        .catch(() => { /* ignore — annotations stay empty */ });
      return () => { cancelled = true; };
    }

    supabase
      .from('mushaf_annotations')
      .select('id, surah, ayah, x, y, width, height')
      .eq('variant', variant)
      .eq('page', page)
      .then(({ data }) => {
        if (!cancelled && data) setAnnotations(data as DBAnnotation[]);
      });
    return () => { cancelled = true; };
  }, [page, variant]);


  // Track swipe direction so the page container can animate accordingly.
  // 'next' = advancing (page + 1), 'prev' = going back (page - 1).
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null);
  const goPrev = useCallback(() => {
    setPage((p) => {
      if (p <= 1) return p;
      triggerHaptic('light');
      setSlideDir('prev');
      return p - 1;
    });
  }, []);
  const goNext = useCallback(() => {
    setPage((p) => {
      if (p >= TOTAL_PAGES) return p;
      triggerHaptic('light');
      setSlideDir('next');
      return p + 1;
    });
  }, []);

  const swipe = useSwipeGesture({ onSwipeLeft: goPrev, onSwipeRight: goNext, threshold: 50 });

  const surahNum = useMemo(() => surahForPage(page), [page]);
  const juzNum = useMemo(() => juzForPage(page), [page]);
  const surah = surahMap.get(surahNum);
  const surahEn = surah?.englishName ?? `Surah ${surahNum}`;

  const cycleVariant = () => setVariant((v) => {
    const i = VARIANT_ORDER.indexOf(v);
    return VARIANT_ORDER[(i + 1) % VARIANT_ORDER.length];
  });

  // Long-press handling per annotation
  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const startPress = (a: DBAnnotation) => {
    longPressFired.current = false;
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      triggerHaptic('medium');
      setPressedId(a.id);
      setPopupTarget({
        surah: a.surah, ayah: a.ayah,
        x: a.x, y: a.y, width: a.width, height: a.height,
      });
    }, LONG_PRESS_MS);
  };

  const cancelPress = () => {
    clearLongPress();
  };


  // Double-tap detection per ayah — second tap within 300ms plays that ayah only.
  const lastTapRef = useRef<{ id: string; t: number } | null>(null);
  const DOUBLE_TAP_MS = 300;

  const handleAyahClick = (e: React.MouseEvent, a: DBAnnotation) => {
    // A short tap on an ayah acts like a page tap — toggle chrome.
    // Long press already handled by timer.
    if (longPressFired.current) {
      e.stopPropagation();
      longPressFired.current = false;
      return;
    }
    const now = Date.now();
    const last = lastTapRef.current;
    if (last && last.id === a.id && now - last.t < DOUBLE_TAP_MS) {
      // Double tap → play this single ayah.
      e.stopPropagation();
      lastTapRef.current = null;
      triggerHaptic('medium');
      stopRangePlayback();
      playAyah(a.surah, a.ayah);
      return;
    }
    lastTapRef.current = { id: a.id, t: now };
    // let click bubble to root -> toggles chrome
  };

  // Player controls
  const isSurahPlaying = isPlaying && currentTrack?.surahNumber === surahNum;
  const hasActiveAudio = !!currentTrack;
  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) {
      pauseAudio();
    } else if (currentTrack) {
      resumePlayback();
    } else {
      // Play the entire current surah from ayah 1 to the last ayah.
      startRangePlayback(surahNum, 1, surahNum, surahAyahCount, false, 1);
    }
  };

  // Range setup (local state, applied on Play Range)
  const surahAyahCount = surah?.numberOfAyahs ?? 1;
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(surahAyahCount);
  const [rangeLoop, setRangeLoop] = useState(false);
  const [rangeRepeat, setRangeRepeat] = useState(1);
  useEffect(() => {
    setRangeStart(1);
    setRangeEnd(surahAyahCount);
  }, [surahNum, surahAyahCount]);

  const toggleRepeat = () => {
    if (rangePlayback) {
      // No direct setter — restart range with flipped loop.
      startRangePlayback(
        rangePlayback.surahNumber, rangePlayback.start,
        rangePlayback.surahNumber, rangePlayback.end,
        !rangePlayback.loop, rangePlayback.repeatCount,
      );
    } else {
      setRangeLoop((v) => !v);
    }
  };
  const loopActive = rangePlayback?.loop ?? rangeLoop;

  const handleStartRange = () => {
    const s = Math.max(1, Math.min(rangeStart, surahAyahCount));
    const e = Math.max(s, Math.min(rangeEnd, surahAyahCount));
    startRangePlayback(surahNum, s, surahNum, e, rangeLoop, rangeRepeat);
    setShowRangeSheet(false);
  };

  return (
    <div
      className="fixed inset-0 z-[200] bg-[#fbf5e6] overflow-hidden"
      onClick={() => setShowChrome((v) => !v)}
      {...swipe}
    >
      {/* Page area */}
      <div className="absolute inset-0 flex items-center justify-center">
        {!loaded && <Loader2 className="w-7 h-7 animate-spin text-foreground/50 absolute z-10" />}

        <div
          className="relative w-full bg-[#fbf5e6] overflow-hidden"
          style={{ aspectRatio: aspectRatioFor(variant, page, tajweedCrop, classicCrop) }}
        >
          {(() => {
            const c = cropFor(variant, page, tajweedCrop, classicCrop);
            const visW = 1 - c.l - c.r;
            const visH = 1 - c.t - c.b;
            const innerStyle: React.CSSProperties = {
              position: 'absolute',
              left: `${(-c.l / visW) * 100}%`,
              top: `${(-c.t / visH) * 100}%`,
              width: `${(1 / visW) * 100}%`,
              height: `${(1 / visH) * 100}%`,
            };
            return (
              <div
                key={`page-${page}`}
                style={innerStyle}
                className={cn(
                  // Flip the transition animation order vs. the navigation
                  // direction so the page visually enters from the opposite side.
                  slideDir === 'next' && 'mushaf-slide-prev',
                  slideDir === 'prev' && 'mushaf-slide-next',
                )}
              >
                <img
                  key={`${variant}-${page}`}
                  src={pageUrl(page, variant)}
                  alt={`Mushaf page ${page}`}
                  onLoad={() => setLoaded(true)}
                  className={cn(
                    'absolute inset-0 w-full h-full object-fill select-none transition-opacity duration-200',
                    loaded ? 'opacity-100' : 'opacity-0'
                  )}
                  draggable={false}
                />

                {loaded && annotations.map((a) => {
                  const pressedAnn = pressedId ? annotations.find((x) => x.id === pressedId) : null;
                  const highlighted = !!pressedAnn && pressedAnn.surah === a.surah && pressedAnn.ayah === a.ayah;
                  const isPlayingAyah =
                    isPlaying &&
                    currentTrack?.surahNumber === a.surah &&
                    currentTrack?.ayahNumber === a.ayah;
                  // Deterministic hue per ayah so boxes are easy to tell apart in debug mode.
                  const hue = ((a.surah * 47) + (a.ayah * 113)) % 360;
                  return (
                    <button
                      key={a.id}
                      onClick={(e) => handleAyahClick(e, a)}
                      onPointerDown={(e) => { e.stopPropagation(); startPress(a); }}
                      onPointerUp={(e) => { if (longPressFired.current) e.stopPropagation(); cancelPress(); }}
                      onPointerLeave={cancelPress}
                      onPointerCancel={cancelPress}
                      onContextMenu={(e) => e.preventDefault()}
                      aria-label={`Ayah ${a.surah}:${a.ayah}`}
                      className={cn(
                        'absolute mushaf-ayah-highlight rounded-sm',
                        !debugOverlay && (highlighted
                          ? 'bg-amber-400/30 ring-2 ring-amber-500/60'
                          : isPlayingAyah
                            ? 'bg-emerald-400/30 ring-2 ring-emerald-500/50 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                            : 'active:bg-amber-400/20')
                      )}
                      style={{
                        left: `${a.x}%`,
                        top: `${a.y}%`,
                        width: `${a.width}%`,
                        height: `${a.height}%`,
                        touchAction: 'manipulation',
                        WebkitTouchCallout: 'none',
                        ...(debugOverlay ? {
                          backgroundColor: `hsla(${hue}, 90%, 55%, 0.18)`,
                          boxShadow: `inset 0 0 0 1px hsla(${hue}, 90%, 45%, 0.9)`,
                        } : null),
                      }}
                    >
                      {debugOverlay && (
                        <span
                          className="absolute top-0 left-0 px-1 py-[1px] text-[9px] font-bold leading-none rounded-br-sm pointer-events-none"
                          style={{
                            backgroundColor: `hsla(${hue}, 90%, 30%, 0.95)`,
                            color: 'white',
                          }}
                        >
                          {a.surah}:{a.ayah}
                        </span>
                      )}
                    </button>
                  );
                })}

                {debugOverlay && loaded && (
                  <div
                    className="absolute top-1 left-1 px-2 py-1 rounded bg-black/70 text-white text-[10px] font-mono leading-tight pointer-events-none z-10"
                  >
                    <div>DBG · page {page} · {variant}</div>
                    <div>{annotations.length} ayah box{annotations.length === 1 ? '' : 'es'}</div>
                  </div>
                )}

                <MushafAyahPopup
                  target={popupTarget}
                  onClose={() => { setPopupTarget(null); setPressedId(null); }}
                />
              </div>
            );
          })()}
        </div>
      </div>

      {/* Top chrome overlay — frosted app theme */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'absolute top-0 left-0 right-0 z-20 transition-all duration-200',
          showChrome ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
        )}
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="flex items-center justify-between px-3 py-3 bg-card/60 backdrop-blur-xl border-b border-border/40">
          <button
            onClick={onExit}
            className="p-2 -ml-1 text-foreground/80 hover:text-foreground"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <div className="flex-1 min-w-0 text-center px-2">
            <div className="text-foreground font-semibold text-[17px] leading-tight truncate">
              Surah {surahEn}
            </div>
            <div className="text-muted-foreground text-[12px] leading-tight mt-0.5">
              Page {page} · Juz {juzNum}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Bookmark page"
              onClick={(e) => e.stopPropagation()}
            >
              <Bookmark className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); cycleVariant(); }}
              className={cn('p-2', variant === 'tajweed' ? 'text-primary' : 'text-foreground/80 hover:text-foreground')}
              aria-label="Change mushaf style"
            >
              <Palette className="w-5 h-5" />
            </button>
            {variant === 'classic' && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowCalibrator((v) => !v); }}
                className={cn('p-2', showCalibrator ? 'text-primary' : 'text-foreground/80 hover:text-foreground')}
                aria-label="Classic crop calibration"
                aria-pressed={showCalibrator}
                title="Align classic page crop"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            )}
            {(variant === 'tajweed' || variant === 'classic') && (
              <button
                onClick={(e) => { e.stopPropagation(); setDebugOverlay((v) => !v); }}
                className={cn('p-2', debugOverlay ? 'text-primary' : 'text-foreground/80 hover:text-foreground')}
                aria-label="Toggle ayah overlay debug"
                aria-pressed={debugOverlay}
                title={debugOverlay ? 'Hide ayah box overlay' : 'Show ayah box overlay'}
              >
                <Bug className="w-5 h-5" />
              </button>
            )}

            <button
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Translation"
              onClick={(e) => e.stopPropagation()}
            >
              <Globe className="w-5 h-5" />
            </button>
            <button
              className="p-2 -mr-1 text-foreground/80 hover:text-foreground"
              aria-label="More"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom chrome overlay — frosted app theme. Stays visible while audio is active. */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'absolute bottom-0 left-0 right-0 z-20 transition-all duration-200',
          (showChrome || hasActiveAudio) ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {hasActiveAudio ? (
          <div className="flex items-center justify-between gap-1 px-3 py-3 bg-card/60 backdrop-blur-xl border-t border-border/40">
            <button
              onClick={(e) => { e.stopPropagation(); stopAudio(); stopRangePlayback(); }}
              className="p-2 text-foreground/80 hover:text-destructive"
              aria-label="Stop"
            >
              <Square className="w-5 h-5 fill-current" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); skipPrevAyah(); }}
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Previous ayah"
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              disabled={isLoading}
              className="p-3 rounded-full bg-primary/15 text-primary hover:bg-primary/25 disabled:opacity-60"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current" />
              )}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); skipNextAyah(); }}
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Next ayah"
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); toggleRepeat(); }}
              className={cn('p-2', loopActive ? 'text-primary' : 'text-foreground/80 hover:text-foreground')}
              aria-label="Repeat"
            >
              <Repeat className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); cyclePlaybackRate(); }}
              className="relative p-2 text-foreground/80 hover:text-foreground"
              aria-label={`Playback speed ${playbackRate}x`}
            >
              <Gauge className="w-5 h-5" />
              <span className="absolute -bottom-0.5 right-0 text-[9px] font-semibold text-primary leading-none">
                {playbackRate}x
              </span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setShowRangeSheet(true); }}
              className="p-2 text-foreground/80 hover:text-foreground"
              aria-label="Range player settings"
            >
              <Settings2 className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 bg-card/60 backdrop-blur-xl border-t border-border/40">
            <button
              onClick={(e) => { e.stopPropagation(); setShowRangeSheet(true); }}
              className="p-2 -ml-1 text-foreground/80 hover:text-foreground"
              aria-label="Range player"
            >
              <ChevronDown className="w-6 h-6" />
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); setShowReciterSheet(true); }}
              className="flex-1 text-center text-foreground font-medium text-[15px] truncate px-3 hover:text-primary transition-colors"
            >
              {selectedReciter?.name ?? 'Reciter'}
            </button>

            <button
              onClick={togglePlay}
              className="p-2 -mr-1 text-foreground/80 hover:text-foreground"
              aria-label="Play"
            >
              <Play className="w-6 h-6 fill-current" />
            </button>
          </div>
        )}
      </div>

      {variant === 'tajweed' && showCalibrator && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-3 right-3 bottom-24 z-30 rounded-xl bg-card/70 backdrop-blur-xl border border-border/40 text-foreground p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-semibold">Tajweed crop calibration</div>
            <button
              onClick={() => setShowCalibrator(false)}
              className="p-1 -mr-1 text-foreground/70 hover:text-foreground"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[11px] text-muted-foreground mb-3">
            Current page {page} · {page % 2 === 1 ? 'odd (notes on right)' : 'even (notes on left)'}
          </div>

          {(['odd', 'even', 'vert'] as const).map((k) => {
            const label = k === 'odd'
              ? 'Odd page — right crop'
              : k === 'even'
                ? 'Even page — left crop'
                : 'Top/bottom crop';
            return (
              <div key={k} className="mb-3 last:mb-0">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-foreground/80">{label}</span>
                  <span className="tabular-nums text-primary">
                    {(tajweedCrop[k] * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.005}
                  value={tajweedCrop[k]}
                  onChange={(e) => updateTajweedCrop({ [k]: parseFloat(e.target.value) } as never)}
                  className="w-full accent-primary"
                />
              </div>
            );
          })}

          <button
            onClick={() => updateTajweedCrop({
              odd: TAJWEED_CROP_DEFAULTS.odd,
              even: TAJWEED_CROP_DEFAULTS.even,
              vert: TAJWEED_CROP_DEFAULTS.vert,
            })}
            className="mt-2 w-full text-xs py-2 rounded-md bg-muted hover:bg-muted/80 text-foreground/90"
          >
            Reset to defaults
          </button>
        </div>
      )}

      {variant === 'classic' && showCalibrator && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-3 right-3 bottom-24 z-30 rounded-xl bg-card/70 backdrop-blur-xl border border-border/40 text-foreground p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-semibold">Classic crop calibration</div>
            <button
              onClick={() => setShowCalibrator(false)}
              className="p-1 -mr-1 text-foreground/70 hover:text-foreground"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[11px] text-muted-foreground mb-3">
            Align the black &amp; white page so ayah boxes sit correctly. Enable the debug overlay to see the boxes.
          </div>

          {(['t', 'b', 'l', 'r'] as const).map((k) => {
            const label = k === 't' ? 'Top crop' : k === 'b' ? 'Bottom crop' : k === 'l' ? 'Left crop' : 'Right crop';
            return (
              <div key={k} className="mb-3 last:mb-0">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-foreground/80">{label}</span>
                  <span className="tabular-nums text-primary">
                    {(classicCrop[k] * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.2}
                  step={0.002}
                  value={classicCrop[k]}
                  onChange={(e) => updateClassicCrop({ [k]: parseFloat(e.target.value) } as never)}
                  className="w-full accent-primary"
                />
              </div>
            );
          })}

          <button
            onClick={() => updateClassicCrop({ ...CLASSIC_CROP_DEFAULTS })}
            className="mt-2 w-full text-xs py-2 rounded-md bg-muted hover:bg-muted/80 text-foreground/90"
          >
            Reset to defaults
          </button>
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

      <Sheet open={showRangeSheet} onOpenChange={setShowRangeSheet}>
        <SheetContent
          side="bottom"
          onClick={(e) => e.stopPropagation()}
          className="rounded-t-2xl bg-card/95 backdrop-blur-xl border-t border-border/40 z-[220]"
        >
          <SheetHeader>
            <SheetTitle>Range Player · {surahEn}</SheetTitle>
          </SheetHeader>
          <div className="mt-4 pb-6 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <div className="text-xs text-muted-foreground">Start ayah</div>
                <input
                  type="number" min={1} max={surahAyahCount}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(Math.max(1, Math.min(surahAyahCount, parseInt(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-lg bg-muted text-foreground border border-border/40 focus:border-primary outline-none"
                />
              </label>
              <label className="space-y-1">
                <div className="text-xs text-muted-foreground">End ayah</div>
                <input
                  type="number" min={rangeStart} max={surahAyahCount}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(Math.max(rangeStart, Math.min(surahAyahCount, parseInt(e.target.value) || rangeStart)))}
                  className="w-full px-3 py-2 rounded-lg bg-muted text-foreground border border-border/40 focus:border-primary outline-none"
                />
              </label>
            </div>

            <label className="flex items-center justify-between">
              <span className="text-sm text-foreground/90">Loop range</span>
              <input
                type="checkbox"
                checked={rangeLoop}
                onChange={(e) => setRangeLoop(e.target.checked)}
                className="w-5 h-5 accent-primary"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Repeat each ayah</span>
                <span className="text-primary font-semibold">{rangeRepeat}x</span>
              </div>
              <input
                type="range" min={1} max={10} step={1}
                value={rangeRepeat}
                onChange={(e) => setRangeRepeat(parseInt(e.target.value))}
                className="w-full accent-primary"
              />
            </label>

            <div className="flex gap-2 pt-2">
              {rangePlayback && (
                <button
                  onClick={() => { stopRangePlayback(); setShowRangeSheet(false); }}
                  className="flex-1 py-3 rounded-xl bg-muted text-foreground/90 font-medium hover:bg-muted/80"
                >
                  Stop range
                </button>
              )}
              <button
                onClick={handleStartRange}
                className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90"
              >
                Play range
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default MushafPageView;
