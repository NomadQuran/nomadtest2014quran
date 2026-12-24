import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "@/lib/router-compat";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FolderOpen,
  ListChecks,
  ListRestart,
  Mic2,
  Pause,
  Play,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Mic as DayMic,
  RotateCcw as DayRedo,
  Upload,
  Info,
} from "lucide-react";

import ShareRecitationDialog from "@/components/social/ShareRecitationDialog";
import Header from "@/components/layout/Header";
import SurahPickerSheet from "@/components/surah/SurahPickerSheet";
import SurahListCourse, { type SmartList } from "@/components/learn/SurahListCourse";
import { ListMusic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { surahMap } from "@/data/surahs";
import { useAudio } from "@/context/AudioContext";
import { buildPlanDays, daysNeeded, useLessonPlans } from "@/hooks/useLessonPlan";
import { asLessonPlan, useLeagueLessonPlans } from "@/hooks/useLeagueLessonPlans";
import {
  clearReviewResult,
  getReviewResult,
  listReviewResults,
  loadReviewRecording,
  resetReviewMarks,
  reviewCounts,
  type FinalReviewResult,
} from "@/lib/lessonPlanReview";
import {
  PACKAGE_EXTENSION,
  exportRecordingAudio,
  exportReviewPackage,
  importRecordingFile,
} from "@/lib/recitationExport";

import { cn } from "@/lib/utils";
import { getRecentLessonSurah, setRecentLessonSurah } from "@/lib/recentLessonSurah";
import { toast } from "sonner";

/** Friendly day label: "Today", "Tomorrow", else a short date. */
const dayLabel = (iso: string): string => {
  const today = new Date().toISOString().slice(0, 10);
  if (iso === today) return "Today";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (iso === tomorrow.toISOString().slice(0, 10)) return "Tomorrow";
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const LessonPlanPage: React.FC = () => {
  const navigate = useNavigate();
  const { plans, list, createPlan, toggleDay, deletePlan } = useLessonPlans();
  const { rangePlayback, startRangePlayback, stopRangePlayback, isPlaying } = useAudio();

  // null = the simple overview of all plans; a number = focused on that one surah.
  // ?surah=N opens the focused view directly (e.g. back from a day session).
  const [searchParams, setSearchParams] = useSearchParams();
  const surahParam = Number(searchParams.get("surah"));
  const [selected, setSelected] = useState<number | null>(
    surahParam >= 1 && surahParam <= 114 ? surahParam : null,
  );

  // ?league=<plan id> focuses a league's shared plan instead of a personal one.
  const { leaguePlans, toggleDay: toggleLeagueDay } = useLeagueLessonPlans();
  const [selectedLeague, setSelectedLeague] = useState<string | null>(searchParams.get("league"));

  const [showPlaylists, setShowPlaylists] = useState(false);
  const smartLists = useMemo<SmartList[]>(() => {
    const all = list.filter((p) => surahMap.has(p.surahNumber));
    const active = all.filter((p) => buildPlanDays(p).some((d) => !d.completed));
    const learned = all
      .map((p) => {
        const done = buildPlanDays(p).filter((d) => d.completed);
        if (!done.length) return null;
        return { s: p.surahNumber, from: 1, to: Math.max(...done.map((d) => d.to)) };
      })
      .filter((x): x is { s: number; from: number; to: number } => !!x);
    return [
      { id: "smart-active", name: "Active plans", hint: "Start a lesson plan to fill this list", items: active.map((p) => ({ s: p.surahNumber, from: 1, to: surahMap.get(p.surahNumber)!.numberOfAyahs })) },
      { id: "smart-learned", name: "Learned ranges", hint: "Complete a plan day to fill this list", items: learned },
    ];
  }, [list]);

  // Each screen change is a history step, so back returns to the previous screen.
  const select = (n: number | null) => {
    setSelected(n);
    setSelectedLeague(null);
    if (n == null) setSearchParams({});
    else setSearchParams({ surah: String(n) });
  };
  const selectLeaguePlan = (id: string | null) => {
    setSelectedLeague(id);
    setSelected(null);
    if (id == null) setSearchParams({});
    else setSearchParams({ league: id });
  };
  // Follow the URL when the browser/back arrow moves through history.
  useEffect(() => {
    const s = Number(searchParams.get("surah"));
    setSelected(s >= 1 && s <= 114 ? s : null);
    setSelectedLeague(searchParams.get("league"));
  }, [searchParams]);
  // Remember the last surah opened so the home screen can offer it again.
  useEffect(() => {
    if (selected != null) setRecentLessonSurah(selected);
  }, [selected]);
  const goBack = (fallback: () => void) => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else fallback();
  };
  const [pace, setPace] = useState(5);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Which of the two entry cards opened the surah picker.
  const [pickerMode, setPickerMode] = useState<"learn" | "review">("learn");

  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);
  // ?view=plans|reviews|recordings|timings opens a dedicated sub-page.
  const viewParam = searchParams.get("view");
  // ?focus=review shows only the saved final-review card for the selected surah.
  const reviewOnly = searchParams.get("focus") === "review";
  const view =
    viewParam === "plans" || viewParam === "reviews" || viewParam === "recordings" || viewParam === "timings"
      ? viewParam
      : null;


  const surah = selected ? surahMap.get(selected) : undefined;
  const savedPlan = selected != null ? plans[String(selected)] : undefined;

  // A saved final review for the focused surah, if the learner already did one.
  const [reviewResult, setReviewResult] = useState<FinalReviewResult | null>(null);
  useEffect(() => {
    setReviewResult(selected != null ? getReviewResult(selected) : null);
  }, [selected]);
  const [confirmRetry, setConfirmRetry] = useState(false);

  // Sharing a saved final-review recording with friends or a league.
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBlob, setShareBlob] = useState<Blob | null>(null);
  const [sharePreparing, setSharePreparing] = useState(false);

  const openShare = async () => {
    if (selected == null) return;
    setSharePreparing(true);
    try {
      const blob = await loadReviewRecording(selected);
      if (!blob) {
        toast.error("That recording is no longer on this device.");
        return;
      }
      setShareBlob(blob);
      setShareOpen(true);
    } finally {
      setSharePreparing(false);
    }
  };

  // Saving a recording into the phone's own files, and bringing one back.
  const [exporting, setExporting] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const saveReviewToPhone = async (
    result: FinalReviewResult,
    mode: "audio" | "backup",
  ) => {
    setExporting(true);
    try {
      const blob = await loadReviewRecording(result.surahNumber);
      if (!blob) {
        toast.error("That recording is no longer on this device.");
        return;
      }
      const how =
        mode === "audio"
          ? await exportRecordingAudio(result, blob)
          : await exportReviewPackage(result, blob);
      toast.success(how === "shared" ? "Saved to your phone." : "File downloaded.");
    } catch {
      toast.error("Could not save that recording.");
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const restored = await importRecordingFile(file, selected ?? undefined);
      if (!restored) {
        toast.error("Pick a Nomad backup file, or open a surah plan first.");
        return;
      }
      if (selected === restored.surahNumber) setReviewResult(restored);
      else select(restored.surahNumber);
      toast.success("Recording restored to this device.");
    } catch {
      toast.error("Could not read that file.");
    }
  };


  // Follow the saved pace whenever the selected surah already has a plan.
  useEffect(() => {
    if (savedPlan) setPace(savedPlan.ayahsPerDay);
    else setPace(5);
  }, [savedPlan]);

  const days = useMemo(() => (savedPlan ? buildPlanDays(savedPlan) : []), [savedPlan]);
  const [dayReviewTick, setDayReviewTick] = useState(0);
  const doneCount = days.filter((d) => d.completed).length;
  const [reviseFrom, setReviseFromState] = useState(1);
  const [reviseTo, setReviseToState] = useState<number | null>(null);
  const reviseStoreKey = selected != null ? `lesson-plan-revise-range:${selected}` : null;
  // Restore the last Revise range picked for this surah.
  useEffect(() => {
    if (!reviseStoreKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(reviseStoreKey) ?? "null");
      setReviseFromState(typeof saved?.from === "number" ? saved.from : 1);
      setReviseToState(typeof saved?.to === "number" ? saved.to : null);
    } catch {
      setReviseFromState(1);
      setReviseToState(null);
    }
  }, [reviseStoreKey]);
  const saveRevise = (from: number, to: number | null) => {
    if (!reviseStoreKey) return;
    try {
      localStorage.setItem(reviseStoreKey, JSON.stringify({ from, to }));
    } catch {
      /* ignore */
    }
  };
  const reviseToDay = Math.min(days.length, Math.max(reviseFrom, reviseTo ?? Math.max(1, doneCount)));
  const reviseFromDay = Math.min(reviseFrom, reviseToDay);
  const pct = days.length ? Math.round((doneCount / days.length) * 100) : 0;
  const nextDay = days.find((d) => !d.completed);
  const previewDays = selected != null ? daysNeeded(selected, pace) : 0;
  const maxPace = Math.max(1, surah?.numberOfAyahs ?? 1);

  // The league plan being viewed, if any, and its day list.
  const leaguePlan = selectedLeague ? leaguePlans.find((p) => p.id === selectedLeague) : undefined;
  const leagueSurah = leaguePlan ? surahMap.get(leaguePlan.surahNumber) : undefined;
  const leagueDays = useMemo(
    () => (leaguePlan ? buildPlanDays(asLessonPlan(leaguePlan)) : []),
    [leaguePlan],
  );
  const leagueDone = leagueDays.filter((d) => d.completed).length;
  const leaguePct = leagueDays.length
    ? Math.round((leagueDone / leagueDays.length) * 100)
    : 0;

  const playDay = (surahNumber: number, from: number, to: number) => {
    const active =
      rangePlayback &&
      rangePlayback.surahNumber === surahNumber &&
      rangePlayback.start === from;
    if (active && isPlaying) {
      stopRangePlayback();
      return;
    }
    startRangePlayback(surahNumber, from, surahNumber, to, false);
  };

  const overview = selected == null && selectedLeague == null;
  const homeView = overview && view == null;
  const overviewReviews = overview ? listReviewResults() : [];

  const overviewPlanTotals = list.reduce(
    (totals, plan) => {
      const planDays = buildPlanDays(plan);
      totals.done += planDays.filter((day) => day.completed).length;
      totals.all += planDays.length;
      return totals;
    },
    { done: 0, all: 0 },
  );
  const overviewProgress = overviewPlanTotals.all
    ? Math.round((overviewPlanTotals.done / overviewPlanTotals.all) * 100)
    : 0;

  return (
    <div className="min-h-screen pb-28">
      {homeView ? (
        <>
          {/* Course-style hero: back button on its own line, then centered
              glowing icon + title, matching Learn Arabic / Harakat / 99 Names */}
          <div className="max-w-lg mx-auto px-4 pt-6">
            <div className="mb-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/learn", { replace: true })}
                className="shrink-0 -ml-2 hover:bg-card/40"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex flex-col items-center text-center mb-6">
              <div className="relative mb-3">
                <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
                <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-soft">
                  <CalendarDays className="w-6 h-6 text-primary" />
                </div>
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Lesson Plan
              </h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                Your daily memorisation schedules
              </p>
            </div>
          </div>
        </>
      ) : overview && view ? (
        <Header
          title={
            view === "plans"
              ? "Your plans"
              : view === "reviews"
                ? "Final reviews"
                : view === "recordings"
                  ? "Recordings"
                  : "Ayah timings"
          }
          subtitle={
            view === "plans"
              ? `${list.length + leaguePlans.length} ${list.length + leaguePlans.length === 1 ? "plan" : "plans"}`
              : view === "reviews"
                ? `${overviewReviews.length} ${overviewReviews.length === 1 ? "surah" : "surahs"} reviewed`
                : view === "recordings"
                  ? `${overviewReviews.filter((r) => r.hasRecording).length} saved on this device`
                  : `${overviewReviews.length} ${overviewReviews.length === 1 ? "surah" : "surahs"} with timings`
          }
          showBack
          onBack={() => setSearchParams({}, { replace: true })}
        />
      ) : leaguePlan ? (
        <Header
          title={leagueSurah?.englishName ?? "League plan"}
          subtitle={`${leaguePlan.leagueName} · ${leagueDone} / ${leagueDays.length} days done`}
          showBack
          onBack={() => selectLeaguePlan(null)}
        />
      ) : (
        <Header
          title={surah?.englishName ?? "Lesson Plan"}
          subtitle={reviewOnly ? "Final review" : savedPlan ? `${doneCount} / ${days.length} days done` : "Set up this plan"}
          showBack
          onBack={() => (reviewOnly ? goBack(() => setSearchParams({ view: "reviews" })) : select(null))}
        />
      )}


      <div className={cn("px-4 space-y-4", overview && "max-w-lg mx-auto pt-0")}>
        {/* ── Home: progress card + four action squares ──────────────────── */}
        {homeView && (
          <>
            {(() => {
              // One clear "continue" target: the recent surah's plan, else any unfinished plan.
              const recentN = getRecentLessonSurah();
              const ordered = [
                ...list.filter((p) => p.surahNumber === recentN),
                ...list.filter((p) => p.surahNumber !== recentN),
              ];
              const current = ordered.find((p) => buildPlanDays(p).some((d) => !d.completed)) ?? ordered[0];
              const info = current ? surahMap.get(current.surahNumber) : undefined;
              const cDays = current ? buildPlanDays(current) : [];
              const cNext = cDays.find((d) => !d.completed);
              const cDone = cDays.filter((d) => d.completed).length;
              const cPct = cDays.length ? Math.round((cDone / cDays.length) * 100) : 0;

              if (!current || !info) {
                return (
                  <div className="card-frosted rounded-2xl border border-border/40 p-5 text-center space-y-3 shadow-soft">
                    <p className="text-sm font-semibold text-foreground">Start your first surah</p>
                    <p className="text-[11px] text-muted-foreground">
                      Pick a surah and a daily pace. We will guide you day by day, then help you revise it.
                    </p>
                    <Button className="w-full h-11 rounded-xl" onClick={() => { setPickerMode("learn"); setPickerOpen(true); }}>
                      <Plus className="w-4 h-4 mr-2" /> Choose a surah
                    </Button>
                  </div>
                );
              }

              const steps = [
                { n: 1, title: "Learn today's ayahs", text: cNext ? `Listen, repeat and record ayahs ${cNext.from}–${cNext.to}` : "Every day is learned", done: !cNext },
                { n: 2, title: "Revise recent days", text: "Recite several learned days together and check mistakes", done: false },
                { n: 3, title: "Final review", text: "Recite the whole surah from memory, ayah by ayah", done: !!getReviewResult(current.surahNumber) },
                { n: 4, title: "Keep it strong", text: "Replay learned ranges in your revision playlists", done: false },
              ];
              return (
                <>
                  <div className="card-frosted rounded-2xl border border-border/40 p-4 space-y-3 shadow-soft">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Continue</p>
                        <p className="text-lg font-semibold text-foreground truncate">{info.englishName}</p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          Day {cNext?.day ?? cDays.length} of {cDays.length} · {current.ayahsPerDay} a day
                        </p>
                      </div>
                      <span className="font-arabic text-xl text-primary shrink-0">{info.name}</span>
                    </div>
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                      <div className="bg-primary transition-all" style={{ width: `${cPct}%` }} />
                    </div>
                    <Button
                      className="w-full h-11 rounded-xl"
                      onClick={() =>
                        cNext
                          ? navigate(`/plan/${current.surahNumber}/day/${cNext.day}`)
                          : navigate(`/plan/${current.surahNumber}/review`)
                      }
                    >
                      <Play className="w-4 h-4 mr-2" />
                      {cNext ? `Start today · ayahs ${cNext.from}–${cNext.to}` : "Start final review"}
                    </Button>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2 px-1">Your path</p>
                    <div className="card-frosted rounded-2xl border border-border/40 divide-y divide-border/30 overflow-hidden">
                      {steps.map((s) => (
                        <button
                          key={s.n}
                          type="button"
                          onClick={() => {
                            if (s.n === 1 && cNext) navigate(`/plan/${current.surahNumber}/day/${cNext.day}`);
                            else if (s.n === 2 || s.n === 1) select(current.surahNumber);
                            else if (s.n === 3) navigate(`/plan/${current.surahNumber}/review`);
                            else setShowPlaylists(true);
                          }}
                          className="w-full flex items-center gap-3 p-3 text-left active:bg-background/40"
                        >
                          <span
                            className={cn(
                              "w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0",
                              s.done ? "bg-primary border-primary text-primary-foreground" : "border-border/60 text-muted-foreground",
                            )}
                          >
                            {s.done ? <Check className="w-4 h-4" /> : s.n}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-foreground">{s.title}</span>
                            <span className="block text-[11px] text-muted-foreground">{s.text}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}

            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2 px-1">Library</p>
              <div className="card-frosted rounded-2xl border border-border/40 grid grid-cols-5 p-1.5">
                {[
                  { key: "plans", icon: BookOpen, label: "Plans" },
                  { key: "reviews", icon: Trophy, label: "Reviews" },
                  { key: "playlists", icon: ListMusic, label: "Playlists" },
                  { key: "recordings", icon: Mic2, label: "Audio" },
                  { key: "timings", icon: ListChecks, label: "Timings" },
                ].map(({ key, icon: Icon, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => (key === "playlists" ? setShowPlaylists(true) : setSearchParams({ view: key }))}
                    className="flex flex-col items-center gap-1 rounded-xl py-2.5 active:bg-background/40"
                  >
                    <Icon className="w-5 h-5 text-primary" />
                    <span className="text-[10px] text-muted-foreground">{label}</span>
                  </button>
                ))}
              </div>
            </div>
            {showPlaylists && <SurahListCourse title="Playlists & revision" onClose={() => setShowPlaylists(false)} />}
          </>
        )}

        {/* ── Plans page: personal plans + league plans ──────────────────── */}
        {view === "plans" && overview && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPickerMode("learn");
                setPickerOpen(true);
              }}
              className="card-frosted w-full h-auto justify-start gap-3 rounded-2xl border-primary/30 p-4 text-left hover:border-primary/60 hover:bg-card/50"
            >
              <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/15 border border-primary/40 text-primary shrink-0 shadow-soft">
                <Plus className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1 whitespace-normal">
                <span className="block text-sm font-semibold text-foreground">Learn a surah</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  Pick a surah and a daily pace to study day by day
                </span>
              </span>
            </Button>

            {list.length === 0 ? (
              <Card className="card-frosted border-border/40 p-6 text-center space-y-2">
                <BookOpen className="w-6 h-6 mx-auto text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">No plans yet</p>
                <p className="text-[11px] text-muted-foreground">
                  Start a plan above and we will split the surah into daily portions.
                </p>
              </Card>
            ) : (() => {
              const all = list.map((p) => buildPlanDays(p));
              const totalDays = all.reduce((a, d) => a + d.length, 0);
              const doneDays = all.reduce((a, d) => a + d.filter((x) => x.completed).length, 0);
              const overallPct = totalDays ? (doneDays / totalDays) * 100 : 0;
              return (
              <Card className="card-frosted p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <ListChecks className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">Your plans</p>
                    <p className="text-[11px] text-muted-foreground">
                      {list.length} {list.length === 1 ? "surah" : "surahs"} · {doneDays} of {totalDays} days done
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Overall</span>
                    <span className="text-lg font-semibold text-foreground tabular-nums">
                      {Math.round(overallPct)}%<span className="ml-1 text-[11px] font-normal text-muted-foreground">done</span>
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                    <div className="bg-primary" style={{ width: `${overallPct}%` }} />
                  </div>
                  <div className="grid grid-cols-3 text-center">
                    <div><p className="text-base font-semibold text-primary tabular-nums">{list.length}</p><p className="text-[10px] text-muted-foreground">Plans</p></div>
                    <div className="border-x border-border/30"><p className="text-base font-semibold text-foreground tabular-nums">{doneDays}</p><p className="text-[10px] text-muted-foreground">Days done</p></div>
                    <div><p className="text-base font-semibold text-foreground tabular-nums">{totalDays - doneDays}</p><p className="text-[10px] text-muted-foreground">Days left</p></div>
                  </div>
                </div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 pt-1">Surahs</p>
                <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                {list.map((p, i) => {
                  const pDays = all[i];
                  const pDone = pDays!.filter((d) => d.completed).length;
                  const pPct = pDays!.length ? Math.round((pDone / pDays!.length) * 100) : 0;
                  return (
                    <button
                      key={p.surahNumber}
                      type="button"
                      onClick={() => select(p.surahNumber)}
                      className="w-full flex items-center gap-3 p-3 text-left transition-colors active:bg-background/40"
                    >
                      <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums shrink-0">
                        {p.surahNumber}
                      </span>
                      <span className="min-w-0 flex-1 space-y-1.5">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground truncate">{surahMap.get(p.surahNumber)?.englishName}</span>
                          <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">{pPct}%</span>
                        </span>
                        <span className="flex h-1 w-full overflow-hidden rounded-full bg-muted/40">
                          <span className="bg-primary" style={{ width: `${pPct}%` }} />
                        </span>
                        <span className="block text-[10px] text-muted-foreground tabular-nums">
                          {p.ayahsPerDay} a day · {pDone}/{pDays!.length} days done
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  );
                })}
                </div>
              </Card>
              );
            })()}

            {/* Plans set by a league admin */}
            {leaguePlans.length > 0 && (
              <Card className="card-frosted p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Trophy className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-foreground">League plans</p>
                </div>
                <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                {leaguePlans.map((p) => {
                  const pDays = buildPlanDays(asLessonPlan(p));
                  const pDone = pDays.filter((d) => d.completed).length;
                  const pPct = pDays.length ? Math.round((pDone / pDays.length) * 100) : 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectLeaguePlan(p.id)}
                      className="w-full flex items-center gap-3 p-3 text-left transition-colors active:bg-background/40"
                    >
                      <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums shrink-0">
                        {p.surahNumber}
                      </span>
                      <span className="min-w-0 flex-1 space-y-1.5">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground truncate">{surahMap.get(p.surahNumber)?.englishName}</span>
                          <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">{pPct}%</span>
                        </span>
                        <span className="flex h-1 w-full overflow-hidden rounded-full bg-muted/40">
                          <span className="bg-primary" style={{ width: `${pPct}%` }} />
                        </span>
                        <span className="block text-[10px] text-muted-foreground tabular-nums truncate">
                          {p.leagueName} · {p.ayahsPerDay} a day · {pDone}/{pDays.length} days
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  );
                })}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ── Final reviews page ─────────────────────────────────────────── */}
        {view === "reviews" && overview && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPickerMode("review");
                setPickerOpen(true);
              }}
              className="card-frosted w-full h-auto justify-start gap-3 rounded-2xl border-primary/30 p-4 text-left hover:border-primary/60 hover:bg-card/50"
            >
              <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/15 border border-primary/40 text-primary shrink-0 shadow-soft">
                <Sparkles className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1 whitespace-normal">
                <span className="block text-sm font-semibold text-foreground">Review a surah</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  Recite a whole surah in one go, then check it ayah by ayah
                </span>
              </span>
            </Button>

            {overviewReviews.length === 0 ? (
              <Card className="card-frosted border-border/40 p-6 text-center space-y-2">
                <Trophy className="w-6 h-6 mx-auto text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">No final reviews yet</p>
                <p className="text-[11px] text-muted-foreground">
                  Record a surah in one go and it will appear here.
                </p>
              </Card>
            ) : (
              (() => {
                const reviews = overviewReviews;
                const totals = reviews.reduce(
                  (acc, r) => {
                    const c = reviewCounts(r);
                    acc.pass += c.pass;
                    acc.review += c.review;
                    acc.unmarked += c.unmarked;
                    acc.total += r.totalAyahs;
                    return acc;
                  },
                  { pass: 0, review: 0, unmarked: 0, total: 0 },
                );
                const passPct = totals.total ? (totals.pass / totals.total) * 100 : 0;
                const reviewPct = totals.total ? (totals.review / totals.total) * 100 : 0;
                return (
                  <Card className="card-frosted p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Trophy className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">Final review progress</p>
                        <p className="text-[11px] text-muted-foreground">
                          {reviews.length} {reviews.length === 1 ? "surah" : "surahs"} · {totals.total} ayahs reviewed
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Overall</span>
                        <span className="text-lg font-semibold text-foreground tabular-nums">
                          {Math.round(passPct)}%
                          <span className="ml-1 text-[11px] font-normal text-muted-foreground">matched</span>
                        </span>
                      </div>
                      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                        <div className="bg-primary" style={{ width: `${passPct}%` }} />
                        <div className="bg-destructive" style={{ width: `${reviewPct}%` }} />
                      </div>
                      <div className="grid grid-cols-3 text-center">
                        <div><p className="text-base font-semibold text-primary tabular-nums">{totals.pass}</p><p className="text-[10px] text-muted-foreground">Matched</p></div>
                        <div className="border-x border-border/30"><p className="text-base font-semibold text-destructive tabular-nums">{totals.review}</p><p className="text-[10px] text-muted-foreground">Need review</p></div>
                        <div><p className="text-base font-semibold text-foreground tabular-nums">{totals.unmarked}</p><p className="text-[10px] text-muted-foreground">Unchecked</p></div>
                      </div>
                    </div>

                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 pt-1">Surahs</p>
                    <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                      {reviews.map((r) => {
                        const c = reviewCounts(r);
                        const rowPass = r.totalAyahs ? (c.pass / r.totalAyahs) * 100 : 0;
                        const rowReview = r.totalAyahs ? (c.review / r.totalAyahs) * 100 : 0;
                        return (
                          <button
                            key={r.surahNumber}
                            type="button"
                            onClick={() => { setSelected(r.surahNumber); setSelectedLeague(null); setSearchParams({ surah: String(r.surahNumber), focus: "review" }); }}
                            className="w-full flex items-center gap-3 p-3 text-left transition-colors active:bg-background/40"
                          >
                            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums shrink-0">
                              {r.surahNumber}
                            </span>
                            <span className="min-w-0 flex-1 space-y-1.5">
                              <span className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {surahMap.get(r.surahNumber)?.englishName}
                                </span>
                                <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">
                                  {Math.round(rowPass)}%
                                </span>
                              </span>
                              <span className="flex h-1 w-full overflow-hidden rounded-full bg-muted/40">
                                <span className="bg-primary" style={{ width: `${rowPass}%` }} />
                                <span className="bg-destructive" style={{ width: `${rowReview}%` }} />
                              </span>
                              <span className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
                                <span>{c.pass}/{r.totalAyahs} matched{c.review ? ` · ${c.review} need review` : ""}</span>
                                <span>
                                  {new Date(r.completedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                                </span>
                              </span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                );
              })()
            )}
          </div>
        )}

        {/* ── Recordings / ayah timings pages ────────────────────────────── */}
        {(view === "recordings" || view === "timings") && overview && (() => {
          const isRec = view === "recordings";
          const items = isRec ? overviewReviews.filter((r) => r.hasRecording) : overviewReviews;
          const timed = overviewReviews.reduce((a, r) => a + Object.keys(r.ayahTimings ?? {}).length, 0);
          const totalAyahs = overviewReviews.reduce((a, r) => a + r.totalAyahs, 0);
          const complete = overviewReviews.filter((r) => Object.keys(r.ayahTimings ?? {}).length >= r.totalAyahs).length;
          const pctTimed = totalAyahs ? Math.round((timed / totalAyahs) * 100) : 0;
          const Icon = isRec ? Mic2 : ListChecks;
          return (
          <div className="space-y-3">
            <Card className="card-frosted p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{isRec ? "Saved recordings" : "Ayah timings"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {isRec
                      ? `${items.length} ${items.length === 1 ? "recording" : "recordings"} on this device`
                      : `${overviewReviews.length} ${overviewReviews.length === 1 ? "surah" : "surahs"} · ${timed} ayahs timed`}
                  </p>
                </div>
              </div>

              {isRec ? (
                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1">Device storage</p>
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-border/40 bg-background/30 py-2.5 text-xs text-foreground active:bg-background/50"
                  >
                    <Upload className="w-4 h-4 text-muted-foreground" /> Restore from phone
                  </button>
                  <p className="flex items-start gap-1.5 px-1 text-[10px] leading-snug text-muted-foreground">
                    <Info className="w-3 h-3 mt-px shrink-0" />
                    Clearing browser data erases recordings kept in the app. Save a backup to keep them for good.
                  </p>
                </div>
              ) : overviewReviews.length > 0 && (
                <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Overall</span>
                    <span className="text-lg font-semibold text-foreground tabular-nums">
                      {pctTimed}%<span className="ml-1 text-[11px] font-normal text-muted-foreground">timed</span>
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                    <div className="bg-primary" style={{ width: `${pctTimed}%` }} />
                  </div>
                  <div className="grid grid-cols-3 text-center">
                    <div><p className="text-base font-semibold text-primary tabular-nums">{complete}</p><p className="text-[10px] text-muted-foreground">Complete</p></div>
                    <div className="border-x border-border/30"><p className="text-base font-semibold text-foreground tabular-nums">{overviewReviews.length - complete}</p><p className="text-[10px] text-muted-foreground">In progress</p></div>
                    <div><p className="text-base font-semibold text-foreground tabular-nums">{timed}</p><p className="text-[10px] text-muted-foreground">Ayahs timed</p></div>
                  </div>
                </div>
              )}

              {items.length === 0 ? (
                <div className="rounded-xl border border-border/40 bg-background/30 p-5 text-center space-y-1">
                  <p className="text-sm font-medium text-foreground">Nothing saved yet</p>
                  <p className="text-[11px] text-muted-foreground">Complete a final review to see it here.</p>
                </div>
              ) : (
                <>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 pt-1">Surahs</p>
                  <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                    {items.map((result) => {
                      const timedCount = Object.keys(result.ayahTimings ?? {}).length;
                      const rowPct = result.totalAyahs ? (timedCount / result.totalAyahs) * 100 : 0;
                      const open = () => navigate(`/plan/${result.surahNumber}/review?from=overview`);
                      return (
                        <div key={result.surahNumber} className="flex items-center gap-3 p-3">
                          <button type="button" onClick={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums shrink-0">
                              {result.surahNumber}
                            </span>
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="block text-sm font-semibold text-foreground truncate">
                                {surahMap.get(result.surahNumber)?.englishName}
                              </span>
                              {isRec ? (
                                <span className="block text-[10px] text-muted-foreground tabular-nums">
                                  {new Date(result.completedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · {result.totalAyahs} ayahs
                                </span>
                              ) : (
                                <>
                                  <span className="flex h-1 w-full overflow-hidden rounded-full bg-muted/40">
                                    <span className="bg-primary" style={{ width: `${rowPct}%` }} />
                                  </span>
                                  <span className="block text-[10px] text-muted-foreground tabular-nums">
                                    {timedCount}/{result.totalAyahs} ayahs timed
                                  </span>
                                </>
                              )}
                            </span>
                          </button>
                          {isRec ? (
                            <div className="flex shrink-0 gap-1">
                              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" aria-label="Save audio" disabled={exporting} onClick={() => void saveReviewToPhone(result, "audio")}>
                                <Download className="w-4 h-4 text-muted-foreground" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" aria-label="Save backup" disabled={exporting} onClick={() => void saveReviewToPhone(result, "backup")}>
                                <FolderOpen className="w-4 h-4 text-muted-foreground" />
                              </Button>
                            </div>
                          ) : result.hasRecording ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 rounded-xl shrink-0"
                              aria-label="Redo timings"
                              onClick={() => { resetReviewMarks(result.surahNumber); open(); }}
                            >
                              <ListRestart className="w-4 h-4 text-muted-foreground" />
                            </Button>
                          ) : (
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Card>
          </div>
          );
        })()}


        {/* ── Focused view: a league's shared plan ───────────────────────── */}
        {leaguePlan && (
          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-primary" />
                  {leagueDone} / {leagueDays.length} days done
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Set by {leaguePlan.leagueName} · {leaguePlan.ayahsPerDay} ayahs a day
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 text-primary px-2 py-0.5 text-[10px] font-medium shrink-0">
                <Trophy className="w-3 h-3" />
                League
              </span>
            </div>

            <Progress value={leaguePct} className="h-1.5" />

            <div className="space-y-2">
              {leagueDays.map((d) => {
                const active =
                  rangePlayback?.surahNumber === leaguePlan.surahNumber &&
                  rangePlayback?.start === d.from;
                return (
                  <div
                    key={d.day}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border p-3 transition-colors",
                      d.completed
                        ? "border-primary/40 bg-primary/10"
                        : "border-border/40 bg-background/30",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void toggleLeagueDay(leaguePlan.id, d.day)}
                      aria-label={d.completed ? `Undo day ${d.day}` : `Mark day ${d.day} done`}
                      className={cn(
                        "flex items-center justify-center w-8 h-8 rounded-full border shrink-0 transition-colors",
                        d.completed
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border/60 text-muted-foreground",
                      )}
                    >
                      {d.completed ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <span className="text-xs font-semibold">{d.day}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/plan/${leaguePlan.surahNumber}/day/${d.day}?league=${leaguePlan.id}`,
                        )
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block text-sm font-medium text-foreground">
                        Ayahs {d.from}–{d.to}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {dayLabel(d.date)} · {d.ayahCount} ayah{d.ayahCount === 1 ? "" : "s"}
                      </span>
                    </button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full shrink-0"
                      aria-label={`Play ayahs ${d.from} to ${d.to}`}
                      onClick={() => playDay(leaguePlan.surahNumber, d.from, d.to)}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4 text-primary" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* ── Focused view: one surah only ───────────────────────────────── */}
        {!overview && selected != null && (
          <>
            {!reviewOnly && (<>
            {/* Build / adjust the plan for this surah — collapsed by default */}
            {planBuilderOpen ? (
              <Card className="card-frosted p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">
                      {savedPlan ? "Update plan" : "Build my plan"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {surah?.englishName ?? ""} · choose your daily pace
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Daily pace</span>
                    <span className="text-lg font-semibold text-foreground tabular-nums">
                      {pace}
                      <span className="ml-1 text-[11px] font-normal text-muted-foreground">ayahs / day</span>
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(pace, maxPace)]}
                    min={1}
                    max={Math.min(20, maxPace)}
                    step={1}
                    onValueChange={([v]) => setPace(v!)}
                  />
                  <div className="grid grid-cols-3 text-center pt-1">
                    <div><p className="text-base font-semibold text-primary tabular-nums">{pace}</p><p className="text-[10px] text-muted-foreground">Per day</p></div>
                    <div className="border-x border-border/30"><p className="text-base font-semibold text-foreground tabular-nums">{previewDays}</p><p className="text-[10px] text-muted-foreground">Days</p></div>
                    <div><p className="text-base font-semibold text-foreground tabular-nums">{maxPace}</p><p className="text-[10px] text-muted-foreground">Ayahs total</p></div>
                  </div>
                </div>

                <Button
                  className="w-full h-11 rounded-xl"
                  onClick={() => {
                    createPlan(selected, pace);
                    toast.success(
                      savedPlan ? "Plan updated" : `Plan created — ${previewDays} days`,
                    );
                    setPlanBuilderOpen(false);
                  }}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {savedPlan ? "Update plan" : "Build my plan"}
                </Button>
                <button
                  type="button"
                  onClick={() => setPlanBuilderOpen(false)}
                  className="mx-auto flex items-center text-xs text-muted-foreground hover:text-foreground py-1"
                >
                  Cancel
                </button>
              </Card>
            ) : (
              <button
                type="button"
                onClick={() => setPlanBuilderOpen(true)}
                className="card-frosted w-full flex items-center gap-3 rounded-2xl border border-border/40 p-3.5 text-left transition-colors active:bg-background/50"
              >
                <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">
                    {savedPlan ? "Update plan" : "Build my plan"}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {pace} ayahs / day · {previewDays} day{previewDays === 1 ? "" : "s"}
                  </span>
                </span>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </button>
            )}

            {/* The schedule */}
            {savedPlan && (
              <Card className="card-frosted p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <ListChecks className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">Daily plan</p>
                    <p className="text-[11px] text-muted-foreground">
                      {nextDay ? `Next up: ayahs ${nextDay.from}–${nextDay.to}` : "Every day done"}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-xl text-muted-foreground shrink-0 -mt-1"
                    aria-label="Delete plan"
                    onClick={() => setConfirmDelete(selected)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Progress</span>
                    <span className="text-lg font-semibold text-foreground tabular-nums">
                      {Math.round(pct)}%<span className="ml-1 text-[11px] font-normal text-muted-foreground">done</span>
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                    <div className="bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="grid grid-cols-3 text-center">
                    <div><p className="text-base font-semibold text-primary tabular-nums">{doneCount}</p><p className="text-[10px] text-muted-foreground">Days done</p></div>
                    <div className="border-x border-border/30"><p className="text-base font-semibold text-foreground tabular-nums">{days.length - doneCount}</p><p className="text-[10px] text-muted-foreground">Days left</p></div>
                    <div><p className="text-base font-semibold text-foreground tabular-nums">{days.reduce((a, d) => a + d.ayahCount, 0)}</p><p className="text-[10px] text-muted-foreground">Ayahs total</p></div>
                  </div>
                </div>

                <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 pt-1">Schedule</p>
                <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                  {days.map((d) => {
                    const active =
                      rangePlayback?.surahNumber === selected &&
                      rangePlayback?.start === d.from;

                    return (
                      <div key={d.day} className={cn("flex items-center gap-3 p-3", d.completed && "bg-primary/5")}>
                        <button
                          type="button"
                          onClick={() => toggleDay(selected, d.day)}
                          aria-label={d.completed ? `Undo day ${d.day}` : `Mark day ${d.day} done`}
                          className={cn(
                            "flex items-center justify-center w-9 h-9 rounded-xl shrink-0 transition-colors text-xs font-semibold tabular-nums",
                            d.completed
                              ? "bg-primary text-primary-foreground"
                              : "bg-primary/10 text-primary",
                          )}
                        >
                          {d.completed ? <Check className="w-4 h-4" /> : d.day}
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate(`/plan/${selected}/day/${d.day}`)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="block text-sm font-semibold text-foreground">
                            Ayahs {d.from}–{d.to}
                          </span>
                          <span className="block text-[10px] text-muted-foreground tabular-nums">
                            {dayLabel(d.date)} · {d.ayahCount} ayah{d.ayahCount === 1 ? "" : "s"}
                          </span>
                        </button>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 rounded-xl shrink-0"
                          aria-label={`Play ayahs ${d.from} to ${d.to}`}
                          onClick={() => playDay(selected, d.from, d.to)}
                        >
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 text-primary" />
                          ) : (
                            <Play className="w-4 h-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Day reviews — one card per day */}
            {savedPlan && selected != null && days.length > 0 && (
              <Card className="card-frosted p-4 space-y-3" key={`day-reviews-${dayReviewTick}`}>
                <div className="flex items-start gap-2">
                  <DayMic className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">Day reviews</p>
                    <p className="text-[11px] text-muted-foreground">Record each day's ayahs and check them one by one</p>
                  </div>
                </div>
                <div className="rounded-xl border border-border/40 bg-background/30 divide-y divide-border/30 overflow-hidden">
                {days.map((d) => {
                  const key = `${selected}:${d.from}-${d.to}`;
                  const r = getReviewResult(key);
                  const url = `/plan/${selected}/review?range=${d.from}-${d.to}&day=${d.day}`;
                  const c = r ? reviewCounts(r) : null;
                  const rowPass = r && r.totalAyahs ? (c!.pass / r.totalAyahs) * 100 : 0;
                  const rowReview = r && r.totalAyahs ? (c!.review / r.totalAyahs) * 100 : 0;
                  return (
                    <div key={key} className="p-3 space-y-2">
                      <button type="button" onClick={() => navigate(url)} className="w-full flex items-center gap-3 text-left">
                        <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums shrink-0">
                          {d.day}
                        </span>
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">Ayahs {d.from}–{d.to}</span>
                            {r && <span className="text-sm font-semibold text-foreground tabular-nums">{Math.round(rowPass)}%</span>}
                          </span>
                          {r && (
                            <span className="flex h-1 w-full overflow-hidden rounded-full bg-muted/40">
                              <span className="bg-primary" style={{ width: `${rowPass}%` }} />
                              <span className="bg-destructive" style={{ width: `${rowReview}%` }} />
                            </span>
                          )}
                          <span className="block text-[10px] text-muted-foreground tabular-nums">
                            {r
                              ? `${new Date(r.completedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · ${c!.pass} matched${c!.review ? ` · ${c!.review} need review` : ""}`
                              : "Not reviewed yet"}
                          </span>
                        </span>
                        {!r && <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
                      </button>
                      {r && (
                        <div className="grid grid-cols-2 gap-2 pl-12">
                          <button
                            type="button"
                            className="flex items-center justify-center gap-1.5 h-9 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs"
                            onClick={() => { resetReviewMarks(key); navigate(url); }}
                          >
                            <DayRedo className="w-3.5 h-3.5" /> Redo timings
                          </button>
                          <button
                            type="button"
                            className="flex items-center justify-center gap-1.5 h-9 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs"
                            onClick={async () => {
                              await clearReviewResult(key);
                              setDayReviewTick((t) => t + 1);
                              navigate(url);
                            }}
                          >
                            <DayMic className="w-3.5 h-3.5" /> Rerecord
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              </Card>
            )}

            {/* Revise — one continuous take across several days */}
            {savedPlan && selected != null && days.length > 1 && (() => {
              const fd = days[reviseFromDay - 1];
              const td = days[reviseToDay - 1];
              if (!fd || !td) return null;
              const key = `${selected}:${fd.from}-${td.to}`;
              const r = getReviewResult(key);
              const url = `/plan/${selected}/review?range=${fd.from}-${td.to}`;
              const c = r ? reviewCounts(r) : null;
              const n = td.to - fd.from + 1;
              const pPass = r && r.totalAyahs ? (c!.pass / r.totalAyahs) * 100 : 0;
              const pRev = r && r.totalAyahs ? (c!.review / r.totalAyahs) * 100 : 0;
              const step = (label: string, val: number, set: (v: number) => void, min: number, max: number) => (
                <div className="flex-1 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground text-center">{label}</p>
                  <div className="flex items-center justify-between rounded-xl border border-border/40 bg-background/30 h-10 px-1">
                    <button type="button" aria-label={`${label} earlier`} disabled={val <= min} onClick={() => set(val - 1)} className="w-8 h-8 flex items-center justify-center text-foreground disabled:opacity-30">−</button>
                    <span className="text-sm font-semibold tabular-nums text-foreground">Day {val}</span>
                    <button type="button" aria-label={`${label} later`} disabled={val >= max} onClick={() => set(val + 1)} className="w-8 h-8 flex items-center justify-center text-foreground disabled:opacity-30">+</button>
                  </div>
                </div>
              );
              return (
                <Card className="card-frosted p-4 space-y-3" key={`revise-${dayReviewTick}`}>
                  <div className="flex items-start gap-2">
                    <DayRedo className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">Revise</p>
                      <p className="text-[11px] text-muted-foreground">Recite several days in one take and check for faults</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {step("From", reviseFromDay, (v) => { setReviseFromState(v); setReviseToState(reviseToDay); saveRevise(v, reviseToDay); }, 1, reviseToDay)}
                    {step("To", reviseToDay, (v) => { setReviseFromState(reviseFromDay); setReviseToState(v); saveRevise(reviseFromDay, v); }, reviseFromDay, days.length)}
                  </div>
                  <p className="text-[11px] text-muted-foreground text-center tabular-nums">
                    Ayahs {fd.from}–{td.to} · {n} ayahs across {reviseToDay - reviseFromDay + 1} days
                  </p>
                  {r ? (
                    <>
                      <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Matched</span>
                          <span className="text-2xl font-semibold tabular-nums text-foreground">{Math.round(pPass)}%</span>
                        </div>
                        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                          <div className="bg-primary" style={{ width: `${pPass}%` }} />
                          <div className="bg-destructive" style={{ width: `${pRev}%` }} />
                        </div>
                        <div className="grid grid-cols-3 text-center">
                          <div><p className="text-sm font-semibold text-primary tabular-nums">{c!.pass}</p><p className="text-[10px] text-muted-foreground">Matched</p></div>
                          <div><p className="text-sm font-semibold text-destructive tabular-nums">{c!.review}</p><p className="text-[10px] text-muted-foreground">Need review</p></div>
                          <div><p className="text-sm font-semibold text-muted-foreground tabular-nums">{Math.max(0, r.totalAyahs - c!.pass - c!.review)}</p><p className="text-[10px] text-muted-foreground">Unchecked</p></div>
                        </div>
                      </div>
                      <Button className="w-full h-11 rounded-xl" onClick={() => navigate(url)}>Open revision</Button>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs" onClick={() => { resetReviewMarks(key); navigate(url); }}>
                          <DayRedo className="w-3.5 h-3.5" /> Redo timings
                        </button>
                        <button type="button" className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs" onClick={async () => { await clearReviewResult(key); setDayReviewTick((t) => t + 1); navigate(url); }}>
                          <DayMic className="w-3.5 h-3.5" /> Rerecord
                        </button>
                      </div>
                    </>
                  ) : (
                    <Button className="w-full h-11 rounded-xl" onClick={() => navigate(url)}>
                      <DayMic className="w-4 h-4 mr-2" /> Record revision
                    </Button>
                  )}
                </Card>
              );
            })()}

            {/* All days ticked off → the final review of the whole surah */}
            {savedPlan && days.length > 0 && doneCount === days.length && (
              <button
                type="button"
                onClick={() => navigate(`/plan/${selected}/review`)}
                className="w-full flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-left transition-colors active:bg-primary/20"
              >
                <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-primary-foreground shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">
                    {reviewResult ? "Continue final review" : "Final review"}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    Recite the whole surah in one go, then listen back ayah by ayah
                  </span>
                </span>
              </button>
            )}

            </>)}
            {/* Saved final-review result: date, recording, ayah checks, retry */}
            {reviewOnly && reviewResult && (
              <Card className="card-frosted p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Trophy className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">Final review saved</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(reviewResult.completedAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {reviewResult.hasRecording
                        ? " · recording kept on this device"
                        : " · recording not kept"}
                    </p>
                  </div>
                </div>

                {(() => {
                  const c = reviewCounts(reviewResult);
                  const total = c.pass + c.review + c.unmarked || 1;
                  const pct = Math.round((c.pass / total) * 100);
                  return (
                    <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Result</span>
                        <span className="text-lg font-semibold text-foreground tabular-nums">{pct}%<span className="ml-1 text-[11px] font-normal text-muted-foreground">matched</span></span>
                      </div>
                      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                        <div className="bg-primary" style={{ width: `${(c.pass / total) * 100}%` }} />
                        <div className="bg-destructive" style={{ width: `${(c.review / total) * 100}%` }} />
                      </div>
                      <div className="grid grid-cols-3 text-center">
                        <div><p className="text-base font-semibold text-primary tabular-nums">{c.pass}</p><p className="text-[10px] text-muted-foreground">Matched</p></div>
                        <div className="border-x border-border/30"><p className="text-base font-semibold text-destructive tabular-nums">{c.review}</p><p className="text-[10px] text-muted-foreground">Need review</p></div>
                        <div><p className="text-base font-semibold text-foreground tabular-nums">{c.unmarked}</p><p className="text-[10px] text-muted-foreground">Unchecked</p></div>
                      </div>
                    </div>
                  );
                })()}

                <Button
                  className="w-full h-11 rounded-xl"
                  onClick={() => navigate(`/plan/${selected}/review`)}
                >
                  <Play className="w-4 h-4 mr-2" /> Open review
                </Button>

                {reviewResult.hasRecording && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="ghost"
                      className="h-10 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs"
                      disabled={sharePreparing}
                      onClick={() => void openShare()}
                    >
                      <Share2 className="w-3.5 h-3.5 mr-1.5" />
                      {sharePreparing ? "Preparing…" : "Share"}
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-xl border border-border/40 bg-background/30 text-foreground text-xs"
                      onClick={() => {
                        if (selected == null) return;
                        resetReviewMarks(selected);
                        setReviewResult(getReviewResult(selected));
                        navigate(`/plan/${selected}/review`);
                      }}
                    >
                      <ListRestart className="w-3.5 h-3.5 mr-1.5" /> Redo timings
                    </Button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1">Device storage</p>
                  <div className="grid grid-cols-3 divide-x divide-border/30 rounded-xl border border-border/40 bg-background/30">
                    {[
                      { icon: Download, label: "Audio", show: reviewResult.hasRecording, on: () => void saveReviewToPhone(reviewResult, "audio"), dis: exporting },
                      { icon: Download, label: "Backup", show: reviewResult.hasRecording, on: () => void saveReviewToPhone(reviewResult, "backup"), dis: exporting },
                      { icon: Upload, label: "Restore", show: true, on: () => importRef.current?.click(), dis: false },
                    ].map(({ icon: Icon, label, show, on, dis }) => (
                      <button
                        key={label}
                        type="button"
                        disabled={!show || dis}
                        onClick={on}
                        className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-foreground disabled:opacity-40"
                      >
                        <Icon className="w-4 h-4 text-muted-foreground" />
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="flex items-start gap-1.5 px-1 text-[10px] leading-snug text-muted-foreground">
                    <Info className="w-3 h-3 mt-px shrink-0" />
                    Clearing browser data erases recordings kept in the app. Save a backup to keep it for good.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmRetry(true)}
                  className="mx-auto flex items-center gap-1.5 text-xs text-destructive/80 hover:text-destructive py-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Retry review
                </button>

              </Card>
            )}
          </>
        )}
      </div>

      <input
        ref={importRef}
        type="file"
        accept={`${PACKAGE_EXTENSION},audio/wav,audio/*`}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void handleImport(file);
        }}
      />



      <SurahPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedSurah={selected ?? 1}
        onSelect={(n) => {
          setPickerOpen(false);
          if (pickerMode === "review") {
            navigate(`/plan/${n}/review?from=overview`);
            return;
          }
          select(n);
          setPlanBuilderOpen(true);
        }}
        title={pickerMode === "review" ? "Final review of a surah" : "Pick a surah to learn"}
      />


      <AlertDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this plan?</AlertDialogTitle>
            <AlertDialogDescription>
              The schedule and your ticked-off days for{" "}
              {surahMap.get(confirmDelete ?? 1)?.englishName} will be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmDelete !== null) void deletePlan(confirmDelete);
                setConfirmDelete(null);
                select(null);
                toast.info("Plan deleted");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selected != null && reviewResult && (
        <ShareRecitationDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          surahNumber={selected}
          blob={shareBlob}
          durationSeconds={reviewResult.durationSeconds}
          totalAyahs={reviewResult.totalAyahs}
          ayahTimings={reviewResult.ayahTimings ?? {}}
          marks={reviewResult.marks}
        />
      )}


      <AlertDialog open={confirmRetry} onOpenChange={setConfirmRetry}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start the final review again?</AlertDialogTitle>
            <AlertDialogDescription>
              Your saved recording and ayah checks for {surah?.englishName} will be removed so you
              can record a fresh one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (selected != null) void clearReviewResult(selected);
                setReviewResult(null);
                setConfirmRetry(false);
                if (selected != null) navigate(`/plan/${selected}/review`);
              }}
            >
              Start again
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LessonPlanPage;
