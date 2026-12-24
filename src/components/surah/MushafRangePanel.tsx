import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Play, Pause, Square, Repeat, Repeat1, RotateCcw, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import { surahMap } from '@/data/surahs';
import { findJuzEnd, juzForAyah } from '@/data/juzStarts';
import SurahPickerSheet from './SurahPickerSheet';
import type { RangeEndAtPreset } from './RangePlayerControls';

interface Props {
  onClose: () => void;
  rangeStartSurah: number;
  rangeStartAyah: number;
  rangeEndSurah: number;
  rangeEndAyah: number;
  rangeLoop: boolean;
  rangeRepeatCount: number;
  rangeLoopCount: number;
  rangeEndAtPreset: RangeEndAtPreset;
  rangePlaybackActive: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  currentRangeAyah: number;
  onSetRangeStartSurah: (v: number) => void;
  onSetRangeStartAyah: (v: number) => void;
  onSetRangeEndSurah: (v: number) => void;
  onSetRangeEndAyah: (v: number) => void;
  onSetRangeLoop: (v: boolean) => void;
  onSetRangeRepeatCount: (v: number) => void;
  onSetRangeLoopCount: (v: number) => void;
  onSetRangeEndAtPreset: (v: RangeEndAtPreset) => void;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const ayahCountFor = (n: number) => surahMap.get(n)?.numberOfAyahs ?? 1;
const surahNameFor = (n: number) => surahMap.get(n)?.englishName ?? `Surah ${n}`;

const frosted: React.CSSProperties = {
  backgroundColor: 'hsl(var(--card) / 0.55)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
};

const MushafRangePanel: React.FC<Props> = (p) => {
  const [startPickerOpen, setStartPickerOpen] = useState(false);
  const [endPickerOpen, setEndPickerOpen] = useState(false);

  const startTotal = ayahCountFor(p.rangeStartSurah);
  const endTotal = ayahCountFor(p.rangeEndSurah);
  const sameSurah = p.rangeStartSurah === p.rangeEndSurah;

  const totalVerses = sameSurah
    ? Math.max(0, p.rangeEndAyah - p.rangeStartAyah + 1)
    : (() => {
        let n = startTotal - p.rangeStartAyah + 1;
        for (let s = p.rangeStartSurah + 1; s < p.rangeEndSurah; s++) n += ayahCountFor(s);
        n += p.rangeEndAyah;
        return n;
      })();

  const reapplyPresetForStart = (startSurah: number, startAyah: number) => {
    if (p.rangeEndAtPreset === 'surah') {
      p.onSetRangeEndSurah(startSurah);
      p.onSetRangeEndAyah(ayahCountFor(startSurah));
      return true;
    }
    if (p.rangeEndAtPreset === 'juz') {
      const end = findJuzEnd(startSurah, startAyah);
      p.onSetRangeEndSurah(end.surah);
      p.onSetRangeEndAyah(end.ayah);
      return true;
    }
    if (p.rangeEndAtPreset === 'quran') {
      p.onSetRangeEndSurah(114);
      p.onSetRangeEndAyah(ayahCountFor(114));
      return true;
    }
    return false;
  };

  const applyEndAtPreset = (preset: RangeEndAtPreset) => {
    p.onSetRangeEndAtPreset(preset);
    if (preset === 'surah') {
      p.onSetRangeEndSurah(p.rangeStartSurah);
      p.onSetRangeEndAyah(ayahCountFor(p.rangeStartSurah));
    } else if (preset === 'juz') {
      const end = findJuzEnd(p.rangeStartSurah, p.rangeStartAyah);
      p.onSetRangeEndSurah(end.surah);
      p.onSetRangeEndAyah(end.ayah);
    } else if (preset === 'quran') {
      p.onSetRangeEndSurah(114);
      p.onSetRangeEndAyah(ayahCountFor(114));
    }
  };

  const handlePickStartSurah = (n: number) => {
    p.onSetRangeStartSurah(n);
    const newStartTotal = ayahCountFor(n);
    const nextStartAyah = p.rangeStartAyah > newStartTotal ? 1 : p.rangeStartAyah;
    if (p.rangeStartAyah > newStartTotal) p.onSetRangeStartAyah(1);
    if (reapplyPresetForStart(n, nextStartAyah)) return;
    if (n > p.rangeEndSurah) {
      p.onSetRangeEndSurah(n);
      p.onSetRangeEndAyah(newStartTotal);
    } else if (n === p.rangeEndSurah && p.rangeStartAyah > p.rangeEndAyah) {
      p.onSetRangeEndAyah(p.rangeStartAyah);
    }
  };

  const handlePickEndSurah = (n: number) => {
    p.onSetRangeEndAtPreset('custom');
    p.onSetRangeEndSurah(n);
    const newEndTotal = ayahCountFor(n);
    if (p.rangeEndAyah > newEndTotal) p.onSetRangeEndAyah(newEndTotal);
    if (n === p.rangeStartSurah && p.rangeEndAyah < p.rangeStartAyah) {
      p.onSetRangeEndAyah(p.rangeStartAyah);
    }
  };

  const Stepper: React.FC<{
    value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string | undefined; disabled?: boolean | undefined;
  }> = ({ value, min, max, onChange, suffix, disabled }) => (
    <div className={cn("flex items-center gap-1", disabled && "opacity-40")}>
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-8 h-8 rounded-full border border-border/50 flex items-center justify-center text-foreground disabled:opacity-30"
        style={frosted}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="min-w-[42px] text-center text-sm font-semibold text-foreground tabular-nums">
        {suffix ? `${value}${suffix}` : value}
      </span>
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-8 h-8 rounded-full border border-border/50 flex items-center justify-center text-foreground disabled:opacity-30"
        style={frosted}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[220] flex flex-col animate-in fade-in duration-200"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      {/* App background carried through */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-center"
        style={{
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--background) / 0.6) 0%, hsl(var(--background) / 0.82) 60%, hsl(var(--background) / 0.9) 100%)',
        }}
      />

      <div
        className="relative flex flex-col h-full max-w-lg mx-auto w-full px-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
        }}
      >
        {/* Header — plain, no bg */}
        <div className="flex items-center justify-between py-2">
          <button
            onClick={p.onClose}
            className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-foreground hover:bg-card/40 transition-colors"
            aria-label="Close"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Range Player</div>
            <div className="text-foreground font-semibold text-[15px] leading-tight">
              {sameSurah
                ? `${surahNameFor(p.rangeStartSurah)}`
                : `${surahNameFor(p.rangeStartSurah)} → ${surahNameFor(p.rangeEndSurah)}`}
            </div>
          </div>
          <div className="w-9 h-9" />
        </div>

        {/* Content — no scroll */}
        <div className="flex-1 min-h-0 flex flex-col gap-3 mt-2">
          {/* From / To combined frosted card */}
          <div
            className="rounded-2xl border border-border/50 p-3 shadow-soft"
            style={frosted}
          >
            {/* From row */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground w-10">From</span>
              <button
                type="button"
                onClick={() => setStartPickerOpen(true)}
                className="flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-background/40 hover:bg-background/60 transition-colors"
              >
                <span className="text-sm font-semibold text-foreground truncate">
                  {p.rangeStartSurah}. {surahNameFor(p.rangeStartSurah)}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
              <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-full tabular-nums">
                {p.rangeStartAyah}/{startTotal}
              </span>
            </div>
            <div className="px-1 mt-2">
              <Slider
                value={[p.rangeStartAyah]}
                onValueChange={(v) => {
                  const next = v[0];
                  p.onSetRangeStartAyah(next!);
                  if (reapplyPresetForStart(p.rangeStartSurah, next!)) return;
                  if (sameSurah && next! > p.rangeEndAyah) p.onSetRangeEndAyah(next!);
                }}
                min={1} max={startTotal} step={1}
              />
            </div>

            <div className="my-3 h-px bg-border/40" />

            {/* To row */}
            <div className={cn("flex items-center justify-between gap-2", p.rangeEndAtPreset !== 'custom' && 'opacity-70')}>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground w-10">To</span>
              <button
                type="button"
                onClick={() => { p.onSetRangeEndAtPreset('custom'); setEndPickerOpen(true); }}
                className="flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-background/40 hover:bg-background/60 transition-colors"
              >
                <span className="text-sm font-semibold text-foreground truncate">
                  {p.rangeEndSurah}. {surahNameFor(p.rangeEndSurah)}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
              <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-full tabular-nums">
                {p.rangeEndAyah}/{endTotal}
              </span>
            </div>
            <div className="px-1 mt-2">
              <Slider
                value={[p.rangeEndAyah]}
                onValueChange={(v) => {
                  const next = v[0];
                  p.onSetRangeEndAtPreset('custom');
                  p.onSetRangeEndAyah(next!);
                  if (sameSurah && next! < p.rangeStartAyah) p.onSetRangeStartAyah(next!);
                }}
                min={1} max={endTotal} step={1}
              />
            </div>
          </div>

          {/* End-at presets */}
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { key: 'surah', label: 'Surah' },
              { key: 'juz', label: `Juz ${juzForAyah(p.rangeStartSurah, p.rangeStartAyah)}` },
              { key: 'quran', label: 'Quran' },
              { key: 'custom', label: 'Custom' },
            ] as { key: RangeEndAtPreset; label: string }[]).map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyEndAtPreset(preset.key)}
                className={cn(
                  'text-xs font-medium py-2 rounded-xl border transition-colors',
                  p.rangeEndAtPreset === preset.key
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'text-foreground border-border/50'
                )}
                style={p.rangeEndAtPreset === preset.key ? undefined : frosted}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Repeat controls — frosted card, compact */}
          <div className="rounded-2xl border border-border/50 shadow-soft divide-y divide-border/30" style={frosted}>
            <div className="flex items-center justify-between p-3">
              <div className="flex items-center gap-2">
                <Repeat1 className={cn("w-4 h-4", p.rangeRepeatCount > 1 ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Repeat Ayah</span>
              </div>
              <Stepper value={p.rangeRepeatCount} min={1} max={5} onChange={p.onSetRangeRepeatCount} suffix="x" />
            </div>
            <div className="flex items-center justify-between p-3">
              <div className="flex items-center gap-2">
                <Repeat className={cn("w-4 h-4", (p.rangeLoop || p.rangeLoopCount > 1) ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Repeat Range</span>
              </div>
              <Stepper value={p.rangeLoopCount} min={1} max={5} onChange={p.onSetRangeLoopCount} suffix="x" disabled={p.rangeLoop} />
            </div>
            <button
              type="button"
              onClick={() => p.onSetRangeLoop(!p.rangeLoop)}
              className="w-full flex items-center justify-between p-3 text-left"
            >
              <div className="flex items-center gap-2">
                <RotateCcw className={cn("w-4 h-4", p.rangeLoop ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Loop Forever</span>
              </div>
              <span
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  p.rangeLoop ? "bg-primary" : "bg-muted"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-background transition-transform",
                    p.rangeLoop ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </span>
            </button>
          </div>

          {/* Summary */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              {totalVerses} {totalVerses === 1 ? 'verse' : 'verses'}
              {p.rangeRepeatCount > 1 && ` • ${p.rangeRepeatCount}× each`}
              {!p.rangeLoop && p.rangeLoopCount > 1 && ` • ${p.rangeLoopCount}× range`}
              {p.rangeLoop && ' • looping ∞'}
            </p>
            {p.rangePlaybackActive && (
              <p className="mt-1 text-sm font-semibold text-primary">Now: Ayah {p.currentRangeAyah}</p>
            )}
          </div>
        </div>

        {/* Bottom action bar */}
        <div className="mt-3 flex items-center gap-2">
          {p.rangePlaybackActive && (
            <button
              type="button"
              onClick={p.onStop}
              className="h-12 w-12 rounded-2xl border border-border/50 flex items-center justify-center text-foreground shadow-soft"
              style={frosted}
              aria-label="Stop"
            >
              <Square className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            disabled={p.isLoading}
            onClick={() => {
              if (p.rangePlaybackActive) { p.isPlaying ? p.onPause() : p.onResume(); } else { p.onPlay(); }
            }}
            className="flex-1 h-12 rounded-2xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 shadow-soft disabled:opacity-60"
          >
            {p.isLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : p.rangePlaybackActive && p.isPlaying ? (
              <><Pause className="w-4 h-4" /> Pause</>
            ) : (
              <><Play className="w-4 h-4" /> {p.rangePlaybackActive ? 'Resume' : 'Play Range'}</>
            )}
          </button>
        </div>
      </div>

      <SurahPickerSheet
        open={startPickerOpen}
        onOpenChange={setStartPickerOpen}
        selectedSurah={p.rangeStartSurah}
        onSelect={handlePickStartSurah}
        title="Start Surah"
      />
      <SurahPickerSheet
        open={endPickerOpen}
        onOpenChange={setEndPickerOpen}
        selectedSurah={p.rangeEndSurah}
        minSurah={p.rangeStartSurah}
        onSelect={handlePickEndSurah}
        title="End Surah"
      />
    </div>
  );
};

export default MushafRangePanel;
