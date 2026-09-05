import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ListChecks,
  Pause,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import Header from "@/components/layout/Header";
import SurahPickerSheet from "@/components/surah/SurahPickerSheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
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
import { cn } from "@/lib/utils";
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

  const [surahNumber, setSurahNumber] = useState(1);
  const [pace, setPace] = useState(5);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const surah = surahMap.get(surahNumber);
  const savedPlan = plans[String(surahNumber)];

  // Follow the saved pace whenever the selected surah already has a plan.
  useEffect(() => {
    if (savedPlan) setPace(savedPlan.ayahsPerDay);
  }, [savedPlan]);

  const days = useMemo(() => (savedPlan ? buildPlanDays(savedPlan) : []), [savedPlan]);
  const doneCount = days.filter((d) => d.completed).length;
  const pct = days.length ? Math.round((doneCount / days.length) * 100) : 0;
  const nextDay = days.find((d) => !d.completed);
  const previewDays = daysNeeded(surahNumber, pace);
  const maxPace = Math.max(1, surah?.numberOfAyahs ?? 1);

  const playDay = (from: number, to: number) => {
    const active =
      rangePlayback &&
      rangePlayback.surahStart === surahNumber &&
      rangePlayback.ayahStart === from;
    if (active && isPlaying) {
      stopRangePlayback();
      return;
    }
    startRangePlayback(surahNumber, from, surahNumber, to, false);
  };

  return (
    <div className="min-h-screen pb-28">
      <Header title="Lesson Plan" subtitle="Build a daily memorisation schedule" showBack />

      <div className="px-4 pt-4 space-y-4">
        {/* ── Build the plan ─────────────────────────────────────────────── */}
        <Card className="card-frosted border-border/40 p-4 space-y-4">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full flex items-center gap-3 rounded-2xl bg-background/30 border border-border/40 p-3 text-left"
          >
            <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 shrink-0">
              <BookOpen className="w-4 h-4 text-primary" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground truncate">
                {surah?.englishName ?? "Select a surah"}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Surah {surahNumber} · {surah?.numberOfAyahs ?? 0} ayahs
              </span>
            </span>
            <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
          </button>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Ayahs per day</span>
              <span className="text-sm font-semibold text-foreground">{pace}</span>
            </div>
            <Slider
              value={[Math.min(pace, maxPace)]}
              min={1}
              max={Math.min(20, maxPace)}
              step={1}
              onValueChange={([v]) => setPace(v)}
            />
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <CalendarDays className="w-3 h-3" />
              {previewDays} day{previewDays === 1 ? "" : "s"} to finish{" "}
              {surah?.englishName ?? ""}
            </p>
          </div>

          <Button
            className="w-full h-11 rounded-full"
            onClick={() => {
              createPlan(surahNumber, pace);
              toast.success(
                savedPlan ? "Plan updated" : `Plan created — ${previewDays} days`,
              );
            }}
          >
            <Sparkles className="w-4 h-4 mr-2" />
            {savedPlan ? "Update plan" : "Build my plan"}
          </Button>
        </Card>

        {/* ── The schedule ───────────────────────────────────────────────── */}
        {savedPlan && (
          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-primary" />
                  {doneCount} / {days.length} days done
                </h2>
                {nextDay && (
                  <p className="text-[11px] text-muted-foreground">
                    Next up: ayahs {nextDay.from}–{nextDay.to}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full text-muted-foreground shrink-0"
                onClick={() => setConfirmDelete(surahNumber)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <Progress value={pct} className="h-1.5" />

            <div className="space-y-2">
              {days.map((d) => {
                const active =
                  rangePlayback?.surahStart === surahNumber &&
                  rangePlayback?.ayahStart === d.from;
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
                      onClick={() => toggleDay(surahNumber, d.day)}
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
                      onClick={() => navigate(`/surah/${surahNumber}?ayah=${d.from}`)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block text-sm font-medium text-foreground">
                        Ayahs {d.from}–{d.to}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {dayLabel(d.date)} · {d.ayahCount} ayah
                        {d.ayahCount === 1 ? "" : "s"}
                      </span>
                    </button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full shrink-0"
                      aria-label={`Play ayahs ${d.from} to ${d.to}`}
                      onClick={() => playDay(d.from, d.to)}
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

        {/* ── Other saved plans ──────────────────────────────────────────── */}
        {list.filter((p) => p.surahNumber !== surahNumber).length > 0 && (
          <Card className="card-frosted border-border/40 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Your other plans</h2>
            {list
              .filter((p) => p.surahNumber !== surahNumber)
              .map((p) => {
                const pDays = buildPlanDays(p);
                const pDone = pDays.filter((d) => d.completed).length;
                return (
                  <button
                    key={p.surahNumber}
                    type="button"
                    onClick={() => setSurahNumber(p.surahNumber)}
                    className="w-full flex items-center justify-between gap-3 rounded-2xl border border-border/40 bg-background/30 p-3 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground truncate">
                        {surahMap.get(p.surahNumber)?.englishName}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {p.ayahsPerDay} a day · {pDone}/{pDays.length} days done
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-primary shrink-0">
                      {pDays.length ? Math.round((pDone / pDays.length) * 100) : 0}%
                    </span>
                  </button>
                );
              })}
          </Card>
        )}
      </div>

      <SurahPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedSurah={surahNumber}
        onSelect={(n) => {
          setSurahNumber(n);
          setPickerOpen(false);
        }}
        title="Plan a surah"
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
                toast.info("Plan deleted");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LessonPlanPage;
