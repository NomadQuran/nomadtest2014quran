/**
 * The Learn hub: a calm paper screen with four tabs (Today, Revise, Journey,
 * Reflections). The older course list stays reachable as its own view.
 */
import React, { useEffect, useMemo } from "react";
import { useNavigate } from "@/lib/router-compat";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { surahMap } from "@/data/surahs";
import { useLessonPlans, buildPlanDays } from "@/hooks/useLessonPlan";
import { getRecentLessonSurah } from "@/lib/recentLessonSurah";
import { juzProgress, pickTodayPlan } from "@/lib/learnHub";
import { cn } from "@/lib/utils";

export type LearnTab = "today" | "revise" | "journey" | "reflections" | "courses";

const TABS: { id: LearnTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "revise", label: "Revise" },
  { id: "journey", label: "Journey" },
  { id: "reflections", label: "Reflections" },
];

const TITLES: Record<LearnTab, string> = {
  today: "Today",
  revise: "Revise",
  journey: "Journey",
  reflections: "Reflections",
  courses: "Courses",
};

interface LearnHubProps {
  tab: LearnTab;
  onTab: (tab: LearnTab) => void;
  progress: { surahNumber: number; ayahNumber: number; level: number }[];
  dueCount: number;
  memorizedCount: number;
  onStartReview: () => void;
  onPractice: () => void;
  /** The existing course list, shown in the Courses view. */
  children: React.ReactNode;
}

const Row: React.FC<{ title: string; detail?: string | undefined; onClick: () => void }> = ({ title, detail, onClick }) => (
  <button type="button" onClick={onClick} className="learn-paper-row">
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-[15px] text-foreground">{title}</span>
      {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </button>
);

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="learn-paper-label">{children}</p>
);

