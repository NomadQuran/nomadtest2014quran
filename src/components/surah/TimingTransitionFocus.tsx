import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAudio } from '@/context/AudioContext';
import { formatMs } from '@/lib/timingCalibration';

export interface AyahText {
  arabic: string;
  translation: string;
}

interface Props {
  surahNumber: number;
  numberOfAyahs: number;
  /** ayah key -> ms (same store as the list mode) */
  timings: Record<string, number>;
  /** boundary ayah currently focused (end of this ayah) */
  cursor: number;
  onCursorChange: (ayah: number) => void;
  /** key for the end of a given ayah */
  keyForEndOf: (ayah: number) => string;
  onNudge: (key: string, delta: number) => void;
  onSetExact: (key: string, ms: number) => void;
  ayahTexts?: AyahText[] | undefined;
}

const STEPS = [5, 10, 25, 50, 100, 250];
const PRE_ROLL_MS = 2500;
const POST_ROLL_MS = 2500;
/** Half-width of the offset meter scale (ms). */
const METER_RANGE_MS = 500;


const TimingTransitionFocus: React.FC<Props> = ({
  surahNumber, numberOfAyahs, timings, cursor, onCursorChange,
  keyForEndOf, onNudge, onSetExact, ayahTexts,
}) => {
  const {
    isPlaying, pauseAudio, resumePlayback, startRangePlayback,
    getPlaybackTime, seekToTime, rangePlayback,
  } = useAudio();

  const [step, setStep] = useState(25);
  const [now, setNow] = useState(0);
  const [loopPreview, setLoopPreview] = useState(true);
  const loopRef = useRef(loopPreview);
  loopRef.current = loopPreview;

  const boundaryKey = keyForEndOf(cursor);
  const boundaryMs = timings[boundaryKey];
  const boundaryRef = useRef<number | undefined>(boundaryMs);
  boundaryRef.current = boundaryMs;

  const firstAyah = cursor;
  const secondAyah = Math.min(cursor + 1, numberOfAyahs);

  // Baseline = the boundary value when this transition was first opened.
  // Everything in the meter is measured relative to it so the cumulative
  // effect of a run of nudges is always visible.
  const baselineRef = useRef<{ key: string; ms: number | undefined }>({ key: boundaryKey, ms: boundaryMs });
  if (baselineRef.current.key !== boundaryKey) {
    baselineRef.current = { key: boundaryKey, ms: boundaryMs };
  } else if (baselineRef.current.ms === undefined && typeof boundaryMs === 'number') {
    baselineRef.current.ms = boundaryMs;
  }
  const baselineMs = baselineRef.current.ms;
  const offsetMs =
    typeof boundaryMs === 'number' && typeof baselineMs === 'number' ? boundaryMs - baselineMs : 0;

  // Ayah lengths implied by the current boundaries — the sanity check that
  // a nudge hasn't starved one ayah while padding the other.
  const prevBoundaryMs = cursor > 1 ? timings[keyForEndOf(cursor - 1)] : 0;
  const nextBoundaryMs = timings[keyForEndOf(Math.min(numberOfAyahs, cursor + 1))];
  const firstLen =
    typeof boundaryMs === 'number' && typeof prevBoundaryMs === 'number' ? boundaryMs - prevBoundaryMs : undefined;
  const secondLen =
    typeof boundaryMs === 'number' && typeof nextBoundaryMs === 'number' ? nextBoundaryMs - boundaryMs : undefined;


  // Live clock
  useEffect(() => {
    const id = window.setInterval(() => setNow(getPlaybackTime() * 1000), 50);
    return () => window.clearInterval(id);
  }, [getPlaybackTime]);

  const seekToPreRoll = useCallback(() => {
    const b = boundaryRef.current;
    if (typeof b !== 'number') return;
    seekToTime(Math.max(0, b - PRE_ROLL_MS) / 1000);
  }, [seekToTime]);

  const startPreview = useCallback(() => {
    if (!rangePlayback) {
      startRangePlayback(surahNumber, 1, surahNumber, numberOfAyahs, false, 1, 1);
      window.setTimeout(seekToPreRoll, 600);
      return;
    }
    seekToPreRoll();
    if (!isPlaying) resumePlayback();
  }, [rangePlayback, startRangePlayback, surahNumber, numberOfAyahs, seekToPreRoll, isPlaying, resumePlayback]);

  // Auto-loop the transition window so nudges can be heard instantly
  useEffect(() => {
    if (!isPlaying || !loopPreview) return;
    const id = window.setInterval(() => {
      const b = boundaryRef.current;
      if (typeof b !== 'number') return;
      const t = getPlaybackTime() * 1000;
      if (t > b + POST_ROLL_MS || t < b - PRE_ROLL_MS - 1500) {
        seekToTime(Math.max(0, b - PRE_ROLL_MS) / 1000);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [isPlaying, loopPreview, getPlaybackTime, seekToTime]);

  // Re-seek when the boundary moves a lot while paused
  const showingSecond = typeof boundaryMs === 'number' && now >= boundaryMs;
  const delta = typeof boundaryMs === 'number' ? now - boundaryMs : 0;

  const progress = useMemo(() => {
    if (typeof boundaryMs !== 'number') return 0;
    const start = boundaryMs - PRE_ROLL_MS;
    const span = PRE_ROLL_MS + POST_ROLL_MS;
    return Math.min(1, Math.max(0, (now - start) / span));
  }, [now, boundaryMs]);

  const card = (ayah: number, active: boolean) => {
    const t = ayahTexts?.[ayah - 1];
    return (
      <div
        className={cn(
          'rounded-2xl border px-3 py-3 transition-all duration-200 will-change-transform',
          active
            ? 'border-emerald-400/70 bg-emerald-400/10 scale-[1.01] shadow-lg'
            : 'border-border/40 bg-card/50 opacity-60 scale-[0.99]'
        )}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-semibold text-muted-foreground">
            Ayah {ayah}
          </span>
          {active && (
            <span className="text-[10px] font-semibold text-emerald-400">PLAYING</span>
          )}
        </div>
        <p dir="rtl" className="font-arabic text-lg leading-loose text-right">
          {t?.arabic || `— ayah ${ayah} —`}
        </p>
        {t?.translation && (
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground line-clamp-2">
            {t.translation}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto scrollbar-none px-3 py-3 space-y-3">
      {/* Boundary selector */}
      <div className="flex items-center gap-2 rounded-xl bg-muted/40 px-2 py-2">
        <Button
          variant="outline" size="icon" className="h-9 w-9"
          onClick={() => onCursorChange(Math.max(1, cursor - 1))}
          disabled={cursor <= 1}
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1 text-center">
          <p className="text-xs font-semibold">Transition {firstAyah} → {secondAyah}</p>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {typeof boundaryMs === 'number' ? formatMs(boundaryMs) : 'not set'}
          </p>
        </div>
        <Button
          variant="outline" size="icon" className="h-9 w-9"
          onClick={() => onCursorChange(Math.min(numberOfAyahs, cursor + 1))}
          disabled={cursor >= numberOfAyahs}
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Cards */}
      <div className="space-y-2">
        {card(firstAyah, !showingSecond)}
        {card(secondAyah, showingSecond)}
      </div>

      {/* Transition scrubber */}
      <div className="rounded-xl bg-muted/40 px-3 py-2.5">
        <div className="relative h-1.5 rounded-full bg-border/60 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-75 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
          <div
            className="absolute inset-y-0 w-[2px] bg-emerald-400"
            style={{ left: `${(PRE_ROLL_MS / (PRE_ROLL_MS + POST_ROLL_MS)) * 100}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {formatMs(now)}
          </span>
          <span className={cn(
            'font-mono text-[11px] tabular-nums',
            Math.abs(delta) < 120 ? 'text-emerald-400' : 'text-muted-foreground'
          )}>
            {typeof boundaryMs === 'number'
              ? `${delta >= 0 ? '+' : ''}${Math.round(delta)}ms`
              : '—'}
          </span>
        </div>
      </div>

      {/* Live offset meter — cumulative nudge relative to the opening value */}
      <div className="rounded-xl bg-muted/40 px-3 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Offset meter
          </span>
          <span
            className={cn(
              'font-mono text-sm font-bold tabular-nums transition-colors',
              offsetMs === 0
                ? 'text-muted-foreground'
                : Math.abs(offsetMs) <= 50
                  ? 'text-emerald-400'
                  : Math.abs(offsetMs) <= 200
                    ? 'text-amber-400'
                    : 'text-destructive'
            )}
          >
            {offsetMs > 0 ? '+' : offsetMs < 0 ? '−' : '±'}
            {Math.abs(Math.round(offsetMs))}ms
          </span>
        </div>

        {/* Centre-zero scale */}
        <div className="relative h-8 overflow-hidden rounded-lg bg-background/60">
          {/* tick marks every 100ms */}
          {[-400, -300, -200, -100, 100, 200, 300, 400].map((tick) => (
            <div
              key={tick}
              className="absolute inset-y-2 w-px bg-border/70"
              style={{ left: `${50 + (tick / METER_RANGE_MS) * 50}%` }}
            />
          ))}
          {/* zero line */}
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/40" />
          {/* filled bar from zero toward the current offset */}
          <div
            className={cn(
              'absolute inset-y-2 transition-[left,width] duration-150 ease-out rounded-sm',
              offsetMs >= 0 ? 'bg-emerald-400/40' : 'bg-amber-400/40'
            )}
            style={{
              left: `${50 + (Math.min(0, Math.max(-METER_RANGE_MS, offsetMs)) / METER_RANGE_MS) * 50}%`,
              width: `${(Math.min(METER_RANGE_MS, Math.abs(offsetMs)) / METER_RANGE_MS) * 50}%`,
            }}
          />
          {/* needle */}
          <div
            className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))] transition-[left] duration-150 ease-out"
            style={{
              left: `${50 + (Math.max(-METER_RANGE_MS, Math.min(METER_RANGE_MS, offsetMs)) / METER_RANGE_MS) * 50}%`,
            }}
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[9px] text-muted-foreground tabular-nums">
          <span>−{METER_RANGE_MS}ms</span>
          <span>0</span>
          <span>+{METER_RANGE_MS}ms</span>
        </div>

        {/* Resulting ayah lengths + baseline reset */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex gap-3 font-mono text-[10px] text-muted-foreground tabular-nums">
            <span>
              Ayah {firstAyah}:{' '}
              <span className="text-foreground">
                {typeof firstLen === 'number' ? `${(firstLen / 1000).toFixed(2)}s` : '—'}
              </span>
            </span>
            <span>
              Ayah {secondAyah}:{' '}
              <span className="text-foreground">
                {typeof secondLen === 'number' ? `${(secondLen / 1000).toFixed(2)}s` : '—'}
              </span>
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[10px]"
            disabled={offsetMs === 0 || typeof baselineMs !== 'number'}
            onClick={() => { if (typeof baselineMs === 'number') onSetExact(boundaryKey, baselineMs); }}
          >
            Reset
          </Button>
        </div>
      </div>

      {/* Transport */}

      <div className="flex items-center gap-2">
        <Button
          className="flex-1 h-12 active:scale-[0.98] transition-transform"
          onClick={() => (isPlaying ? pauseAudio() : startPreview())}
        >
          {isPlaying ? <Pause className="w-5 h-5 mr-2" /> : <Play className="w-5 h-5 mr-2" />}
          {isPlaying ? 'Pause' : 'Play transition'}
        </Button>
        <Button variant="outline" size="icon" className="h-12 w-12" onClick={seekToPreRoll} aria-label="Replay from start of window">
          <RotateCcw className="w-4 h-4" />
        </Button>
        <Button
          variant={loopPreview ? 'default' : 'outline'}
          size="icon" className="h-12 w-12"
          onClick={() => setLoopPreview((v) => !v)}
          aria-label="Loop transition window"
        >
          <Repeat className="w-4 h-4" />
        </Button>
      </div>

      {/* Increment selector */}
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
        <span className="text-[10px] text-muted-foreground mr-1 shrink-0">Step</span>
        {STEPS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={cn(
              'shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
              step === s ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-muted-foreground'
            )}
          >
            {s}ms
          </button>
        ))}
      </div>

      {/* Big nudge pads — audio keeps playing while adjusting */}
      <div className="flex items-stretch gap-2">
        <Button
          variant="outline"
          className="flex-1 h-16 text-lg font-bold active:scale-[0.97] transition-transform"
          onClick={() => onNudge(boundaryKey, -step)}
        >
          − {step}ms
        </Button>
        <Button
          variant="outline"
          className="flex-1 h-16 text-lg font-bold active:scale-[0.97] transition-transform"
          onClick={() => onNudge(boundaryKey, step)}
        >
          + {step}ms
        </Button>
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => onSetExact(boundaryKey, getPlaybackTime() * 1000)}
      >
        Set boundary to current position
      </Button>

      <p className="text-[10px] text-muted-foreground text-center pb-2">
        Earlier boundary = ayah {secondAyah} starts sooner. Adjust while it loops until the
        cut lands exactly on the breath.
      </p>
    </div>
  );
};

export default TimingTransitionFocus;
