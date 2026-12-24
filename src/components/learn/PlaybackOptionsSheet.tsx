import type React from "react";
import { Check, Repeat, Timer, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PlayMode = "single" | "range" | "loop";

/** Index 0 = off; 1 = same length as the ayah; then extra seconds on top. */
export const RECITE_DELAY_STEPS = [0, 0, 1, 2, 3, 5, 10];
export const reciteDelayLabel = (i: number) =>
  i === 0 ? "Off" : i === 1 ? "Same length" : `Same length +${RECITE_DELAY_STEPS[i]}s`;

const MODES: { id: PlayMode; title: string; desc: string }[] = [
  { id: "single", title: "Single ayah", desc: "Plays only the ayah on screen, then stops." },
  { id: "range", title: "Range play", desc: "Plays from this ayah to the end of today's lesson." },
  { id: "loop", title: "Loop ayah", desc: "Repeats this ayah until you stop it." },
];

interface Props {
  open: boolean;
  onClose: () => void;
  mode?: PlayMode | undefined;
  onMode?: ((m: PlayMode) => void) | undefined;
  delayIdx: number;
  onDelay: (i: number) => void;
  /** Extra content shown above recite-along (e.g. playlist toggles). */
  extra?: React.ReactNode | undefined;
  reciteNote?: string | undefined;
}

export function PlaybackOptionsSheet({ open, onClose, mode, onMode, delayIdx, onDelay, extra, reciteNote }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center p-3 pointer-events-auto" onClick={onClose}>
      <div className="absolute inset-0 bg-background/30 backdrop-blur-xs animate-fade-in" />
      <div className="relative w-full max-w-xl animate-scale-in" style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }} onClick={(e) => e.stopPropagation()}>
      <div className="flex justify-end mb-2">
        <button onClick={onClose} aria-label="Close" className="h-10 w-10 rounded-full flex items-center justify-center border border-border/30 bg-card/60 backdrop-blur-2xl shadow-lg text-foreground">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div
        className="w-full max-h-[75vh] overflow-y-auto scrollbar-none rounded-3xl border border-border/30 bg-card/60 backdrop-blur-2xl backdrop-saturate-150 shadow-2xl p-5"
      >
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-foreground">Playback</h2>
        </div>

        {mode && onMode && <div className="space-y-2">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onMode(m.id)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left border transition-colors",
                  active ? "border-primary/60 bg-primary/15" : "border-border/30 bg-background/20",
                )}
              >
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground">{m.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{m.desc}</div>
                </div>
                {active && <Check className="w-5 h-5 text-primary shrink-0" />}
              </button>
            );
          })}
        </div>}
        {extra}

        <div className="mt-5">
          <div className="flex items-center gap-2 mb-1">
            <Timer className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground">Recite along</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Pauses after each ayah so you can recite it back. Works with Range play and Loop ayah.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {RECITE_DELAY_STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => onDelay(i)}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-sm border transition-colors",
                  i === 0 && "col-span-2",
                  delayIdx === i ? "border-primary/60 bg-primary/15 text-foreground font-medium" : "border-border/30 bg-background/20 text-muted-foreground",
                )}
              >
                {reciteDelayLabel(i)}
              </button>
            ))}
          </div>
          {delayIdx > 0 && mode === "single" && (
            <p className="text-xs text-primary mt-3 flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> Switch to Range or Loop to use recite along.</p>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
