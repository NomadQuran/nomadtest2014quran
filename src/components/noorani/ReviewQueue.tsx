import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Brain, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { getDueReviewItems, getWeakItems, reviewStats, type ReviewItem } from "@/lib/nooraniReview";
import { NOORANI_DRILLS } from "@/data/nooraniDrills";
import { DrillRenderer } from "./drills/DrillRenderer";

/**
 * Weak-item review: letters, marks and rules that were answered wrong come
 * back on the app's spaced-repetition schedule, re-drilled with the same
 * exercises they were first learned with.
 */
export function ReviewQueue({ onSelectLesson }: { onSelectLesson?: (lessonId: number) => void }) {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [reviewing, setReviewing] = useState<ReviewItem | null>(null);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    window.addEventListener("noorani-review-changed", refresh);
    return () => window.removeEventListener("noorani-review-changed", refresh);
  }, [refresh]);

  const stats = useMemo(() => reviewStats(), [tick]);
  const due = useMemo(() => getDueReviewItems(12), [tick]);
  const weak = useMemo(() => getWeakItems(12), [tick]);

  const items = due.length > 0 ? due : weak;

  const drillFor = (item: ReviewItem) => {
    const drills = NOORANI_DRILLS[item.lessonId] ?? [];
    const kind = item.key.split(":")[0];
    const byKind: Record<string, string> = {
      letter: "letter-recognition",
      joining: "joining-forms",
      mark: "mark-sound",
      madd: "madd-duration",
      makhraj: "makhraj-map",
      mistake: "mistake-spotting",
      rule: "tajweed-color",
      waqf: "waqf",
    };
    return drills.find((d) => d.kind === byKind[kind]) ?? drills[0] ?? null;
  };

  if (stats.tracked === 0) return null;

  const activeDrill = reviewing ? drillFor(reviewing) : null;

  return (
    <Card className="card-frosted border-border/40 overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between p-4 text-left">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10">
            <Brain className="w-4 h-4 text-primary" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Review</h3>
            <p className="text-[11px] text-muted-foreground">
              {stats.due > 0
                ? `${stats.due} item${stats.due === 1 ? "" : "s"} due now`
                : `${stats.mastered} of ${stats.tracked} mastered`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {stats.due > 0 && (
            <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-1 rounded-full">
              {stats.due}
            </span>
          )}
          {open ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Nothing to review — everything is on schedule.
            </p>
          ) : (
            <div className="space-y-1.5">
              {items.map((item) => (
                <button
                  key={item.key}
                  onClick={() => {
                    setReviewing(item);
                    onSelectLesson?.(item.lessonId);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between gap-3 rounded-lg border p-2.5 text-left transition-colors",
                    "border-border/40 bg-background/30 hover:border-primary/40",
                    reviewing?.key === item.key && "border-primary/50 bg-primary/5",
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs text-foreground truncate">{item.label}</p>
                    <p className="text-[10px] text-muted-foreground">
                      Lesson {item.lessonId} · level {item.level}/10 · missed {item.wrong}×
                    </p>
                  </div>
                  <span className="text-[10px] text-primary shrink-0">Practise</span>
                </button>
              ))}
            </div>
          )}

          {reviewing && activeDrill && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] text-muted-foreground">Reviewing: {reviewing.label}</p>
              <DrillRenderer
                key={reviewing.key}
                drill={activeDrill}
                lessonId={reviewing.lessonId}
                onComplete={() => {
                  setReviewing(null);
                  refresh();
                }}
              />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
