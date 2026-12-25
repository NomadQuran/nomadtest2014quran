import React, { useMemo, useState } from 'react';
import { ArrowLeft, Play, Pause, Square } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAudio } from '@/context/AudioContext';
import { surahMap } from '@/data/surahs';
import { getMushafType } from '@/lib/mushafCatalog';
import {
  AUDIO_REPEATS,
  AUDIO_SPEEDS,
  divisionAudioRange,
  normalizeAudioRange,
  pageAudioRange,
  type VerseRef,
} from '@/lib/mushafAudioRange';
import { juzForAyah } from '@/data/juzStarts';
import { hizbOfPage } from '@/data/pageHizb';

interface MushafPlayAudioPanelProps {
  page: number;
  onClose: () => void;
}

const ayahCountFor = (n: number) => surahMap.get(n)?.numberOfAyahs ?? 1;
const surahNameFor = (n: number) => surahMap.get(n)?.englishName ?? `Surah ${n}`;

const formatRef = (ref: VerseRef) => `${surahNameFor(ref.surah)} ${ref.surah}:${ref.ayah}`;

const MushafPlayAudioPanel: React.FC<MushafPlayAudioPanelProps> = ({ page, onClose }) => {
  const {
    startRangePlayback,
    stopRangePlayback,
    pauseAudio,
    resumePlayback,
    isPlaying,
    isLoading,
    rangePlayback,
    playbackRate,
    setPlaybackRate,
  } = useAudio();

  const initialRange = useMemo(() => pageAudioRange(page, getMushafType()), [page]);
  const [start, setStart] = useState<VerseRef>(initialRange.start);
  const [end, setEnd] = useState<VerseRef>(initialRange.end);
  const [repeatCount, setRepeatCount] = useState<number>(1);
  const [rangeRepeatCount, setRangeRepeatCount] = useState<number>(1);

  const normalized = normalizeAudioRange(start, end);
  const currentJuz = juzForAyah(normalized.start.surah, normalized.start.ayah);
  const currentHizb = hizbOfPage(page);

  const handlePlay = () => {
    const loop = rangeRepeatCount === Infinity;
    startRangePlayback(
      normalized.start.surah,
      normalized.start.ayah,
      normalized.end.surah,
      normalized.end.ayah,
      loop,
      repeatCount === Infinity ? 1 : repeatCount,
      loop ? 1 : rangeRepeatCount,
    );
    onClose();
  };

  const applyPreset = (kind: 'page' | 'juz' | 'hizb') => {
    const next =
      kind === 'page'
        ? pageAudioRange(page, getMushafType())
        : kind === 'juz'
          ? divisionAudioRange('juz', currentJuz)
          : divisionAudioRange('hizb', currentHizb);
    setStart(next.start);
    setEnd(next.end);
  };

  return (
    <div
      className="fixed inset-0 z-[230] flex flex-col bg-background/95 backdrop-blur-xl text-foreground overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-background/90 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          className="p-2 -ml-2 rounded-full hover:bg-muted/60 active:scale-95 transition"
          aria-label="Close play audio setup"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold truncate">Play Audio</h2>
          <p className="text-xs text-muted-foreground truncate">Page {page} · {formatRef(normalized.start)} – {formatRef(normalized.end)}</p>
        </div>
      </div>

      <div className="flex-1 w-full max-w-lg mx-auto px-4 py-5 space-y-6 pb-28">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quick Range</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => applyPreset('page')}
              className="rounded-xl border border-border/50 bg-card px-3 py-2.5 text-sm font-medium hover:border-primary/50 transition"
            >
              Page {page}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('hizb')}
              className="rounded-xl border border-border/50 bg-card px-3 py-2.5 text-sm font-medium hover:border-primary/50 transition"
            >
              Hizb {currentHizb}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('juz')}
              className="rounded-xl border border-border/50 bg-card px-3 py-2.5 text-sm font-medium hover:border-primary/50 transition"
            >
              Juz {currentJuz}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="rounded-xl border border-border/50 bg-card p-3 space-y-2 block">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Start</span>
            <select
              value={start.surah}
              onChange={(e) => {
                const surah = Number(e.target.value);
                setStart({ surah, ayah: 1 });
              }}
              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-2 text-sm"
            >
              {Array.from({ length: 114 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}. {surahNameFor(n)}
                </option>
              ))}
            </select>
            <select
              value={start.ayah}
              onChange={(e) => setStart((prev) => ({ ...prev, ayah: Number(e.target.value) }))}
              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-2 text-sm"
            >
              {Array.from({ length: ayahCountFor(start.surah) }, (_, i) => i + 1).map((a) => (
                <option key={a} value={a}>
                  Ayah {a}
                </option>
              ))}
            </select>
          </label>

          <label className="rounded-xl border border-border/50 bg-card p-3 space-y-2 block">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">End</span>
            <select
              value={end.surah}
              onChange={(e) => {
                const surah = Number(e.target.value);
                setEnd({ surah, ayah: ayahCountFor(surah) });
              }}
              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-2 text-sm"
            >
              {Array.from({ length: 114 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}. {surahNameFor(n)}
                </option>
              ))}
            </select>
            <select
              value={end.ayah}
              onChange={(e) => setEnd((prev) => ({ ...prev, ayah: Number(e.target.value) }))}
              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-2 text-sm"
            >
              {Array.from({ length: ayahCountFor(end.surah) }, (_, i) => i + 1).map((a) => (
                <option key={a} value={a}>
                  Ayah {a}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Repeat Each Ayah</p>
          <div className="grid grid-cols-4 gap-2">
            {AUDIO_REPEATS.filter((r) => r !== Infinity).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRepeatCount(value)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  repeatCount === value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/50 bg-card hover:border-primary/40',
                )}
              >
                {value}x
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Repeat Range</p>
          <div className="grid grid-cols-4 gap-2">
            {AUDIO_REPEATS.map((value) => (
              <button
                key={String(value)}
                type="button"
                onClick={() => setRangeRepeatCount(value)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  rangeRepeatCount === value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/50 bg-card hover:border-primary/40',
                )}
              >
                {value === Infinity ? 'Loop' : `${value}x`}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Playback Speed</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {AUDIO_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setPlaybackRate(speed)}
                className={cn(
                  'rounded-xl border px-2.5 py-2 text-sm font-medium transition',
                  playbackRate === speed
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/50 bg-card hover:border-primary/40',
                )}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handlePlay}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-3.5 text-sm font-semibold active:scale-[0.99] transition"
          >
            <Play className="h-4 w-4 fill-current" />
            {isLoading ? 'Loading...' : 'Play Range'}
          </button>

          {rangePlayback && (
            <>
              <button
                type="button"
                onClick={() => (isPlaying ? pauseAudio() : resumePlayback())}
                className="rounded-xl border border-border/60 bg-card px-4 py-3.5 hover:border-primary/40 transition"
                aria-label={isPlaying ? 'Pause' : 'Resume'}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={stopRangePlayback}
                className="rounded-xl border border-border/60 bg-card px-4 py-3.5 hover:border-destructive/50 transition"
                aria-label="Stop playback"
              >
                <Square className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default MushafPlayAudioPanel;
