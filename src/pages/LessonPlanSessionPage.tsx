/**
 * Daily memorisation session.
 *
 * One day of a plan in four stages: Prepare (listen and understand), Learn
 * (6446 for each ayah, joined to today's earlier ayahs), Seal (the whole
 * portion from memory) and Close. The learner drives everything by tapping;
 * nothing here listens, advances or grades by itself.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "@/lib/router-compat";
import { ArrowLeft, Check, Mic, Pause, Play, Undo2 } from "lucide-react";
import { setRecentLessonSurah } from "@/lib/recentLessonSurah";
import { Button } from "@/components/ui/button";
import AyahCard from "@/components/surah/AyahCard";
import SessionMushaf from "@/components/learn/SessionMushaf";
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
import {
  STAGES,
  advance,
  buildSteps,
  clearSession,
  focusRange,
  getSessionView,
  grade,
  hiddenRange,
  loadSession,
  roundDone,
  roundsFor,
  saveSession,
  sessionKey,
  setSessionView,
  stageOf,
  tapRep,
  toggleFlag,
  undoRep,
  type SessionState,
  type SessionView,
  type Step,
} from "@/lib/memorisationSession";

interface AyahRow {
  number: number;
  plainArabic: string;
  tajweedHtml: string;
  hasTajweed: boolean;
  translation: string;
  transliteration: string;
}

/** Calm, stage-specific guidance for the bar above the main action. */
function copyFor(step: Step, state: SessionState, from: number, to: number): string {
  if (step.kind === "prepare") return "Listen to today's ayahs and read their meaning before you begin.";
  if (step.kind === "close") return "Today's portion is sealed. Recite it in your next prayer to settle it.";
  if (state.grading) {
    return step.kind === "seal"
      ? "How did the whole portion go? Tap any word you slipped on."
      : "How did the last round go? Tap any word you slipped on.";
  }
  if (step.kind === "seal") {
    return from === to
      ? `Recite ayah ${from} from memory, start to finish.`
      : `Recite ayahs ${from}–${to} from memory, start to finish.`;
  }
  const round = roundsFor(step)[state.round];
  const what = step.kind === "learn" ? `ayah ${step.ayah}` : `ayahs ${step.from}–${step.to} together`;
  const again = state.tries > 0 && state.round === roundsFor(step).length - 1 ? " Once more, gently." : "";
  return round!.mode === "look"
    ? `Recite ${what} while looking, ${round!.target} times.`
    : `Now recite ${what} from memory, ${round!.target} times.${again}`;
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
    showTransliteration,
    arabicFontSize,
    tajweedFontSize,
    tajweedColorMode,
    progress,
    updateProgress,
  } = useQuran();
  const { fetchSurah } = useQuranData();
  const {
    rangePlayback,
    startRangePlayback,
    stopRangePlayback,
    currentTrack,
    isPlaying,
    isLoading,
    pauseAudio,
    resumePlayback,
    playAyah,
    stopAudio,
  } = useAudio();

  const surah = surahMap.get(surahNumber);
  const leaguePlan = leaguePlanId ? leaguePlansById.get(leaguePlanId) : undefined;
  const plan = leaguePlan ? asLessonPlan(leaguePlan) : plans[String(surahNumber)];
  const days = useMemo(() => (plan ? buildPlanDays(plan) : []), [plan]);
  const planDay = days.find((d) => d.day === dayNumber);

  const from = planDay?.from ?? 1;
  const to = planDay?.to ?? 1;
  const day = useMemo(() => ({ from, to }), [from, to]);
  const steps = useMemo(() => buildSteps(day), [day]);
  const key = sessionKey(surahNumber, dayNumber, leaguePlanId);

  // The session is restored once the day's range is known, then saved on every change.
  const [session, setSession] = useState<{ key: string; state: SessionState } | null>(null);
  useEffect(() => {
    if (!planDay) return;
    setSession({ key: `${key}:${from}-${to}`, state: loadSession(key, { from, to }) });
  }, [key, from, to, !!planDay]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = session?.state;
  const update = useCallback(
    (fn: (s: SessionState) => SessionState) =>
      setSession((prev) => {
        if (!prev) return prev;
        const next = fn(prev.state);
        if (next === prev.state) return prev;
        saveSession(key, day, next);
        return { ...prev, state: next };
      }),
    [key, day],
  );

  const [view, setView] = useState<SessionView>(() => getSessionView(surahNumber, leaguePlanId));
  const chooseView = (next: SessionView) => {
    setView(next);
    setSessionView(surahNumber, leaguePlanId, next);
  };

  // A peek lasts until the next tap, round or step.
  const [peek, setPeek] = useState(false);
  useEffect(() => setPeek(false), [state?.step, state?.round, state?.count, state?.grading]);

  const [ayahs, setAyahs] = useState<AyahRow[]>([]);
  const [textLoading, setTextLoading] = useState(true);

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

  // Leaving the session never leaves the reciter playing behind it.
  useEffect(() => () => stopRangePlayback(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const planUrl = leaguePlanId ? `/plan?league=${leaguePlanId}` : `/plan?surah=${surahNumber}`;

  // While a league plan is still being fetched we must not claim the day is missing.
  if (leaguePlanId && leaguePlansLoading && !planDay) {
    return (
      <div className="learn-paper min-h-screen flex items-center justify-center p-6">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  if (!surah || !planDay) {
    return (
      <div className="learn-paper min-h-screen flex flex-col items-center justify-center gap-5 p-6">
        <p className="text-muted-foreground text-center">This lesson day isn't available.</p>
        <Button className="learn-paper-main max-w-xs" onClick={() => navigate(planUrl)}>
          Back to plan
        </Button>
      </div>
    );
  }

  if (!state) return <div className="learn-paper min-h-screen" />;

  const step = steps[state.step];
  const stage = stageOf(step!);
  const focus = focusRange(step!, day);
  const covered = peek ? null : hiddenRange(step!, state, day);
  const rounds = roundsFor(step!);
  const round = rounds[state.round];
  const full = roundDone(state, step!);
  const focusRows = ayahs.filter((a) => a.number >= focus.from && a.number <= focus.to);
  const flagged = Object.values(state.flags).reduce((n, words) => n + words.length, 0);

  // ── Listening: the reciter plays exactly the ayahs this step is about ──
  const listenActive =
    currentTrack?.surahNumber === surahNumber &&
    currentTrack.ayahNumber >= focus.from &&
    currentTrack.ayahNumber <= focus.to &&
    (focus.from === focus.to || rangePlayback?.surahNumber === surahNumber);
  const toggleListen = () => {
    if (listenActive) {
      if (isPlaying) pauseAudio();
      else resumePlayback();
      return;
    }
    if (rangePlayback) stopRangePlayback();
    if (focus.from === focus.to) playAyah(surahNumber, focus.from);
    else startRangePlayback(surahNumber, focus.from, surahNumber, focus.to, false);
  };
  const quiet = () => {
    if (rangePlayback) stopRangePlayback();
    else if (isPlaying) pauseAudio();
  };

  const next = () => {
    quiet();
    update((s) => advance(s, steps));
  };
  const mark = (passed: boolean) => update((s) => grade(s, steps, passed));

  const finish = () => {
    quiet();
    for (let a = from; a <= to; a++) {
      const known = progress.some((p) => p.surahNumber === surahNumber && p.ayahNumber === a && p.level >= 1);
      if (!known) updateProgress(surahNumber, a, 1);
    }
    if (!planDay.completed) {
      if (leaguePlan) void toggleLeagueDay(leaguePlan.id, dayNumber);
      else toggleDay(surahNumber, dayNumber);
    }
    clearSession(key);
    navigate(leaguePlanId ? planUrl : "/learn", { replace: true });
  };

  const recordSeal = () => {
    quiet();
    const q = new URLSearchParams({ range: `${from}-${to}`, day: String(dayNumber) });
    if (leaguePlanId) q.set("league", leaguePlanId);
    navigate(`/plan/${surahNumber}/review?${q.toString()}`);
  };

  const subLabel =
    step!.kind === "learn"
      ? `Ayah ${step!.ayah} · ${step!.ayah - from + 1} of ${to - from + 1}`
      : step!.kind === "join"
        ? `Joining ayahs ${step!.from}–${step!.to}`
        : from === to
          ? `Ayah ${from}`
          : `Ayahs ${from}–${to}`;

  const cards = (withMeaning: boolean) =>
    textLoading && !focusRows.length ? (
      <div className="learn-paper-card animate-pulse space-y-4">
        <div className="h-8 rounded bg-muted" />
        <div className="h-8 w-5/6 rounded bg-muted" />
      </div>
    ) : (
      <div className="space-y-3">
        {focusRows.map((row, i) => {
          const isTajweed = !!(useTajweed && row.hasTajweed);
          const mine = currentTrack?.surahNumber === surahNumber && currentTrack?.ayahNumber === row.number;
          return (
            <AyahCard
              key={row.number}
              surahNumber={surahNumber}
              ayahNumber={row.number}
              arabicText={isTajweed ? row.tajweedHtml : row.plainArabic}
              translation={row.translation}
              transliteration={row.transliteration}
              isTajweed={isTajweed}
              index={i}
              skipAnimation
              isPinned={false}
              onTogglePin={() => {}}
              ayahCardOpacity={1}
              showTransliteration={withMeaning && showTransliteration}
              showTranslation={withMeaning}
              useTajweed={useTajweed}
              tajweedColorMode={tajweedColorMode}
              arabicFontSize={arabicFontSize}
              tajweedFontSize={tajweedFontSize}
              onUpdateProgress={updateProgress}
              isThisPlaying={isPlaying && mine}
              isThisLoading={isLoading && mine}
              isCurrentAyah={mine}
              onPlayAyah={playAyah}
              onStopAudio={stopAudio}
              hideActions
              hideNumber={focusRows.length === 1}
            />
          );
        })}
      </div>
    );

  let body: React.ReactNode;
  if (step!.kind === "close") {
    body = (
      <div className="pt-10 text-center">
        <span className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-6 w-6" />
        </span>
        <h2 className="font-serif text-3xl">Sealed for today</h2>
        <p className="mx-auto mt-3 max-w-xs text-muted-foreground">
          {surah.englishName}, {from === to ? `ayah ${from}` : `ayahs ${from}–${to}`}. Recite it in your next prayer, and
          it will come back for review tomorrow.
        </p>
        {flagged > 0 && (
          <p className="mx-auto mt-6 max-w-xs text-sm text-muted-foreground">
            You marked {flagged} {flagged === 1 ? "word" : "words"} to watch. Glance at {flagged === 1 ? "it" : "them"}{" "}
            once more before you close the mushaf.
          </p>
        )}
      </div>
    );
  } else if (state.grading) {
    body = (
      <div className="space-y-3">
        {focusRows.map((row) => (
          <div key={row.number} className="learn-paper-card">
            <p className="learn-paper-label">Ayah {row.number}</p>
            <div className="learn-session-words font-arabic mt-2">
              {row.plainArabic.split(/\s+/).filter(Boolean).map((word, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={!!state.flags[row.number]?.includes(i)}
                  onClick={() => update((s) => toggleFlag(s, row.number, i))}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  } else if (view === "card") {
    body = covered ? (
      <button type="button" className="learn-session-cover" onClick={() => setPeek(true)}>
        {focus.from === focus.to ? `Ayah ${focus.from} is covered` : `Ayahs ${focus.from}–${focus.to} are covered`} · tap
        to peek
      </button>
    ) : (
      <div onClick={peek ? () => setPeek(false) : undefined}>{cards(step!.kind === "prepare")}</div>
    );
  } else {
    body = (
      <>
        <SessionMushaf surah={surahNumber} focus={focus} hidden={covered} onTap={() => setPeek(true)} />
        {step!.kind === "prepare" && focusRows.length > 0 && (
          <div className="learn-paper-list mt-4">
            {focusRows.map((row) => (
              <div key={row.number} className="learn-paper-row items-start">
                <span className="w-5 shrink-0 text-sm text-muted-foreground">{row.number}</span>
                <span className="text-[0.9375rem] leading-relaxed">{row.translation}</span>
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="learn-paper learn-session">
      <header className="learn-session-top">
        <div className="learn-session-bar">
          <button
            type="button"
            className="learn-paper-back"
            onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(planUrl))}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-serif text-lg leading-tight">
              Day {planDay.day} · {surah.englishName}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {leaguePlan ? `${leaguePlan.leagueName} · ` : ""}
              {subLabel}
            </p>
          </div>
          <div className="learn-session-view" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "page"} onClick={() => chooseView("page")}>
              Page
            </button>
            <button type="button" aria-pressed={view === "card"} onClick={() => chooseView("card")}>
              Card
            </button>
          </div>
        </div>
        <ol className="learn-session-path" aria-label="Today's stages">
          {STAGES.map((name, i) => (
            <li
              key={name}
              className="learn-session-stage"
              data-state={i < stage ? "done" : i === stage ? "current" : "todo"}
              aria-current={i === stage ? "step" : undefined}
            >
              <i aria-hidden>{i < stage && <Check className="h-2.5 w-2.5" />}</i>
              {name}
            </li>
          ))}
        </ol>
      </header>

      <main className="learn-session-main">{body}</main>

      <footer className="learn-session-foot">
        <div>
          <p className="learn-session-copy" aria-live="polite">
            {copyFor(step!, state, from, to)}
          </p>

          {round && !state.grading && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="learn-session-round">
                  Round {state.round + 1} of {rounds.length}
                </span>
                <div
                  className="learn-session-dots"
                  role="img"
                  aria-label={`${state.count} of ${round.target} recited`}
                >
                  {Array.from({ length: round.target }, (_, d) => (
                    <span key={d} data-on={d < state.count} />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="learn-session-quiet"
                disabled={state.round === 0 && state.count === 0}
                onClick={() => update((s) => undoRep(s, step!))}
              >
                <Undo2 className="h-4 w-4" /> Undo
              </button>
            </div>
          )}

          <div className="mt-3 space-y-2">
            {step!.kind === "close" ? (
              <Button className="learn-paper-main" onClick={finish}>
                Finish day
              </Button>
            ) : state.grading ? (
              <>
                <Button className="learn-paper-main" onClick={() => mark(true)}>
                  I got through
                </Button>
                <Button className="learn-paper-second" onClick={() => mark(false)}>
                  Needed help
                </Button>
              </>
            ) : step!.kind === "prepare" ? (
              <Button className="learn-paper-main" onClick={next}>
                Begin learning
              </Button>
            ) : step!.kind === "seal" ? (
              <Button className="learn-paper-main" onClick={next}>
                I've recited it
              </Button>
            ) : full ? (
              <Button className="learn-paper-main" onClick={next}>
                Next
              </Button>
            ) : (
              <Button className="learn-paper-main" onClick={() => update((s) => tapRep(s, step!))}>
                Recited · {state.count} of {round!.target}
              </Button>
            )}
          </div>

          {!state.grading && step!.kind !== "close" && (
            <div className="mt-1 flex items-center justify-between">
              {step!.kind !== "seal" && (!round || round.mode === "look") ? (
                <button type="button" className="learn-session-quiet" onClick={toggleListen} disabled={isLoading}>
                  {listenActive && isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {listenActive && isPlaying ? "Pause reciter" : "Listen to the reciter"}
                </button>
              ) : (
                <span />
              )}
              {step!.kind === "seal" && (
                <button type="button" className="learn-session-quiet" onClick={recordSeal}>
                  <Mic className="h-4 w-4" /> Record it instead
                </button>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};

export default LessonPlanSessionPage;
