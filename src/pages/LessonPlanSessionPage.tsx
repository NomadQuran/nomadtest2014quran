/**
 * Lesson plan study session.
 *
 * One ayah on screen at a time (Halaqa-style), covering a single day of a
 * memorisation plan. Playing the day's range moves the card along with the
 * audio, ayah by ayah.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { setRecentLessonSurah } from "@/lib/recentLessonSurah";
import { ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Mic, Pause, Play, Timer, Trophy } from "lucide-react";
import MushafPageView from "@/components/surah/MushafPageView";
import { getSurahFirstPage } from "@/lib/mushafPageData";
import { AyahRecorder } from "@/components/learn/AyahRecorder";
import { Button } from "@/components/ui/button";
import AyahCard from "@/components/surah/AyahCard";
import { Progress } from "@/components/ui/progress";
import { surahMap } from "@/data/surahs";
import { useAudio } from "@/context/AudioContext";
import { useQuran } from "@/context/QuranContext";
import { useQuranData } from "@/hooks/useQuranData";
import {
  buildTajweedForSurah,
  ensureColrv2TajweedForSurah,
  prefetchTajweedData,
} from "@/lib/tajweedOverlay";
import { useHideBottomNav } from "@/hooks/useHideBottomNav";
import { buildPlanDays, useLessonPlans } from "@/hooks/useLessonPlan";
import { asLessonPlan, useLeagueLessonPlans } from "@/hooks/useLeagueLessonPlans";
import { cn } from "@/lib/utils";
import { PlaybackOptionsSheet, RECITE_DELAY_STEPS } from "@/components/learn/PlaybackOptionsSheet";
import { reciteAlong } from "@/lib/surahStreamPlayer";
import { requestWakeLock, releaseWakeLock } from "@/lib/wakeLock";
import { toast } from "sonner";

interface AyahRow {
  number: number;
  plainArabic: string;
  tajweedHtml: string;
  hasTajweed: boolean;
  translation: string;
  transliteration: string;
}

const LessonPlanSessionPage: React.FC = () => {
  const { surahNumber: surahParam, day: dayParam } = useParams();
  const surahNumber = Number(surahParam);
  const dayNumber = Number(dayParam);
  const navigate = useNavigate();

  useHideBottomNav(true);
  useEffect(() => {
    setRecentLessonSurah(surahNumber);
  }, [surahNumber]);

  // ?league=<plan id> studies a league's shared plan instead of a personal one.
  const [searchParams] = useSearchParams();
  const leaguePlanId = searchParams.get("league");
  const { plans, toggleDay } = useLessonPlans();
  const {
    byId: leaguePlansById,
    toggleDay: toggleLeagueDay,
    loading: leaguePlansLoading,
  } = useLeagueLessonPlans();
  const {
    selectedEdition,
    useTajweed,
    showTranslation,
    showTransliteration,
    arabicFontSize,
    tajweedFontSize,
    tajweedColorMode,
    updateProgress,
  } = useQuran();
  const { fetchSurah } = useQuranData();
  const {
    rangePlayback,
    startRangePlayback,
    stopRangePlayback,
    jumpToAyah,
    currentTrack,
    isPlaying,
    isLoading,
    pauseAudio,
    resumePlayback,
    playAyah,
    stopAudio,
  } = useAudio();

  const [ayahCardOpacity] = useState(() =>
    parseFloat(localStorage.getItem("ayah-card-opacity") || "0.85"),
  );
  const [pinnedAyahs, setPinnedAyahs] = useState<Set<number>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(`pinned-ayahs-${surahNumber}`) || "[]"));
    } catch {
      return new Set();
    }
  });
  const togglePin = useCallback(
    (n: number) => {
      setPinnedAyahs((prev) => {
        const next = new Set(prev);
        if (next.has(n)) next.delete(n);
        else next.add(n);
        localStorage.setItem(`pinned-ayahs-${surahNumber}`, JSON.stringify([...next]));
        return next;
      });
    },
    [surahNumber],
  );

  const surah = surahMap.get(surahNumber);
  const leaguePlan = leaguePlanId ? leaguePlansById.get(leaguePlanId) : undefined;
  const plan = leaguePlan ? asLessonPlan(leaguePlan) : plans[String(surahNumber)];
  const days = useMemo(() => (plan ? buildPlanDays(plan) : []), [plan]);
  const planDay = days.find((d) => d.day === dayNumber);
  const markDone = () => {
    if (leaguePlan) void toggleLeagueDay(leaguePlan.id, dayNumber);
    else toggleDay(surahNumber, dayNumber);
  };

  const from = planDay?.from ?? 1;
  const to = planDay?.to ?? surah?.numberOfAyahs ?? 1;

  const [ayahs, setAyahs] = useState<AyahRow[]>([]);
  const [textLoading, setTextLoading] = useState(true);
  const [current, setCurrent] = useState(from);
  const [recording, setRecording] = useState(false);
  const [mushafOpen, setMushafOpen] = useState(false);
  // single = only the visible ayah · range = from the visible ayah to the end
  // of the day · loop = repeat the visible ayah indefinitely until stopped
  const playModeKey = `lesson-plan-play-mode-${surahNumber}`;
  const [playMode, setPlayModeState] = useState<'single' | 'range' | 'loop'>(() => {
    const saved = localStorage.getItem(playModeKey);
    return saved === 'range' || saved === 'loop' ? saved : 'single';
  });
  const setPlayMode = useCallback(
    (updater: 'single' | 'range' | 'loop' | ((m: 'single' | 'range' | 'loop') => 'single' | 'range' | 'loop')) => {
      setPlayModeState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        localStorage.setItem(playModeKey, next);
        return next;
      });
    },
    [playModeKey],
  );
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [delayIdx, setDelayIdx] = useState<number>(() => {
    const n = Number(localStorage.getItem('lesson-plan-recite-delay'));
    return Number.isFinite(n) && n >= 0 && n < RECITE_DELAY_STEPS.length ? n : 0;
  });
  useEffect(() => {
    localStorage.setItem('lesson-plan-recite-delay', String(delayIdx));
    reciteAlong.enabled = delayIdx > 0;
    reciteAlong.multiplier = 1;
    reciteAlong.extraSec = RECITE_DELAY_STEPS[delayIdx];
    if (delayIdx > 0) requestWakeLock(); else releaseWakeLock();
  }, [delayIdx]);
  useEffect(() => () => { reciteAlong.enabled = false; reciteAlong.onDelay = undefined; releaseWakeLock(); }, []);



  useEffect(() => setCurrent(from), [from]);

  useEffect(() => {
    if (useTajweed && surahNumber) prefetchTajweedData(surahNumber);
  }, [surahNumber, useTajweed]);

  // ── Load the surah text once, respecting the user's display prefs ──────
  useEffect(() => {
    if (!surahNumber) return;
    let cancelled = false;
    setTextLoading(true);
    setAyahs([]);
    const lang = selectedEdition?.languageCode || "en";
    fetchSurah(surahNumber, false, lang, selectedEdition, { skipTransliteration: false })
      .then(async (data) => {
        if (cancelled || !data) return;
        const tr = new Map(data.translation.map((a) => [a.numberInSurah, a.text] as const));
        const tl = new Map(data.transliteration.map((a) => [a.numberInSurah, a.text] as const));
        const rows: AyahRow[] = data.arabic.map((a) => ({
          number: a.numberInSurah,
          plainArabic: a.text,
          tajweedHtml: a.text,
          hasTajweed: false,
          translation: tr.get(a.numberInSurah) || "",
          transliteration: tl.get(a.numberInSurah) || "",
        }));
        setAyahs(rows);
        if (useTajweed) {
          const needsDarkTajweedFont = tajweedColorMode === "dark";
          const map = await buildTajweedForSurah(
            surahNumber,
            data.arabic.map((a) => ({ verse: a.numberInSurah, text: a.text })),
            { loadFonts: needsDarkTajweedFont ? "none" : "await" },
          );
          if (needsDarkTajweedFont) {
            await ensureColrv2TajweedForSurah(surahNumber, { loadFonts: "await" });
          }
          if (cancelled || map.size === 0) return;
          setAyahs((prev) =>
            prev.map((r) => {
              const html = map.get(r.number);
              return html ? { ...r, tajweedHtml: html, hasTajweed: true } : r;
            }),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTextLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [surahNumber, selectedEdition, fetchSurah, useTajweed, tajweedColorMode]);

  // ── Follow the audio: the card tracks whatever ayah is being recited ──
  const rangeActive =
    rangePlayback?.surahNumber === surahNumber &&
    rangePlayback != null &&
    !rangePlayback.loop &&
    rangePlayback.start >= from &&
    rangePlayback.start <= to &&
    rangePlayback?.end === to;

  const loopActive =
    rangePlayback?.surahNumber === surahNumber &&
    rangePlayback != null &&
    rangePlayback.loop &&
    rangePlayback.start === rangePlayback.end &&
    rangePlayback.start >= from &&
    rangePlayback.start <= to;

  const lastTracked = useRef<number | null>(null);
  useEffect(() => {
    if ((!rangeActive && !loopActive) || !currentTrack) return;
    if (currentTrack.surahNumber !== surahNumber) return;
    const n = currentTrack.ayahNumber;
    if (n < from || n > to) return;
    if (lastTracked.current === n) return;
    lastTracked.current = n;
    setCurrent(n);
  }, [rangeActive, currentTrack, surahNumber, from, to]);

  const row = ayahs.find((a) => a.number === current);
  const position = current - from + 1;
  const total = to - from + 1;

  const singleActive =
    !rangeActive &&
    !loopActive &&
    currentTrack?.surahNumber === surahNumber &&
    currentTrack?.ayahNumber === current;

  const playActive = playMode === 'range' ? rangeActive : playMode === 'loop' ? loopActive : singleActive;

  const togglePlay = () => {
    if (playMode === 'range') {
      if (rangeActive) {
        if (isPlaying) {
          pauseAudio();
        } else {
          resumePlayback();
        }
        return;
      }
      // A paused loop from the other mode would fight the new range — stop it first.
      if (loopActive) stopRangePlayback();
      // Start from the ayah card currently on screen, then continue to the
      // end of the day — never jump back to the first ayah of the day.
      startRangePlayback(surahNumber, current, surahNumber, to, false);
      return;
    }
    if (playMode === 'loop') {
      if (loopActive) {
        if (isPlaying) {
          pauseAudio();
        } else {
          resumePlayback();
        }
        return;
      }
      // A paused range from the other mode would fight the loop — stop it first.
      if (rangeActive) stopRangePlayback();
      // Loop the visible ayah indefinitely until the user stops it.
      startRangePlayback(surahNumber, current, surahNumber, current, true);
      return;
    }
    // Single-ayah mode: the middle button recites only the visible ayah
    if (rangeActive || loopActive) stopRangePlayback();
    if (singleActive) {
      if (isPlaying) pauseAudio();
      else resumePlayback();
      return;
    }
    playAyah(surahNumber, current);
  };

  const step = (delta: number) => {
    const next = current + delta;
    if (next < from || next > to) return;
    const wasPlaying = isPlaying && (rangeActive || loopActive || singleActive);
    lastTracked.current = next;
    setCurrent(next);
    if (!wasPlaying) {
      if (rangeActive || loopActive) stopRangePlayback();
      return;
    }
    // Keep audio going on the newly selected ayah. Prefer an instant seek
    // inside the already-buffered surah audio; only restart if impossible.
    if (playMode === 'range') {
      if ((rangeActive && jumpToAyah(surahNumber, next, 'range'))) return;
      startRangePlayback(surahNumber, next, surahNumber, to, false);
    } else if (playMode === 'loop') {
      if ((loopActive && jumpToAyah(surahNumber, next, 'loop'))) return;
      startRangePlayback(surahNumber, next, surahNumber, next, true);
    } else {
      if (rangeActive || loopActive) stopRangePlayback();
      playAyah(surahNumber, next);
    }
  };

  // While a league plan is still being fetched we must not claim the day is missing.
  if (leaguePlanId && leaguePlansLoading && !planDay) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  if (!surah || !planDay) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-muted-foreground text-center">This lesson day isn't available.</p>
        <Button
          onClick={() =>
            navigate(leaguePlanId ? `/plan?league=${leaguePlanId}` : `/plan?surah=${surahNumber}`)
          }
        >
          Back to plan
        </Button>
      </div>
    );
  }

  const isTajweed = !!(useTajweed && row?.hasTajweed);

  const bottomControls = (
      <div className={cn("p-4 z-10", mushafOpen ? "pointer-events-none bg-transparent [&_button]:pointer-events-auto [&_button]:shadow-lg" : "sticky bottom-0")}>
        <PlaybackOptionsSheet
          open={optionsOpen}
          onClose={() => setOptionsOpen(false)}
          mode={playMode}
          onMode={(m) => { if (rangeActive || loopActive) stopRangePlayback(); setPlayMode(m); }}
          delayIdx={delayIdx}
          onDelay={(i) => { if (rangeActive || loopActive) stopRangePlayback(); setDelayIdx(i); }}
        />
        {recording && (
          <div className="max-w-xl mx-auto mt-4 pointer-events-auto">
            <AyahRecorder
              surahNumber={surahNumber}
              ayahNumber={current}
              onClose={() => setRecording(false)}
            />
          </div>
        )}
        <div className={cn("max-w-xl mx-auto flex items-center justify-between gap-3", recording && "hidden")}>
          <Button
            variant={playMode !== 'single' || delayIdx > 0 ? "default" : "outline"}
            size="icon"
            className="h-11 w-11 rounded-full shrink-0 relative"
            onClick={() => setOptionsOpen(true)}
            aria-label="Playback options"
            title="Playback options"
          >
            {delayIdx > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-background text-primary flex items-center justify-center border border-primary/50">
                <Timer className="w-3 h-3" />
              </span>
            )}

            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
              {playMode === 'range' ? (
                <>
                  <line x1="5" y1="7" x2="19" y2="7" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <line x1="5" y1="17" x2="19" y2="17" />
                </>
              ) : playMode === 'loop' ? (
                <>
                  {/* one line for the single ayah, an infinite loop above it */}
                  <line x1="5" y1="16" x2="19" y2="16" />
                  <path d="M8.5 9.5c-1.6 0-2.75-1.12-2.75-2.5S6.9 4.5 8.5 4.5c1.9 0 2.6 2.5 3.5 2.5s1.6-2.5 3.5-2.5c1.6 0 2.75 1.12 2.75 2.5s-1.15 2.5-2.75 2.5c-1.9 0-2.6-2.5-3.5-2.5s-1.6 2.5-3.5 2.5z" strokeWidth={2} />
                </>
              ) : (
                <line x1="5" y1="12" x2="19" y2="12" />
              )}
            </svg>
          </Button>

          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-full"
              disabled={current <= from}
              onClick={() => step(-1)}
              aria-label="Previous ayah"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>

            <Button
              size="icon"
              className={cn("h-14 w-14 rounded-full")}
              onClick={togglePlay}
              disabled={isLoading}
              aria-label={
                playActive && isPlaying
                  ? "Pause"
                  : playMode === 'range'
                    ? "Play from this ayah to the end of the day"
                    : playMode === 'loop'
                      ? "Loop this ayah"
                      : "Play this ayah"
              }
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : playActive && isPlaying ? (
                <Pause className="w-6 h-6" />
              ) : (
                <Play className="w-6 h-6 ml-0.5" />
              )}
            </Button>

            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-full"
              disabled={current >= to}
              onClick={() => step(1)}
              aria-label="Next ayah"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          <Button
            variant={recording ? "default" : "outline"}
            size="icon"
            className="h-11 w-11 rounded-full shrink-0"
            onClick={() => setRecording((v) => !v)}
            aria-label="Record your recitation"
          >
            <Mic className="w-5 h-5" />
          </Button>
        </div>
      </div>
  );

  // Mushaf reading mode: swap the ayah cards for the full mushaf view.
  if (mushafOpen) {
    return (
      <MushafPageView
        initialPage={getSurahFirstPage(surahNumber)}
        onExit={() => setMushafOpen(false)}
        lessonPlan={{
          title: `Day ${planDay.day} · ${surah.englishName}`,
          subtitle: `Ayah ${current} · ${from}–${to}`,
          bottomBar: bottomControls,
          hideRange: { surah: surahNumber, from, to },
          onAyahTap: (s, a) => {
            if (s !== surahNumber || a < from || a > to) return;
            if (rangeActive || loopActive) stopRangePlayback();
            setCurrent(a);
            playAyah(surahNumber, a);
          },
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-border/40 bg-card/80 backdrop-blur-md sticky top-0 z-20">
        <Button variant="ghost" size="icon" onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(leaguePlanId ? `/plan?league=${leaguePlanId}` : `/plan?surah=${surahNumber}`))} aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold truncate">
            Day {planDay.day} · {surah.englishName}
          </h1>
          <p className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
            {leaguePlan && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-1.5 py-0.5 text-[10px] font-medium">
                <Trophy className="w-2.5 h-2.5" />
                {leaguePlan.leagueName}
              </span>
            )}
            Ayahs {from}–{to}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full shrink-0"
          onClick={() => setMushafOpen(true)}
          aria-label="Open mushaf view"
        >
          <BookOpen className="w-4 h-4" />
        </Button>
        <Button
          variant={planDay.completed ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1 px-2 rounded-full shrink-0"
          onClick={() => {
            markDone();
            toast.success(planDay.completed ? "Day reopened" : "Day marked done");
          }}
        >
          <Check className="w-3.5 h-3.5" />
          <span className="text-xs">{planDay.completed ? "Done" : "Mark done"}</span>
        </Button>
      </div>

      {/* Single ayah card */}
      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-xl">
          {textLoading ? (
            <div className="space-y-4 animate-pulse card-frosted border border-border/50 rounded-lg p-6 sm:p-8">
              <div className="h-8 bg-muted/50 rounded" />
              <div className="h-8 bg-muted/50 rounded w-5/6 mx-auto" />
              <div className="h-4 bg-muted/30 rounded mt-6" />
              <div className="h-4 bg-muted/30 rounded w-3/4" />
            </div>
          ) : row ? (
            <>
              <div className="flex items-center justify-between mb-2 text-xs text-muted-foreground px-1">
                <span>
                  Ayah {current} · {position} of {total}
                </span>
                {playActive && isPlaying && <span className="text-primary">Playing</span>}
              </div>
              <AyahCard
                key={row.number}
                surahNumber={surahNumber}
                ayahNumber={row.number}
                arabicText={isTajweed ? row.tajweedHtml : row.plainArabic}
                translation={row.translation}
                transliteration={row.transliteration}
                isTajweed={isTajweed}
                index={position - 1}
                skipAnimation
                isPinned={pinnedAyahs.has(row.number)}
                onTogglePin={togglePin}
                ayahCardOpacity={ayahCardOpacity}
                showTransliteration={showTransliteration}
                showTranslation={showTranslation}
                useTajweed={useTajweed}
                tajweedColorMode={tajweedColorMode}
                arabicFontSize={arabicFontSize}
                tajweedFontSize={tajweedFontSize}
                onUpdateProgress={updateProgress}
                isThisPlaying={
                  isPlaying &&
                  currentTrack?.surahNumber === surahNumber &&
                  currentTrack?.ayahNumber === row.number
                }
                isThisLoading={
                  isLoading &&
                  currentTrack?.surahNumber === surahNumber &&
                  currentTrack?.ayahNumber === row.number
                }
                isCurrentAyah={
                  currentTrack?.surahNumber === surahNumber &&
                  currentTrack?.ayahNumber === row.number
                }
                onPlayAyah={playAyah}
                onStopAudio={stopAudio}
                hideActions
                hideNumber
              />
            </>
          ) : null}
        </div>

        <Progress value={(position / total) * 100} className="h-1.5 mt-4 w-full max-w-xl" />

        {position === total && total > 0 && (
          <div className="mt-4 w-full max-w-xl grid grid-cols-2 gap-3 animate-fade-in">
            <Button
              variant="outline"
              className="h-11 rounded-full"
              onClick={() => {
                const q = new URLSearchParams({ range: `${from}-${to}`, day: String(dayNumber) });
                if (leaguePlanId) q.set("league", leaguePlanId);
                navigate(`/plan/${surahNumber}/review?${q.toString()}`);
              }}
            >
              <Mic className="w-4 h-4 mr-1.5" /> Review day
            </Button>
            <Button
              className="h-11 rounded-full"
              disabled={!days.some((d) => d.day === dayNumber + 1)}
              onClick={() =>
                navigate(
                  `/plan/${surahNumber}/day/${dayNumber + 1}${leaguePlanId ? `?league=${leaguePlanId}` : ""}`,
                  { replace: true },
                )
              }
            >
              {days.some((d) => d.day === dayNumber + 1) ? `Day ${dayNumber + 1}` : "Last day"}
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </main>

      {bottomControls}
    </div>
  );
};

export default LessonPlanSessionPage;
