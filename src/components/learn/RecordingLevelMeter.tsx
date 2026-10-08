import { useEffect, useState, type MutableRefObject } from "react";
import { cn } from "@/lib/utils";
import type { WavRecorder } from "@/lib/audio/wavRecorder";

/** Live input level: green = good, amber = loud, red = too close to the mic. */
export function RecordingLevelMeter({
  recorderRef,
  className,
}: {
  recorderRef: MutableRefObject<WavRecorder | null>;
  className?: string;
}) {
  const [level, setLevel] = useState(0);
  const [hot, setHot] = useState(0);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const l = recorderRef.current?.getLevel() ?? 0;
      setLevel(l);
      if (l >= 0.95) setHot(Date.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [recorderRef]);

  // Map to a dB-ish scale so quiet recitation still moves the bar.
  const db = level > 0 ? 20 * Math.log10(level) : -60;
  const pct = Math.max(0, Math.min(100, ((db + 50) / 50) * 100));
  const tooLoud = Date.now() - hot < 1500;
  const zone = level >= 0.85 ? "bg-destructive" : level >= 0.5 ? "bg-amber-500" : "bg-primary";

  return (
    <div className={cn("w-full space-y-1", className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
        <div className={cn("h-full rounded-full transition-[width] duration-75", zone)} style={{ width: `${pct}%` }} />
      </div>
      <p className={cn("text-[10px]", tooLoud ? "text-destructive" : "text-muted-foreground")}>
        {tooLoud
          ? "Too loud — move the phone a little further away or angle it to the side"
          : "Hold the phone a hand's length away, angled slightly to the side"}
      </p>
    </div>
  );
}
