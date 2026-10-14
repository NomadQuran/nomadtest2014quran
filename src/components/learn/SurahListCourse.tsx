import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, X, Plus, Play, Pause, SkipBack, SkipForward, Repeat, Search, Save, Trash2, ListMusic } from 'lucide-react';
import { surahList, surahMap } from '@/data/surahs';
import { useAudio } from '@/context/AudioContext';
import { cn } from '@/lib/utils';

const QUEUE_KEY = 'surah-list-queue-v1';
const SAVED_KEY = 'surah-list-saved-v1';
const LOOP_KEY = 'surah-list-loop-v1';

interface SavedList { name: string; surahs: number[] }

const load = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
};

const SurahListCourse: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { startRangePlayback, stopRangePlayback, pauseAudio, resumePlayback, isPlaying, isLoading, rangePlayback } = useAudio();
  const [queue, setQueue] = useState<number[]>(() => load(QUEUE_KEY, [82, 85, 72, 1, 90]));
  const [saved, setSaved] = useState<SavedList[]>(() => load(SAVED_KEY, []));
  const [loop, setLoop] = useState<boolean>(() => load(LOOP_KEY, true));
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue)); }, [queue]);
  useEffect(() => { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); }, [saved]);
  useEffect(() => { localStorage.setItem(LOOP_KEY, JSON.stringify(loop)); }, [loop]);

  const stateRef = useRef({ queue, loop, activeIdx });
  stateRef.current = { queue, loop, activeIdx };
  const lastRangeRef = useRef<typeof rangePlayback>(null);

  const playIndex = (i: number) => {
    const s = surahMap.get(queue[i]);
    if (!s) return;
    setActiveIdx(i);
    lastRangeRef.current = null;
    startRangePlayback(s.number, 1, s.number, s.numberOfAyahs, false, 1, 1);
  };

  // Chain to next surah when the current one finishes naturally
  useEffect(() => {
    const prev = lastRangeRef.current;
    lastRangeRef.current = rangePlayback;
    const { queue: q, loop: lp, activeIdx: idx } = stateRef.current;
    if (idx === null) return;
    if (rangePlayback && rangePlayback.surahNumber !== q[idx]) {
      // Another range took over elsewhere
      if (prev) setActiveIdx(null);
      return;
    }
    if (!rangePlayback && prev && prev.current >= prev.end) {
      let next = idx + 1;
      if (next >= q.length) { if (!lp) { setActiveIdx(null); return; } next = 0; }
      const s = surahMap.get(q[next]);
      if (!s) return;
      setActiveIdx(next);
      startRangePlayback(s.number, 1, s.number, s.numberOfAyahs, false, 1, 1);
    } else if (!rangePlayback && prev) {
      setActiveIdx(null);
    }
  }, [rangePlayback, startRangePlayback]);

  const togglePlay = () => {
    if (activeIdx === null) { if (queue.length) playIndex(0); return; }
    if (isPlaying) pauseAudio(); else resumePlayback();
  };
  const skip = (d: number) => {
    if (!queue.length) return;
    const base = activeIdx ?? 0;
    playIndex((base + d + queue.length) % queue.length);
  };

  const move = (i: number, d: number) => setQueue(q => {
    const j = i + d; if (j < 0 || j >= q.length) return q;
    const n = [...q]; [n[i], n[j]] = [n[j], n[i]];
    if (activeIdx === i) setActiveIdx(j); else if (activeIdx === j) setActiveIdx(i);
    return n;
  });
  const remove = (i: number) => {
    if (activeIdx === i) { stopRangePlayback(); setActiveIdx(null); }
    else if (activeIdx !== null && i < activeIdx) setActiveIdx(activeIdx - 1);
    setQueue(q => q.filter((_, k) => k !== i));
  };

  const results = useMemo(() => {
    const t = search.toLowerCase().trim();
    if (!t) return surahList;
    return surahList.filter(s => s.englishName.toLowerCase().includes(t) || s.name.includes(search) || String(s.number) === t);
  }, [search]);

  const saveList = () => {
    const name = window.prompt('Name this list');
    if (!name?.trim() || !queue.length) return;
    setSaved(s => [...s.filter(x => x.name !== name.trim()), { name: name.trim(), surahs: queue }]);
  };

  const active = activeIdx !== null ? surahMap.get(queue[activeIdx]) : null;

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto scrollbar-none">
      <div className="max-w-lg mx-auto px-4 pt-4 pb-40">
        <div className="flex items-center gap-2 mb-4">
          <button onClick={onClose} aria-label="Back" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-semibold">Surah list</h1>
            <p className="text-xs text-muted-foreground">Plays in order, keeps going with the screen off</p>
          </div>
          <button onClick={saveList} aria-label="Save list" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
            <Save className="w-4 h-4" />
          </button>
        </div>

        {saved.length > 0 && (
          <div className="mb-4">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-2">Saved lists</p>
            <div className="flex flex-wrap gap-2">
              {saved.map(l => (
                <div key={l.name} className="card-frosted flex items-center gap-1 rounded-full border border-border/40 pl-3 pr-1 py-1">
                  <button onClick={() => { stopRangePlayback(); setActiveIdx(null); setQueue(l.surahs); }} className="text-xs font-medium">{l.name}</button>
                  <button onClick={() => setSaved(s => s.filter(x => x.name !== l.name))} aria-label="Delete" className="w-6 h-6 rounded-full flex items-center justify-center text-muted-foreground"><Trash2 className="w-3 h-3" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card-frosted rounded-2xl border border-border/40 overflow-hidden divide-y divide-border/30 mb-3">
          {queue.length === 0 && <p className="p-4 text-sm text-muted-foreground text-center">Add surahs to start your list</p>}
          {queue.map((n, i) => {
            const s = surahMap.get(n); if (!s) return null;
            const on = activeIdx === i;
            return (
              <div key={`${n}-${i}`} className={cn('flex items-center gap-3 p-3', on && 'bg-primary/10')}>
                <button onClick={() => playIndex(i)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                  <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold tabular-nums shrink-0', on ? 'bg-primary text-primary-foreground' : 'bg-muted/40')}>{s.number}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{s.englishName}</p>
                    <p className="text-xs text-muted-foreground">{s.numberOfAyahs} ayahs</p>
                  </div>
                  <span className="ml-auto font-arabic text-base">{s.name}</span>
                </button>
                <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                <button onClick={() => move(i, 1)} disabled={i === queue.length - 1} aria-label="Move down" className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                <button onClick={() => remove(i)} aria-label="Remove" className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground"><X className="w-4 h-4" /></button>
              </div>
            );
          })}
        </div>

        <button onClick={() => setAdding(a => !a)} className="w-full card-frosted rounded-2xl border border-border/40 p-3 flex items-center justify-center gap-2 text-sm font-semibold mb-3">
          <Plus className="w-4 h-4" /> Add surah
        </button>

        {adding && (
          <div className="card-frosted rounded-2xl border border-border/40 p-2">
            <div className="flex items-center gap-2 px-2 mb-2 rounded-xl bg-background/40">
              <Search className="w-4 h-4 text-muted-foreground" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search surah" className="flex-1 bg-transparent py-2 text-sm outline-none" />
            </div>
            <div className="max-h-72 overflow-y-auto scrollbar-none divide-y divide-border/30">
              {results.map(s => (
                <button key={s.number} onClick={() => setQueue(q => [...q, s.number])} className="w-full flex items-center gap-3 p-2.5 text-left active:bg-background/30">
                  <span className="w-7 text-xs text-muted-foreground tabular-nums">{s.number}</span>
                  <span className="flex-1 text-sm">{s.englishName}</span>
                  <Plus className="w-4 h-4 text-primary" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 inset-x-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
        {active && (
          <p className="text-center text-xs text-muted-foreground mb-2 flex items-center justify-center gap-1.5">
            <ListMusic className="w-3.5 h-3.5" /> {active.englishName}{rangePlayback ? ` · Ayah ${rangePlayback.current}` : ''}
          </p>
        )}
        <div className="pointer-events-auto mx-auto w-fit flex items-center gap-3 rounded-full border border-border/50 bg-card/50 backdrop-blur-xl shadow-lg px-3 py-2">
          <button onClick={() => setLoop(l => !l)} aria-label="Loop" className={cn('h-11 w-11 rounded-full flex items-center justify-center', loop ? 'text-primary bg-primary/15' : 'text-muted-foreground')}>
            <Repeat className="w-5 h-5" />
          </button>
          <button onClick={() => skip(-1)} aria-label="Previous surah" className="h-11 w-11 rounded-full flex items-center justify-center bg-muted/40"><SkipBack className="w-5 h-5" /></button>
          <button onClick={togglePlay} disabled={!queue.length} aria-label="Play" className="h-14 w-14 rounded-full flex items-center justify-center bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.5)] disabled:opacity-40">
            {isLoading && activeIdx !== null ? <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : isPlaying && activeIdx !== null ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>
          <button onClick={() => skip(1)} aria-label="Next surah" className="h-11 w-11 rounded-full flex items-center justify-center bg-muted/40"><SkipForward className="w-5 h-5" /></button>
          <span className="h-11 w-11" />
        </div>
      </div>
    </div>
  );
};

export default SurahListCourse;
