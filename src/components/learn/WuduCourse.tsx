import { useState, useEffect } from "react";
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, ArrowRight, Check, Droplets, Star, CheckCircle2, Lightbulb,
  ChevronDown, AlertTriangle, RotateCcw,
} from "lucide-react";
import { wuduSteps, wuduNullifiers } from "@/data/wuduSteps";
import CourseShell from "./CourseShell";
import { cn } from "@/lib/utils";

interface WuduCourseProps {
  onBack: () => void;
  onComplete?: (xp: number) => void;
}

const STORAGE_KEY = "wudu-completed-steps-v1";
type Filter = "all" | "fard" | "sunnah" | "nullifiers";

const haptic = () => { try { navigator.vibrate?.(12); } catch { /* noop */ } };

const loadCompleted = (): number[] => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
};

const WuduCourse = ({ onBack, onComplete }: WuduCourseProps) => {
  const [completed, setCompleted] = useState<number[]>(loadCompleted);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [quizMode, setQuizMode] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(completed)); }, [completed]);
  useEffect(() => { scrollToTopAll(); }, [quizMode, quizStep]);

  const fardCount = wuduSteps.filter(s => !s.sunnah).length;
  const sunnahCount = wuduSteps.length - fardCount;
  const pct = Math.round((completed.length / wuduSteps.length) * 100);

  const toggleCompleted = (id: number) => {
    haptic();
    setCompleted(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const generateQuizOptions = (correct: typeof wuduSteps[number]) => {
    const others = wuduSteps.filter(s => s.id !== correct.id).sort(() => Math.random() - 0.5).slice(0, 3);
    return [...others, correct].sort(() => Math.random() - 0.5);
  };
  const [quizOptions, setQuizOptions] = useState(() => generateQuizOptions(wuduSteps[0]));

  const startQuiz = () => {
    setQuizMode(true); setQuizStep(0); setQuizScore(0);
    setSelectedAnswer(null); setShowResult(false); setShowHint(false);
    setQuizOptions(generateQuizOptions(wuduSteps[0]));
  };

  const handleQuizAnswer = (index: number) => {
    setSelectedAnswer(index); setShowResult(true);
    if (quizOptions[index].id === wuduSteps[quizStep].id) setQuizScore(s => s + 1);
  };

  const nextQuizQuestion = () => {
    if (quizStep < wuduSteps.length - 1) {
      const n = quizStep + 1;
      setQuizStep(n); setQuizOptions(generateQuizOptions(wuduSteps[n]));
      setSelectedAnswer(null); setShowResult(false); setShowHint(false);
    } else {
      onComplete?.(quizScore * 15);
      setQuizMode(false);
    }
  };

  if (quizMode) {
    const q = wuduSteps[quizStep];
    const qPct = ((quizStep + 1) / wuduSteps.length) * 100;
    return (
      <CourseShell icon={Star} title="Wudu quiz" subtitle={`Question ${quizStep + 1} of ${wuduSteps.length}`} onClose={() => setQuizMode(false)}>
        <div className="space-y-4">
          <Card className="card-frosted p-4 space-y-3">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Progress</span><span className="tabular-nums">Score {quizScore}</span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
              <div className="bg-primary transition-all" style={{ width: `${qPct}%` }} />
            </div>
            <p className="text-base font-semibold text-foreground pt-1">What is step #{quizStep + 1} of wudu?</p>
            {!showHint ? (
              <button onClick={() => setShowHint(true)} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                <Lightbulb className="w-3.5 h-3.5" /> Show hint
              </button>
            ) : (
              <p className="text-xs text-muted-foreground rounded-xl border border-border/40 bg-background/30 p-3">{q.description}</p>
            )}
          </Card>

          <Card className="card-frosted p-2 divide-y divide-border/30">
            {quizOptions.map((o, i) => {
              const isCorrect = o.id === q.id;
              const isPicked = selectedAnswer === i;
              return (
                <button
                  key={o.id}
                  disabled={showResult}
                  onClick={() => handleQuizAnswer(i)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl transition-colors",
                    showResult && isCorrect && "bg-primary/15",
                    showResult && isPicked && !isCorrect && "bg-destructive/15",
                  )}
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-foreground">{o.name}</span>
                    <span className="block font-dua text-base text-muted-foreground" dir="rtl">{o.nameArabic}</span>
                  </span>
                  {showResult && isCorrect && <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />}
                </button>
              );
            })}
          </Card>

          {showResult && (
            <Button onClick={nextQuizQuestion} className="w-full h-11 rounded-xl gap-2">
              {quizStep < wuduSteps.length - 1 ? "Next question" : `Finish · ${quizScore * 15} XP`}
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CourseShell>
    );
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All steps", count: wuduSteps.length },
    { id: "fard", label: "Obligatory", count: fardCount },
    { id: "sunnah", label: "Sunnah", count: sunnahCount },
    { id: "nullifiers", label: "Nullifiers", count: wuduNullifiers.length },
  ];
  const visible = wuduSteps.filter(s => filter === "all" || (filter === "fard" ? !s.sunnah : filter === "sunnah" ? s.sunnah : false));

  return (
    <CourseShell
      icon={Droplets}
      title="Learn Wudu"
      subtitle="Step-by-step purification guide"
      onClose={onBack}
      topRight={
        <Button size="sm" onClick={startQuiz} className="h-9 rounded-xl gap-1.5">
          <Star className="w-4 h-4" /> Quiz
        </Button>
      }
    >
      <div className="space-y-4">
        <Card className="card-frosted p-4 space-y-3">
          <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2.5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Steps learned</p>
                <p className="text-2xl font-bold tabular-nums text-foreground">{pct}%</p>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">{completed.length} / {wuduSteps.length}</p>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
              <div className="bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div><p className="text-base font-semibold tabular-nums text-foreground">{wuduSteps.length}</p><p className="text-[10px] text-muted-foreground">Steps</p></div>
              <div><p className="text-base font-semibold tabular-nums text-primary">{fardCount}</p><p className="text-[10px] text-muted-foreground">Obligatory</p></div>
              <div><p className="text-base font-semibold tabular-nums text-muted-foreground">{sunnahCount}</p><p className="text-[10px] text-muted-foreground">Sunnah</p></div>
            </div>
          </div>
        </Card>

        <div data-no-swipe-nav className="card-frosted rounded-2xl p-1.5 overflow-x-auto scrollbar-none overscroll-x-contain touch-pan-x">
          <div className="flex gap-1 w-max">
            {filters.map(f => (
              <button
                key={f.id}
                onClick={() => { setFilter(f.id); setExpanded(null); }}
                className={cn(
                  "px-3 h-8 rounded-xl text-xs font-medium whitespace-nowrap transition-colors",
                  filter === f.id ? "bg-primary text-primary-foreground shadow-soft" : "text-muted-foreground active:bg-background/40",
                )}
              >
                {f.label} <span className="tabular-nums opacity-70">{f.count}</span>
              </button>
            ))}
          </div>
        </div>

        {filter === "nullifiers" ? (
          <Card className="card-frosted p-4 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <p className="text-sm font-semibold text-foreground">What breaks wudu</p>
            </div>
            <div className="divide-y divide-border/30">
              {wuduNullifiers.map((n, i) => (
                <div key={i} className="flex items-start gap-3 py-2.5">
                  <span className="w-7 h-7 rounded-lg bg-destructive/10 text-destructive text-xs font-semibold tabular-nums flex items-center justify-center shrink-0">{i + 1}</span>
                  <p className="text-sm text-foreground leading-relaxed">{n}</p>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card className="card-frosted p-1.5 divide-y divide-border/30">
            {visible.map(s => {
              const done = completed.includes(s.id);
              const open = expanded === s.id;
              return (
                <div key={s.id}>
                  <button onClick={() => setExpanded(open ? null : s.id)} className="w-full flex items-center gap-3 px-2.5 py-3 text-left">
                    <span className={cn(
                      "w-9 h-9 rounded-xl text-xs font-semibold tabular-nums flex items-center justify-center shrink-0",
                      done ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                    )}>
                      {done ? <Check className="w-4 h-4" /> : s.id}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-foreground truncate">{s.name}</span>
                      <span className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
                        <span className={cn("px-1.5 py-0.5 rounded-md", s.sunnah ? "bg-muted/50" : "bg-primary/15 text-primary")}>
                          {s.sunnah ? "Sunnah" : "Obligatory"}
                        </span>
                        <span className="tabular-nums">×{s.repetitions}</span>
                      </span>
                    </span>
                    <span className="font-dua text-lg text-foreground/80 shrink-0" dir="rtl">{s.nameArabic}</span>
                    <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
                  </button>
                  {open && (
                    <div className="px-2.5 pb-3 space-y-3 animate-fade-in">
                      <p className="text-sm text-foreground/90 leading-relaxed">{s.description}</p>
                      <ul className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-1.5">
                        {s.details.map((d, i) => (
                          <li key={i} className="flex gap-2 text-xs text-muted-foreground leading-relaxed">
                            <span className="mt-1.5 w-1 h-1 rounded-full bg-primary shrink-0" />{d}
                          </li>
                        ))}
                      </ul>
                      <Button
                        onClick={() => toggleCompleted(s.id)}
                        variant={done ? "ghost" : "default"}
                        className={cn("w-full h-10 rounded-xl gap-2 text-xs", done && "border border-border/40 bg-background/30 text-foreground")}
                      >
                        {done ? <><RotateCcw className="w-3.5 h-3.5" /> Mark as not learned</> : <><Check className="w-4 h-4" /> Mark as learned</>}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
        )}

        <Button variant="ghost" onClick={startQuiz} className="w-full h-11 rounded-xl gap-2 border border-border/40 bg-background/30 text-foreground">
          <Star className="w-4 h-4" /> Test your knowledge
        </Button>
      </div>
    </CourseShell>
  );
};

export default WuduCourse;
