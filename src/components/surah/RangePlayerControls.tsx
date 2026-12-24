import React, { useState } from 'react';
import { Play, Pause, X, ChevronRight, Settings2, RotateCcw, Check, Repeat1, Repeat } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { surahMap } from '@/data/surahs';
import { findJuzEnd, juzForAyah } from '@/data/juzStarts';
import SurahPickerSheet from './SurahPickerSheet';

export type RangeEndAtPreset = 'custom' | 'surah' | 'juz' | 'quran';

interface RangePlayerControlsProps {
  /** Surah this page is rendering — used as a default and for the header label. */
  surahNumber: number;
  /** @deprecated kept for backward compat — ayah count is derived per picked surah. */
  totalAyahs?: number | undefined;

  rangeStartSurah: number;
  rangeStartAyah: number;
  rangeEndSurah: number;
  rangeEndAyah: number;
  rangeLoop: boolean;
  rangeRepeatCount: number;
  rangeLoopCount: number;
  rangeEndAtPreset: RangeEndAtPreset;
  showRangeControls: boolean;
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
  onToggleControls: () => void;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const ayahCountFor = (surahNumber: number): number =>
  surahMap.get(surahNumber)?.numberOfAyahs ?? 1;

const surahNameFor = (surahNumber: number): string =>
  surahMap.get(surahNumber)?.englishName ?? `Surah ${surahNumber}`;

const RangePlayerControls: React.FC<RangePlayerControlsProps> = ({
  rangeStartSurah,
  rangeStartAyah,
  rangeEndSurah,
  rangeEndAyah,
  rangeLoop,
  rangeRepeatCount,
  rangeLoopCount,
  rangeEndAtPreset,
  showRangeControls,
  rangePlaybackActive,
  isPlaying,
  isLoading,
  currentRangeAyah,
  onSetRangeStartSurah,
  onSetRangeStartAyah,
  onSetRangeEndSurah,
  onSetRangeEndAyah,
  onSetRangeLoop,
  onSetRangeRepeatCount,
  onSetRangeLoopCount,
  onSetRangeEndAtPreset,
  onToggleControls,
  onPlay,
  onPause,
  onResume,
  onStop,
}) => {
  const [startPickerOpen, setStartPickerOpen] = useState(false);
  const [endPickerOpen, setEndPickerOpen] = useState(false);

  const applyEndAtPreset = (preset: RangeEndAtPreset) => {
    onSetRangeEndAtPreset(preset);
    if (preset === 'surah') {
      onSetRangeEndSurah(rangeStartSurah);
      onSetRangeEndAyah(ayahCountFor(rangeStartSurah));
    } else if (preset === 'juz') {
      const end = findJuzEnd(rangeStartSurah, rangeStartAyah);
      onSetRangeEndSurah(end.surah);
      onSetRangeEndAyah(end.ayah);
    } else if (preset === 'quran') {
      onSetRangeEndSurah(114);
      onSetRangeEndAyah(ayahCountFor(114));
    }
    // 'custom' leaves values as-is
  };

  const startTotal = ayahCountFor(rangeStartSurah);
  const endTotal = ayahCountFor(rangeEndSurah);
  const sameSurah = rangeStartSurah === rangeEndSurah;
  const totalVerses = sameSurah
    ? Math.max(0, rangeEndAyah - rangeStartAyah + 1)
    : (() => {
        // Count: tail of start + full middle surahs + head of end
        let n = startTotal - rangeStartAyah + 1;
        for (let s = rangeStartSurah + 1; s < rangeEndSurah; s++) {
          n += ayahCountFor(s);
        }
        n += rangeEndAyah;
        return n;
      })();

  const summaryText = sameSurah
    ? `${surahNameFor(rangeStartSurah)} • Ayah ${rangeStartAyah} → ${rangeEndAyah}`
    : `${surahNameFor(rangeStartSurah)} ${rangeStartAyah} → ${surahNameFor(rangeEndSurah)} ${rangeEndAyah}`;

  // Selecting a new start surah past the current end surah should bump end
  // to keep the range valid. If an End-at preset is active, re-derive end.
  const reapplyPresetForStart = (startSurah: number, startAyah: number) => {
    if (rangeEndAtPreset === 'surah') {
      onSetRangeEndSurah(startSurah);
      onSetRangeEndAyah(ayahCountFor(startSurah));
      return true;
    }
    if (rangeEndAtPreset === 'juz') {
      const end = findJuzEnd(startSurah, startAyah);
      onSetRangeEndSurah(end.surah);
      onSetRangeEndAyah(end.ayah);
      return true;
    }
    if (rangeEndAtPreset === 'quran') {
      onSetRangeEndSurah(114);
      onSetRangeEndAyah(ayahCountFor(114));
      return true;
    }
    return false;
  };

  const handlePickStartSurah = (n: number) => {
    onSetRangeStartSurah(n);
    const newStartTotal = ayahCountFor(n);
    const nextStartAyah = rangeStartAyah > newStartTotal ? 1 : rangeStartAyah;
    if (rangeStartAyah > newStartTotal) onSetRangeStartAyah(1);
    if (reapplyPresetForStart(n, nextStartAyah)) return;
    if (n > rangeEndSurah) {
      onSetRangeEndSurah(n);
      onSetRangeEndAyah(newStartTotal);
    } else if (n === rangeEndSurah && rangeStartAyah > rangeEndAyah) {
      onSetRangeEndAyah(rangeStartAyah);
    }
  };

  const handlePickEndSurah = (n: number) => {
    onSetRangeEndAtPreset('custom');
    onSetRangeEndSurah(n);
    const newEndTotal = ayahCountFor(n);
    if (rangeEndAyah > newEndTotal) onSetRangeEndAyah(newEndTotal);
    if (n === rangeStartSurah && rangeEndAyah < rangeStartAyah) {
      onSetRangeEndAyah(rangeStartAyah);
    }
  };

  return (
    <div className="mt-5 pt-5" style={{ borderTop: '1px solid hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.2)' }}>
      {/* Toggle to show/hide range controls */}
      <div className="flex items-center justify-between">
        <button
          onClick={onToggleControls}
          className="flex-1 flex items-center justify-between transition-colors"
          style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.9)' }}
        >
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4" />
            <span className="text-sm font-medium">Range Player</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium px-2 py-1 truncate max-w-[160px]" style={{ color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))' }}>
              {sameSurah ? `Ayah ${rangeStartAyah} → ${rangeEndAyah}` : `${rangeStartSurah}:${rangeStartAyah} → ${rangeEndSurah}:${rangeEndAyah}`}
            </span>
            <ChevronRight className={cn("w-4 h-4 transition-transform", showRangeControls && "rotate-90")} />
          </div>
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onPlay(); }}
          className="ml-3 w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0"
          style={{
            backgroundColor: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)) / 0.2)',
            color: 'hsl(var(--custom-surah-header-text, var(--primary-foreground)))'
          }}
        >
          <Play className="w-4 h-4 ml-0.5" />
        </button>
      </div>

      {/* Collapsible range controls */}
      {showRangeControls && (
        <div className="mt-4 space-y-4 bg-card/95 backdrop-blur-xs rounded-xl p-4 -mx-2">
          {rangePlaybackActive && (
            <div className="bg-primary/10 rounded-xl p-3 text-center">
              <p className="text-xs text-muted-foreground">Now Playing</p>
              <p className="text-lg font-semibold text-primary">Ayah {currentRangeAyah}</p>
            </div>
          )}

          {/* ── START ────────────────────────────────────────────── */}
          <div className="space-y-3 bg-muted/30 rounded-xl p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">From</p>

            <button
              type="button"
              onClick={() => setStartPickerOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-background border border-border/50 hover:bg-muted/40 transition-colors"
            >
              <span className="text-sm text-muted-foreground">Start Surah</span>
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                {rangeStartSurah}. {surahNameFor(rangeStartSurah)}
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </span>
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground font-medium">Start Ayah</span>
                <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                  {rangeStartAyah} / {startTotal}
                </span>
              </div>
              <Slider
                value={[rangeStartAyah]}
                onValueChange={(v) => {
                  const next = v[0];
                  onSetRangeStartAyah(next!);
                  if (reapplyPresetForStart(rangeStartSurah, next!)) return;
                  if (sameSurah && next! > rangeEndAyah) onSetRangeEndAyah(next!);
                }}
                min={1} max={startTotal} step={1} className="py-2"
              />
            </div>
          </div>

          {/* ── END-AT PRESET ─────────────────────────────────────── */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End at</p>
            <div className="grid grid-cols-4 gap-1.5">
              {([
                { key: 'surah', label: 'Surah' },
                { key: 'juz',   label: `Juz ${juzForAyah(rangeStartSurah, rangeStartAyah)}` },
                { key: 'quran', label: 'Quran' },
                { key: 'custom',label: 'Custom' },
              ] as { key: RangeEndAtPreset; label: string }[]).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyEndAtPreset(p.key)}
                  className={cn(
                    'text-xs font-medium py-2 rounded-lg border transition-colors',
                    rangeEndAtPreset === p.key
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-foreground border-border/50 hover:bg-muted/40'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* ── END ──────────────────────────────────────────────── */}
          <div className={cn(
            'space-y-3 bg-muted/30 rounded-xl p-3 transition-opacity',
            rangeEndAtPreset !== 'custom' && 'opacity-60'
          )}>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">To</p>

            <button
              type="button"
              onClick={() => { onSetRangeEndAtPreset('custom'); setEndPickerOpen(true); }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-background border border-border/50 hover:bg-muted/40 transition-colors"
            >
              <span className="text-sm text-muted-foreground">End Surah</span>
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                {rangeEndSurah}. {surahNameFor(rangeEndSurah)}
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </span>
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground font-medium">End Ayah</span>
                <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                  {rangeEndAyah} / {endTotal}
                </span>
              </div>
              <Slider
                value={[rangeEndAyah]}
                onValueChange={(v) => {
                  const next = v[0];
                  onSetRangeEndAtPreset('custom');
                  onSetRangeEndAyah(next!);
                  if (sameSurah && next! < rangeStartAyah) onSetRangeStartAyah(next!);
                }}
                min={1} max={endTotal} step={1} className="py-2"
              />
            </div>
          </div>

          {/* Repeat Each Ayah */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat1 className={cn("w-4 h-4", rangeRepeatCount > 1 ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Repeat Each Ayah</span>
              </div>
              <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{rangeRepeatCount}x</span>
            </div>
            <Slider value={[rangeRepeatCount]} onValueChange={(value) => onSetRangeRepeatCount(value[0]!)} min={1} max={5} step={1} className="py-2" />
            <div className="flex justify-between text-xs text-muted-foreground px-1">
              <span>1x</span><span>2x</span><span>3x</span><span>4x</span><span>5x</span>
            </div>
          </div>

          {/* Repeat Whole Range */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat className={cn("w-4 h-4", rangeLoopCount > 1 ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm text-foreground font-medium">Repeat Whole Range</span>
              </div>
              <span className="text-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                {rangeLoop ? '∞' : `${rangeLoopCount}x`}
              </span>
            </div>
            <Slider
              value={[rangeLoopCount]}
              onValueChange={(value) => onSetRangeLoopCount(value[0]!)}
              disabled={rangeLoop}
              min={1} max={5} step={1} className="py-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground px-1">
              <span>1x</span><span>2x</span><span>3x</span><span>4x</span><span>5x</span>
            </div>
          </div>

          {/* Range summary */}
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <p className="text-sm text-muted-foreground">Selected Range</p>
            <p className="text-base font-semibold text-foreground">{summaryText}</p>
            <p className="text-xs text-muted-foreground">
              {totalVerses} {totalVerses === 1 ? 'verse' : 'verses'}
              {rangeRepeatCount > 1 && ` • ${rangeRepeatCount}x each`}
              {!rangeLoop && rangeLoopCount > 1 && ` • ${rangeLoopCount}x range`}
              {rangeLoop && ' • looping'}
            </p>
          </div>

          {/* Loop toggle */}
          <button
            type="button"
            onClick={() => onSetRangeLoop(!rangeLoop)}
            className={cn(
              "relative w-full flex items-center justify-center gap-3 p-4 rounded-xl border-2 transition-all",
              rangeLoop ? "bg-primary text-primary-foreground border-primary shadow-md" : "bg-muted/40 text-muted-foreground border-border/50"
            )}
          >
            {rangeLoop && <span className="absolute top-2 right-2 bg-primary-foreground/20 rounded-full p-0.5"><Check className="w-3.5 h-3.5" /></span>}
            <RotateCcw className="w-5 h-5" />
            <span className="text-sm font-semibold">Loop Range</span>
          </button>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            {rangePlaybackActive && (
              <Button variant="outline" size="sm" onClick={onStop} className="flex-1 bg-card text-foreground border-border">
                <X className="w-4 h-4 mr-1" /> Stop
              </Button>
            )}
            <Button
              variant={rangePlaybackActive && isPlaying ? "destructive" : "default"}
              size="sm"
              onClick={() => {
                if (rangePlaybackActive) { isPlaying ? onPause() : onResume(); } else { onPlay(); }
              }}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
              ) : rangePlaybackActive && isPlaying ? (
                <Pause className="w-4 h-4 mr-2" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              {rangePlaybackActive ? (isPlaying ? 'Pause' : 'Resume') : 'Play Range'}
            </Button>
          </div>
        </div>
      )}

      <SurahPickerSheet
        open={startPickerOpen}
        onOpenChange={setStartPickerOpen}
        selectedSurah={rangeStartSurah}
        onSelect={handlePickStartSurah}
        title="Start Surah"
      />
      <SurahPickerSheet
        open={endPickerOpen}
        onOpenChange={setEndPickerOpen}
        selectedSurah={rangeEndSurah}
        minSurah={rangeStartSurah}
        onSelect={handlePickEndSurah}
        title="End Surah"
      />
    </div>
  );
};

export default React.memo(RangePlayerControls);