const LearnHub: React.FC<LearnHubProps> = ({
  tab, onTab, progress, dueCount, memorizedCount, onStartReview, onPractice, children,
}) => {
  const navigate = useNavigate();
  const { list } = useLessonPlans();

  // The floating tab bar takes the paper colours while this screen is open.
  useEffect(() => {
    document.body.dataset["learnPaper"] = "1";
    return () => {
      delete document.body.dataset["learnPaper"];
    };
  }, []);

  const today = useMemo(() => pickTodayPlan(list, getRecentLessonSurah()), [list]);
  const finished = useMemo(
    () => list.filter((p) => surahMap.has(p.surahNumber) && buildPlanDays(p).every((d) => d.completed)),
    [list],
  );
  const juz = useMemo(() => juzProgress(progress), [progress]);
  const learnedTotal = juz.reduce((sum, j) => sum + j.learned, 0);

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const surah = today ? surahMap.get(today.plan.surahNumber) : undefined;

  return (
    <div className="learn-paper-hub">
      <header className="pt-2">
        {tab === "courses" ? (
          <button type="button" onClick={() => onTab("today")} className="learn-paper-back" aria-label="Back to Today">
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : (
          <p className="learn-paper-label">{dateLabel}</p>
        )}
        <h1 className="font-serif text-[2rem] leading-tight text-foreground">{TITLES[tab]}</h1>
      </header>

      {tab !== "courses" && (
        <nav className="learn-paper-tabs" aria-label="Learn sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={cn("learn-paper-tab", tab === t.id && "is-active")}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      {tab === "today" && (
        <section className="space-y-6">
          {today && surah ? (
            <div className="learn-paper-card">
              <Label>Your plan</Label>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-2xl text-foreground">{surah.englishName}</h2>
                <span className="font-arabic text-xl text-foreground" dir="rtl">{surah.name}</span>
              </div>
              <p className="mt-1 text-[15px] text-muted-foreground">
                Day {today.next.day} of {today.days.length} ·{" "}
                {today.next.from === today.next.to ? `Ayah ${today.next.from}` : `Ayahs ${today.next.from}–${today.next.to}`}
              </p>
              <div className="mt-4 flex gap-1" aria-label={`${today.plan.completedDays.length} of ${today.days.length} days done`}>
                {today.days.map((d) => (
                  <span key={d.day} className={cn("h-[3px] flex-1 rounded-full", d.completed ? "bg-primary" : "bg-border")} />
                ))}
              </div>
              <button type="button" className="learn-paper-link mt-4" onClick={() => navigate(`/plan?surah=${today.plan.surahNumber}`)}>
                See the whole plan
              </button>
            </div>
          ) : (
            <div className="learn-paper-card">
              <h2 className="font-serif text-2xl text-foreground">Begin with one surah</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                Choose a surah and a gentle daily pace. A few ayahs each day is enough.
              </p>
            </div>
          )}

          {(dueCount > 0 || today) && (
            <div>
              <Label>In order</Label>
              <div className="learn-paper-list">
                {dueCount > 0 && (
                  <Row title="Review" detail={`${dueCount} ayah${dueCount === 1 ? "" : "s"} due`} onClick={onStartReview} />
                )}
                {today && (
                  <Row
                    title="New ayahs"
                    detail={`${today.next.ayahCount} ayah${today.next.ayahCount === 1 ? "" : "s"} from ${surah?.englishName ?? "your plan"}`}
                    onClick={() => navigate(`/plan/${today.plan.surahNumber}/day/${today.next.day}`)}
                  />
                )}
              </div>
            </div>
          )}

          <div className="learn-paper-list">
            <Row title="Courses" detail="Reading, tajweed, duas and essentials" onClick={() => onTab("courses")} />
          </div>

          <div className="learn-paper-action">
            {today ? (
              <Button className="learn-paper-main" onClick={() => navigate(`/plan/${today.plan.surahNumber}/day/${today.next.day}`)}>
                Begin today's portion
              </Button>
            ) : (
              <Button className="learn-paper-main" onClick={() => navigate("/plan")}>Choose a surah</Button>
            )}
          </div>
        </section>
      )}

      {tab === "revise" && (
        <section className="space-y-6">
          <div className="learn-paper-card">
            <Label>Due today</Label>
            {dueCount > 0 ? (
              <>
                <p className="mt-2 font-serif text-2xl text-foreground">{dueCount} ayah{dueCount === 1 ? "" : "s"}</p>
                <p className="mt-1 text-[15px] text-muted-foreground">Go over these before taking on anything new.</p>
              </>
            ) : (
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">Nothing is due today. What you know is resting well.</p>
            )}
          </div>

          {(memorizedCount > 0 || finished.length > 0) && (
            <div>
              <Label>Keep it fresh</Label>
              <div className="learn-paper-list">
                {memorizedCount > 0 && (
                  <Row title="Practise what you know" detail={`${memorizedCount} ayah${memorizedCount === 1 ? "" : "s"} learned`} onClick={onPractice} />
                )}
                {finished.map((p) => (
                  <Row
                    key={p.surahNumber}
                    title={surahMap.get(p.surahNumber)!.englishName}
                    detail="Recite the whole surah"
                    onClick={() => navigate(`/plan/${p.surahNumber}/review`)}
                  />
                ))}
              </div>
            </div>
          )}

          {dueCount > 0 && (
            <div className="learn-paper-action">
              <Button className="learn-paper-main" onClick={onStartReview}>Begin review</Button>
            </div>
          )}
        </section>
      )}

      {tab === "journey" && (
        <section className="space-y-6">
          <div>
            <p className="font-serif text-2xl text-foreground">{learnedTotal.toLocaleString()} of 6,236 ayahs</p>
            <p className="mt-1 text-[15px] text-muted-foreground">Each square is one juz. It fills as you learn its ayahs.</p>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {juz.map((j) => {
              const pct = j.total ? Math.round((j.learned / j.total) * 100) : 0;
              const complete = j.learned >= j.total;
              return (
                <div key={j.juz} className="learn-paper-juz" aria-label={`Juz ${j.juz}: ${j.learned} of ${j.total} ayahs learned`}>
                  <span className="learn-paper-juz-fill" style={{ height: `${pct}%` }} aria-hidden="true" />
                  <span className="relative font-serif text-lg text-foreground">{j.juz}</span>
                  <span className="relative text-[11px] text-muted-foreground">
                    {complete ? <Check className="mx-auto h-3.5 w-3.5 text-primary" /> : `${pct}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === "reflections" && (
        <section>
          <div className="learn-paper-card">
            <h2 className="font-serif text-2xl text-foreground">Nothing written yet</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              When you finish a surah, a few words about what stayed with you will be kept here.
            </p>
          </div>
        </section>
      )}

      {tab === "courses" && <section className="pt-2">{children}</section>}
    </div>
  );
};

export default LearnHub;
