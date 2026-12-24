import React, { useEffect, useRef, useState } from 'react';
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useAudio } from '@/context/AudioContext';
import { findUmalLesson, UMAL_LESSONS } from '@/data/umalTafsir';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Play, Pause, RotateCcw, RotateCw, SkipBack, SkipForward, Loader2 } from 'lucide-react';
import { surahMap } from '@/data/surahs';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  ayahNumber: number;
}

const RATES = [0.75, 1, 1.25, 1.5, 2];
const surahName = (n: number) => surahMap.get(n)?.englishName ?? `Surah ${n}`;
const fmt = (s: number) => {
  if (!isFinite(s)) s = 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
};

/** Somali audio Tafsir by Sheikh Maxamed Cabdi Umal for the lesson covering this ayah. */
const UmalTafsirSheet: React.FC<Props> = ({ open, onOpenChange, surahNumber, ayahNumber }) => {
  const { stopAudio, stopRangePlayback } = useAudio();
  const ref = useRef<HTMLAudioElement>(null);
  const matchedLesson = findUmalLesson(surahNumber, ayahNumber);
  const [selectedNumber, setSelectedNumber] = useState(matchedLesson?.lesson ?? 1);
  const lesson = UMAL_LESSONS.find(item => item.lesson === selectedNumber);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    if (!open) ref.current?.pause();
  }, [open]);

  useEffect(() => { setTime(0); setDuration(0); setPlaying(false); }, [lesson?.url]);

  const handlePlay = () => {
    // Keep a single voice: stop the recitation while the Tafsir plays.
    try { stopRangePlayback(); stopAudio(); } catch { /* noop */ }
  };

  const toggle = () => {
    const a = ref.current; if (!a) return;
    if (a.paused) { setBuffering(true); a.play().catch(() => setBuffering(false)); } else a.pause();
  };
  const seek = (d: number) => {
    const a = ref.current; if (!a) return;
    a.currentTime = Math.min(Math.max(0, a.currentTime + d), duration || a.currentTime + d);
    setTime(a.currentTime);
  };
  const changeLesson = (d: number) => setSelectedNumber(n => Math.min(UMAL_LESSONS.length, Math.max(1, n + d)));

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-card/70 backdrop-blur-xl border-border/40">
        <div className="mx-auto w-full max-w-md px-5 pb-8 pt-3">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Tafsiir Af-Soomaali</p>
          <DrawerTitle className="mt-1 text-lg font-semibold text-foreground">Sheekh Maxamed Cabdi Umal</DrawerTitle>
          <DrawerDescription className="mt-1 text-sm text-muted-foreground">
            {surahName(surahNumber)} · Ayah {ayahNumber}
          </DrawerDescription>
          {!matchedLesson && (
            <p className="mt-3 text-sm text-muted-foreground">The source’s ayah labels are unconfirmed here. All 250 casharro are available below.</p>
          )}
          <div className="mt-4">
            <Select value={String(selectedNumber)} onValueChange={value => setSelectedNumber(Number(value))}>
              <SelectTrigger aria-label="Choose Tafsir lesson" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {UMAL_LESSONS.map(item => (
                  <SelectItem key={item.lesson} value={String(item.lesson)}>
                    Cashar {item.lesson} · {surahName(item.surah)} {item.ayah}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {lesson ? (
            <div className="mt-5 rounded-2xl border border-border/40 bg-background/30 p-4">
              <p className="text-sm text-foreground">
                Cashar {lesson.lesson} — {surahName(lesson.surah)} {lesson.ayah} – {surahName(lesson.endSurah)} {lesson.endAyah}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Source-labelled passage · full recording</p>
              <audio
                ref={ref}
                key={lesson.url}
                src={lesson.url}
                preload="metadata"
                onPlay={() => { handlePlay(); setPlaying(true); }}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onWaiting={() => setBuffering(true)}
                onPlaying={() => setBuffering(false)}
                onCanPlay={() => setBuffering(false)}
                onLoadedMetadata={e => { setDuration(e.currentTarget.duration || 0); e.currentTarget.playbackRate = rate; }}
                onTimeUpdate={e => { if (!scrubbing) setTime(e.currentTarget.currentTime); }}
                className="hidden"
              />
              <div className="mt-5">
                <Slider
                  aria-label="Seek"
                  min={0}
                  max={Math.max(duration, 1)}
                  step={1}
                  value={[time]}
                  onValueChange={([v]) => { setScrubbing(true); setTime(v!); }}
                  onValueCommit={([v]) => { if (ref.current) ref.current.currentTime = v!; setScrubbing(false); }}
                  className="py-3"
                />
                <div className="mt-1 flex justify-between text-xs tabular-nums text-muted-foreground">
                  <span>{fmt(time)}</span>
                  <span>-{fmt(Math.max(0, duration - time))}</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <button aria-label="Previous lesson" disabled={selectedNumber <= 1} onClick={() => changeLesson(-1)} className="h-11 w-11 flex items-center justify-center rounded-full text-foreground disabled:opacity-30">
                  <SkipBack className="h-5 w-5" />
                </button>
                <button aria-label="Back 15 seconds" onClick={() => seek(-15)} className="h-12 w-12 flex items-center justify-center rounded-full text-foreground">
                  <RotateCcw className="h-6 w-6" /><span className="sr-only">15</span>
                </button>
                <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="h-16 w-16 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                  {buffering && playing ? <Loader2 className="h-7 w-7 animate-spin" /> : playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current ml-1" />}
                </button>
                <button aria-label="Forward 15 seconds" onClick={() => seek(15)} className="h-12 w-12 flex items-center justify-center rounded-full text-foreground">
                  <RotateCw className="h-6 w-6" />
                </button>
                <button aria-label="Next lesson" disabled={selectedNumber >= UMAL_LESSONS.length} onClick={() => changeLesson(1)} className="h-11 w-11 flex items-center justify-center rounded-full text-foreground disabled:opacity-30">
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 flex justify-center gap-1">
                {RATES.map(r => (
                  <button key={r} onClick={() => { setRate(r); if (ref.current) ref.current.playbackRate = r; }}
                    className={`rounded-full px-3 py-1 text-xs ${rate === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
                    {r}x
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">No Somali Tafsir lesson is available for this ayah yet.</p>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default UmalTafsirSheet;
