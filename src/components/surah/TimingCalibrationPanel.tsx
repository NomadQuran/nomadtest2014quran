import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X, Play, Pause, Square, Flag, Undo2, Save, Trash2, Copy, ChevronRight, RotateCcw, Minimize2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import {
  formatMs, getCalibration, saveCalibration, deleteCalibration,
} from '@/lib/timingCalibration';
import { fetchChapterAudio, peekQuranComCache } from '@/lib/quranComTimings';

import TimingTransitionFocus, { AyahText } from './TimingTransitionFocus';

interface Props {
  surahNumber: number;
  numberOfAyahs: number;
  ayahTexts?: AyahText[];
  onClose: () => void;
}


const NUDGE_STEPS = [10, 25, 50, 100, 250, 500];
const END_KEY = '999';

const TimingCalibrationPanel: React.FC<Props> = ({ surahNumber, numberOfAyahs, ayahTexts, onClose }) => {
  const {
    isPlaying, isLoading, pauseAudio, resumePlayback, stopAudio,
    startRangePlayback, getPlaybackTime, seekToTime, rangePlayback, refreshTimings,
  } = useAudio();
  const { selectedReciter } = useQuran();
  const reciterId = selectedReciter.id;

  const [timings, setTimings] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState(false);
  const [step, setStep] = useState(50);
  const [cursor, setCursor] = useState(1);
  const [now, setNow] = useState(0);
  const [markHistory, setMarkHistory] = useState<string[]>([]);
  const [mode, setMode] = useState<'list' | 'focus'>('list');
  const listRef = useRef<HTMLDivElement>(null);


  // ── Load existing calibration or the current source timings as baseline
  const loadBaseline = useCallback(async () => {
    const cal = getCalibration(reciterId, surahNumber);
    if (cal && Object.keys(cal.timingsMs).length > 0) {
      setTimings({ ...cal.timingsMs });
      setDirty(false);
      return;
    }
    const chapter = peekQuranComCache(reciterId, surahNumber) || await fetchChapterAudio(reciterId, surahNumber);
    if (chapter) {
      const map: Record<string, number> = {};
      chapter.timestamps.forEach((t) => { map[String(t.ayahNumber)] = Math.round(t.from * 1000); });
      const last = chapter.timestamps[chapter.timestamps.length - 1];
      if (last) map[END_KEY] = Math.round(last.to * 1000);
      setTimings(map);
    } else {
      setTimings({});
    }
    setDirty(false);
  }, [reciterId, surahNumber]);

  useEffect(() => { void loadBaseline(); }, [loadBaseline]);

  // ── Live playback clock
  useEffect(() => {
    const id = window.setInterval(() => setNow(getPlaybackTime() * 1000), 80);
    return () => window.clearInterval(id);
  }, [getPlaybackTime]);

  const setTiming = useCallback((key: string, ms: number) => {
    setTimings((prev) => ({ ...prev, [key]: Math.max(0, Math.round(ms)) }));
    setDirty(true);
  }, []);

  /**
   * Markings are ENDS of ayahs. Ayah 1 always starts at 0, so the end of
   * ayah N is stored as the start of ayah N+1 (and the end of the last
   * ayah is stored under the special `999` key).
   */
  const keyForEndOf = useCallback(
    (ayah: number) => (ayah >= numberOfAyahs ? END_KEY : String(ayah + 1)),
    [numberOfAyahs]
  );

  // ── Mark: the currently playing position is the END of `cursor`
  const mark = useCallback(() => {
    const ms = Math.round(getPlaybackTime() * 1000);
    const key = keyForEndOf(cursor);
    setTiming(key, ms);
    setMarkHistory((h) => [...h, key]);
    setCursor((c) => Math.min(c + 1, numberOfAyahs));
    if (navigator.vibrate) navigator.vibrate(15);
  }, [cursor, numberOfAyahs, getPlaybackTime, setTiming, keyForEndOf]);

  const undoMark = useCallback(() => {
    setMarkHistory((h) => {
      if (h.length === 0) return h;
      const key = h[h.length - 1];
      setTimings((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setCursor(key === END_KEY ? numberOfAyahs : Math.max(1, parseInt(key, 10) - 1));
      setDirty(true);
      return h.slice(0, -1);
    });
  }, [numberOfAyahs]);

  const nudge = useCallback((key: string, delta: number) => {
    setTimings((prev) => ({ ...prev, [key]: Math.max(0, Math.round((prev[key] ?? 0) + delta)) }));
    setDirty(true);
  }, []);

  const startFromAyah = useCallback((ayah: number) => {
    startRangePlayback(surahNumber, ayah, surahNumber, numberOfAyahs, false, 1, 1);
  }, [startRangePlayback, surahNumber, numberOfAyahs]);

  const seekToAyahTiming = useCallback((key: string) => {
    const ms = timings[key];
    if (typeof ms !== 'number') return;
    seekToTime(ms / 1000);
  }, [timings, seekToTime]);

  const persist = useCallback(() => {
    // Ayah 1 always begins at the very start of the recitation.
    const payload = { ...timings, '1': 0 };
    saveCalibration(reciterId, surahNumber, payload);
    setTimings(payload);
    setDirty(false);
    refreshTimings();
    toast.success('Timings saved and applied');
  }, [reciterId, surahNumber, timings, refreshTimings]);

  const saveAndClose = useCallback(() => {
    persist();
    onClose();
  }, [persist, onClose]);

  const reset = useCallback(() => {
    deleteCalibration(reciterId, surahNumber);
    void loadBaseline();
    setMarkHistory([]);
    setCursor(1);
    toast.info('Calibration cleared');
  }, [reciterId, surahNumber, loadBaseline]);

  const copyJson = useCallback(async () => {
    const payload = {
      reciterId,
      surah: surahNumber,
      timingsMs: Object.fromEntries(
        Object.entries(timings).sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10))
      ),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      toast.success('JSON copied to clipboard');
    } catch {
      toast.error('Clipboard unavailable');
    }
  }, [reciterId, surahNumber, timings]);

  const rows = useMemo(() => {
    const out: { key: string; label: string; ayah: number }[] = [];
    for (let a = 1; a <= numberOfAyahs; a++) {
      out.push({
        key: a >= numberOfAyahs ? END_KEY : String(a + 1),
        label: a >= numberOfAyahs ? `End of ayah ${a} (surah end)` : `End of ayah ${a}`,
        ayah: a,
      });
    }
    return out;
  }, [numberOfAyahs]);

  // Keep the cursor row in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-row="${cursor}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [cursor]);

  const activeAyah = rangePlayback?.current;
  const missing = rows.filter((r) => typeof timings[r.key] !== 'number').length;
  const outOfOrder = useMemo(() => {
    const bad = new Set<string>();
    let prev = -1;
    for (const r of rows) {
      const v = timings[r.key];
      if (typeof v !== 'number') continue;
      if (v <= prev) bad.add(r.key);
      else prev = v;
    }
    return bad;
  }, [rows, timings]);

  return (
    <div className="fixed inset-0 z-[400] flex flex-col bg-background/80 backdrop-blur-xl">
      {/* Header */}
      <div className="shrink-0 border-b border-border/40 bg-card/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <Badge variant="destructive" className="text-[10px]">ADMIN</Badge>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">Timing Mode — Surah {surahNumber}</p>
            <p className="text-[11px] text-muted-foreground truncate">
              {selectedReciter.name} · {numberOfAyahs} ayahs · {missing} unset
            </p>
          </div>
          <Button
            variant="ghost" size="icon"
            onClick={onClose}
            aria-label="Close and return to surah"
            title="Close (return to surah)"
          >
            <Minimize2 className="w-5 h-5" />
          </Button>
        </div>

        {/* Mode tabs */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-muted/40 p-1">
          {(['list', 'focus'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'rounded-lg py-1.5 text-[11px] font-semibold transition-colors',
                mode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              )}
            >
              {m === 'list' ? 'Mark all ayahs' : 'Transition focus'}
            </button>
          ))}
        </div>

        {mode === 'list' && (
          <>
            {/* Clock + transport */}
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 rounded-xl bg-muted/40 px-3 py-2">
                <p className="font-mono text-xl tabular-nums leading-none">{formatMs(now)}</p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  playing ayah {activeAyah ?? '—'}
                </p>
              </div>
              <Button
                variant={isPlaying ? 'default' : 'outline'}
                size="icon"
                className="h-11 w-11 active:scale-95 transition-transform"
                disabled={isLoading}
                onClick={() => {
                  if (isPlaying) pauseAudio();
                  else if (rangePlayback) resumePlayback();
                  else startFromAyah(1);
                }}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </Button>
              <Button variant="ghost" size="icon" className="h-11 w-11" onClick={stopAudio}>
                <Square className="w-4 h-4" />
              </Button>
            </div>

            {/* Mark bar */}
            <div className="mt-2 flex items-center gap-2">
              <Button
                className="flex-1 h-12 text-base font-semibold active:scale-[0.98] transition-transform"
                onClick={mark}
              >
                <Flag className="w-5 h-5 mr-2" />
                Mark end of ayah {cursor}
              </Button>
              <Button variant="outline" size="icon" className="h-12 w-12" onClick={undoMark} disabled={markHistory.length === 0}>
                <Undo2 className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setCursor(1)}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </div>

            {/* Step selector */}
            <div className="mt-2 flex items-center gap-1 overflow-x-auto scrollbar-none">
              <span className="text-[10px] text-muted-foreground mr-1 shrink-0">Step</span>
              {NUDGE_STEPS.map((s) => (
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
          </>
        )}
      </div>

      {mode === 'focus' ? (
        <TimingTransitionFocus
          surahNumber={surahNumber}
          numberOfAyahs={numberOfAyahs}
          timings={timings}
          cursor={cursor}
          onCursorChange={setCursor}
          keyForEndOf={keyForEndOf}
          onNudge={nudge}
          onSetExact={setTiming}
          ayahTexts={ayahTexts}
        />
      ) : (
      /* Rows */
      <div ref={listRef} className="flex-1 overflow-y-auto scrollbar-none px-3 py-3 space-y-1.5">

        {rows.map((r) => {
          const v = timings[r.key];
          const isCursor = r.ayah === cursor;
          const isActive = activeAyah !== undefined && activeAyah === r.ayah;
          return (
            <div
              key={r.key}
              data-row={r.ayah}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors',
                isCursor ? 'border-primary/70 bg-primary/10' : 'border-border/40 bg-card/50',
                isActive && 'ring-1 ring-emerald-400/60'
              )}
            >
              <button
                type="button"
                className="w-[104px] shrink-0 text-left"
                onClick={() => setCursor(r.ayah)}
              >
                <p className="text-xs font-semibold truncate">{r.label}</p>
                <p className={cn(
                  'font-mono text-[11px] tabular-nums',
                  outOfOrder.has(r.key) ? 'text-destructive' : 'text-muted-foreground'
                )}>
                  {typeof v === 'number' ? formatMs(v) : '—'}
                </p>
              </button>

              <div className="flex items-center gap-1 ml-auto">
                <Button
                  variant="outline" size="icon" className="h-8 w-8 shrink-0 active:scale-95 transition-transform"
                  onClick={() => nudge(r.key, -step)}
                >
                  <span className="text-sm font-bold">−</span>
                </Button>
                <span className="w-[52px] text-center font-mono text-[10px] text-muted-foreground tabular-nums">
                  {typeof v === 'number' ? `${v}ms` : '—'}
                </span>
                <Button
                  variant="outline" size="icon" className="h-8 w-8 shrink-0 active:scale-95 transition-transform"
                  onClick={() => nudge(r.key, step)}
                >
                  <span className="text-sm font-bold">+</span>
                </Button>
                <Button
                  variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                  onClick={() => setTiming(r.key, getPlaybackTime() * 1000)}
                  aria-label="Set to current position"
                >
                  <Flag className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                  onClick={() => seekToAyahTiming(r.key)}
                  aria-label="Seek here"
                  disabled={typeof v !== 'number'}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      )}



      {/* Footer */}
      <div className="shrink-0 border-t border-border/40 bg-card/70 px-4 py-3 flex items-center gap-2">
        <Button className="flex-1" onClick={persist} disabled={!dirty}>
          <Save className="w-4 h-4 mr-1" /> {dirty ? 'Save' : 'Saved'}
        </Button>
        <Button variant="secondary" className="flex-1" onClick={saveAndClose}>
          <X className="w-4 h-4 mr-1" /> Save &amp; test
        </Button>
        <Button variant="outline" size="icon" onClick={copyJson} aria-label="Copy JSON">
          <Copy className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="icon" className="text-destructive" onClick={reset} aria-label="Clear calibration">
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default TimingCalibrationPanel;
