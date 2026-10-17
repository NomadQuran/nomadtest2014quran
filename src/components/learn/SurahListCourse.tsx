import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, X, Plus, Play, Pause, SkipBack, SkipForward, Repeat, Search, Trash2, ListMusic, Check, Pencil, ChevronRight, ChevronDown, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { surahList, surahMap } from '@/data/surahs';
import { useAudio } from '@/context/AudioContext';
import { reciteAlong } from '@/lib/surahStreamPlayer';
import { requestWakeLock, releaseWakeLock } from '@/lib/wakeLock';
import ReciteAlongCard from './ReciteAlongCard';
import { unlockKeepAlive, startKeepAlive, stopKeepAlive } from '@/lib/silentKeepAlive';
import { cn } from '@/lib/utils';

const PLAYLISTS_KEY = 'surah-list-playlists-v2';
const LOOP_KEY = 'surah-list-loop-v1';
const DELAY_KEY = 'surah-list-recite-delay-v1';
const HIDE_KEY = 'surah-list-recite-hidden-v1';
/** Index 0 = off; 1 = same length as the ayah; then extra seconds on top. */
const DELAY_STEPS = [0, 0, 1, 2, 3, 5, 10];

interface Playlist { id: string; name: string; surahs: number[] }

const load = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
};

const initialPlaylists = (): Playlist[] => {
  const v2 = load<Playlist[] | null>(PLAYLISTS_KEY, null);
  if (v2) return v2;
  // Migrate older saved lists
  const old = load<{ name: string; surahs: number[] }[]>('surah-list-saved-v1', []);
  const migrated = old.map((l, i) => ({ id: `m${i}-${Date.now()}`, name: l.name, surahs: l.surahs }));
  if (migrated.length) return migrated;
  const q = load<number[]>('surah-list-queue-v1', [82, 85, 72, 1, 90]);
  return q.length ? [{ id: `p${Date.now()}`, name: 'My list', surahs: q }] : [];
};

const SurahListCourse: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { startRangePlayback, stopRangePlayback, pauseAudio, resumePlayback, isPlaying, isLoading, rangePlayback, playAyah, stopAudio } = useAudio();
  const [playlists, setPlaylists] = useState<Playlist[]>(initialPlaylists);
  const [loop, setLoop] = useState<boolean>(() => load(LOOP_KEY, true));
  const [openId, setOpenId] = useState<string | null>(null);
  const [listExpanded, setListExpanded] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [justAdded, setJustAdded] = useState<number | null>(null);

  useEffect(() => { localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists)); }, [playlists]);
  useEffect(() => { localStorage.setItem(LOOP_KEY, JSON.stringify(loop)); }, [loop]);
  const [delayIdx, setDelayIdx] = useState<number>(() => Math.min(DELAY_STEPS.length - 1, Math.max(0, load(DELAY_KEY, 0))));
  const [hidden, setHidden] = useState<boolean>(() => load(HIDE_KEY, false));
  useEffect(() => { localStorage.setItem(HIDE_KEY, JSON.stringify(hidden)); }, [hidden]);
  useEffect(() => {
    localStorage.setItem(DELAY_KEY, JSON.stringify(delayIdx));
    // Recite-along now uses single-ayah files; the stream engine's delay stays off.
    reciteAlong.enabled = false;
  }, [delayIdx]);
  useEffect(() => () => { stopAudio(); releaseWakeLock(); stopKeepAlive(); }, [stopAudio]);

  // ---- Recite-along (single-ayah, screen on) ----
  const [rs, setRs] = useState<{ pid: string; idx: number; ayah: number } | null>(null);
  const [phase, setPhase] = useState<'listening' | 'turn' | 'idle'>('listening');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const startRef = useRef<number | null>(null);
  const userPausedRef = useRef(false);
  const turnEndRef = useRef(0);
  const pausedLeftRef = useRef<number | null>(null);
  const pausedPhaseRef = useRef<'listening' | 'turn'>('listening');

  const startRecite = (pid: string, surahs: number[], idx: number, ayah = 1) => {
    if (!surahMap.get(surahs[idx])) return;
    unlockKeepAlive();
    stopRangePlayback();
    setPlayingId(pid);
    setActiveIdx(idx);
    setRs({ pid, idx, ayah });
    setPhase('listening');
    userPausedRef.current = false;
    startRef.current = null;
    playAyah(surahs[idx], ayah).then(() => requestWakeLock());
  };

  const advanceRecite = (dir = 1) => {
    if (!rs) return;
    const q = playlists.find(p => p.id === rs.pid)?.surahs ?? [];
    const s = surahMap.get(q[rs.idx]);
    if (!s || !q.length) return;
    let { idx, ayah } = rs;
    ayah += dir;
    if (ayah > s.numberOfAyahs) {
      idx += 1; ayah = 1;
      if (idx >= q.length) { if (!loop) { setRs(null); setActiveIdx(null); releaseWakeLock(); return; } idx = 0; }
    } else if (ayah < 1) {
      idx = (idx - 1 + q.length) % q.length;
      ayah = surahMap.get(q[idx])?.numberOfAyahs ?? 1;
    }
    startRecite(rs.pid, q, idx, ayah);
  };
  const advanceRef = useRef(advanceRecite);
  advanceRef.current = advanceRecite;

  useEffect(() => {
    if (!rs || phase !== 'listening') return;
    if (isPlaying) { if (startRef.current === null) startRef.current = Date.now(); return; }
    if (isLoading || userPausedRef.current || startRef.current === null) return;
    const elapsed = (Date.now() - startRef.current) / 1000;
    startRef.current = null;
    turnEndRef.current = Date.now() + (elapsed + DELAY_STEPS[delayIdx]) * 1000;
    setSecondsLeft(elapsed + DELAY_STEPS[delayIdx]);
    setPhase('turn');
  }, [isPlaying, isLoading, rs, phase, delayIdx]);

  useEffect(() => {
    if (phase === 'turn') startKeepAlive(); else stopKeepAlive();
  }, [phase]);
  useEffect(() => { if (!rs) stopKeepAlive(); }, [rs]);

  useEffect(() => {
    if (phase !== 'turn') return;
    const t = window.setInterval(() => {
      const left = (turnEndRef.current - Date.now()) / 1000;
      setSecondsLeft(left);
      if (left <= 0) { window.clearInterval(t); advanceRef.current(1); }
    }, 200);
    return () => window.clearInterval(t);
  }, [phase]);

  const toggleRecite = () => {
    if (!rs) return;
    if (phase === 'idle') {
      unlockKeepAlive();
      userPausedRef.current = false;
      if (pausedPhaseRef.current === 'turn') {
        turnEndRef.current = Date.now() + (pausedLeftRef.current ?? 0) * 1000;
        setPhase('turn');
      } else { setPhase('listening'); resumePlayback(); }
      requestWakeLock();
      return;
    }
    userPausedRef.current = true;
    pausedPhaseRef.current = phase;
    pausedLeftRef.current = phase === 'turn' ? Math.max(0, (turnEndRef.current - Date.now()) / 1000) : null;
    if (phase === 'listening') pauseAudio();
    setPhase('idle');
  };

  const opened = playlists.find(p => p.id === openId) ?? null;
  const playingQueue = playlists.find(p => p.id === playingId)?.surahs ?? [];

  const stateRef = useRef({ q: playingQueue, loop, activeIdx });
  stateRef.current = { q: playingQueue, loop, activeIdx };
  const lastRangeRef = useRef<typeof rangePlayback>(null);

  const playAt = (pid: string, surahs: number[], i: number) => {
    const s = surahMap.get(surahs[i]);
    if (!s) return;
    if (delayIdx > 0) { startRecite(pid, surahs, i); return; }
    setRs(null);
    setPlayingId(pid);
    setActiveIdx(i);
    lastRangeRef.current = null;
    startRangePlayback(s.number, 1, s.number, s.numberOfAyahs, false, 1, 1);
  };

  useEffect(() => {
    const prev = lastRangeRef.current;
    lastRangeRef.current = rangePlayback;
    const { q, loop: lp, activeIdx: idx } = stateRef.current;
    if (idx === null) return;
    if (rangePlayback && rangePlayback.surahNumber !== q[idx]) {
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

  const updateOpened = (fn: (s: number[]) => number[]) => {
    if (!opened) return;
    setPlaylists(ps => ps.map(p => p.id === opened.id ? { ...p, surahs: fn(p.surahs) } : p));
  };

  const togglePlay = () => {
    if (rs) { toggleRecite(); return; }
    if (activeIdx !== null && playingId) { if (isPlaying) pauseAudio(); else resumePlayback(); return; }
    const target = opened ?? playlists[0];
    if (target?.surahs.length) playAt(target.id, target.surahs, 0);
  };
  const skip = (d: number) => {
    if (rs) { advanceRecite(d); return; }
    if (!playingId || !playingQueue.length) return;
    const base = activeIdx ?? 0;
    playAt(playingId, playingQueue, (base + d + playingQueue.length) % playingQueue.length);
  };

  const isOpenedPlaying = opened && playingId === opened.id;
  const move = (i: number, d: number) => {
    if (!opened) return;
    const j = i + d; if (j < 0 || j >= opened.surahs.length) return;
    updateOpened(s => { const n = [...s]; [n[i], n[j]] = [n[j], n[i]]; return n; });
    if (isOpenedPlaying) { if (activeIdx === i) setActiveIdx(j); else if (activeIdx === j) setActiveIdx(i); }
  };
  const remove = (i: number) => {
    if (isOpenedPlaying) {
      if (activeIdx === i) { stopRangePlayback(); setActiveIdx(null); }
      else if (activeIdx !== null && i < activeIdx) setActiveIdx(activeIdx - 1);
    }
    updateOpened(s => s.filter((_, k) => k !== i));
  };
  const addSurah = (n: number) => {
    updateOpened(s => [...s, n]);
    setJustAdded(n);
    window.setTimeout(() => setJustAdded(c => (c === n ? null : c)), 900);
  };

  const createPlaylist = () => {
    const name = window.prompt('Name your playlist')?.trim();
    if (!name) return;
    const p = { id: `p${Date.now()}`, name, surahs: [] };
    setPlaylists(ps => [...ps, p]);
    setOpenId(p.id);
    setListExpanded(true);
    setAdding(true);
  };
  const renamePlaylist = (p: Playlist) => {
    const name = window.prompt('Rename playlist', p.name)?.trim();
    if (name) setPlaylists(ps => ps.map(x => x.id === p.id ? { ...x, name } : x));
  };
  const deletePlaylist = (p: Playlist) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    if (playingId === p.id) { stopRangePlayback(); setActiveIdx(null); setPlayingId(null); }
    setPlaylists(ps => ps.filter(x => x.id !== p.id));
    if (openId === p.id) setOpenId(null);
  };

  const results = useMemo(() => {
    const t = search.toLowerCase().trim();
    if (!t) return surahList;
    return surahList.filter(s => s.englishName.toLowerCase().includes(t) || s.name.includes(search) || String(s.number) === t);
  }, [search]);

  const active = activeIdx !== null ? surahMap.get(playingQueue[activeIdx]) : null;
  const totalAyahs = (s: number[]) => s.reduce((a, n) => a + (surahMap.get(n)?.numberOfAyahs ?? 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto scrollbar-none">
      <div className="max-w-lg mx-auto px-4 pt-4 pb-40">
        <div className="flex items-center gap-2 mb-5">
          <button onClick={() => (opened ? (setOpenId(null), setAdding(false)) : onClose())} aria-label="Back" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold truncate">{opened ? opened.name : 'Surah list'}</h1>
            <p className="text-xs text-muted-foreground truncate">
              {opened ? `${opened.surahs.length} surahs · ${totalAyahs(opened.surahs)} ayahs` : 'Your surah playlists'}
            </p>
          </div>
          {opened && (
            <button onClick={() => renamePlaylist(opened)} aria-label="Rename" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
              <Pencil className="w-4 h-4" />
            </button>
          )}
        </div>

        {!opened && (
          <>
            <button onClick={createPlaylist} className="w-full card-frosted rounded-2xl border border-border/40 p-3.5 flex items-center justify-center gap-2 text-sm font-semibold mb-4">
              <Plus className="w-4 h-4" /> Create new playlist
            </button>
            {playlists.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No playlists yet</p>}
            <div className="space-y-2.5">
              {playlists.map(p => {
                const on = playingId === p.id && activeIdx !== null;
                return (
                  <div key={p.id} className={cn('card-frosted rounded-2xl border border-border/40 flex items-center gap-3 p-3', on && 'border-primary/50')}>
                    <button onClick={() => (on ? (rs ? toggleRecite() : isPlaying ? pauseAudio() : resumePlayback()) : p.surahs.length && playAt(p.id, p.surahs, 0))}
                      aria-label="Play playlist"
                      className={cn('w-11 h-11 rounded-full flex items-center justify-center shrink-0', on ? 'bg-primary text-primary-foreground' : 'bg-primary/15 text-primary')}>
                      {on && isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                    </button>
                      <button onClick={() => { setOpenId(p.id); setListExpanded(false); }} className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.surahs.length} surahs · {totalAyahs(p.surahs)} ayahs</p>
                    </button>
                    <button onClick={() => deletePlaylist(p)} aria-label="Delete" className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground"><Trash2 className="w-4 h-4" /></button>
                    <button onClick={() => { setOpenId(p.id); setListExpanded(false); }} aria-label="Open" className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {rs && surahMap.get(playingQueue[rs.idx]) && (
          <ReciteAlongCard surah={playingQueue[rs.idx]} ayah={rs.ayah} phase={phase} secondsLeft={secondsLeft} hidden={hidden} onToggleHidden={() => setHidden(h => !h)} />
        )}

        {opened && (
          <>
            <Button
              variant="ghost"
              aria-expanded={listExpanded}
              aria-controls="surah-playlist-items"
              onClick={() => setListExpanded(value => !value)}
              className="w-full h-auto min-h-14 card-frosted rounded-2xl border border-border/40 px-3 py-3 mb-3 justify-between"
            >
              <span className="flex items-center gap-3 min-w-0">
                <ListMusic className="shrink-0 text-primary" />
                <span className="text-left min-w-0">
                  <span className="block text-sm font-semibold">Surahs</span>
                  <span className="block text-xs text-muted-foreground">{opened.surahs.length} surahs · {totalAyahs(opened.surahs)} ayahs</span>
                </span>
              </span>
              <ChevronDown className={cn('transition-transform motion-reduce:transition-none', listExpanded && 'rotate-180')} />
            </Button>
            {listExpanded && (
            <div id="surah-playlist-items">
            <div className="card-frosted rounded-2xl border border-border/40 overflow-hidden divide-y divide-border/30 mb-3">
              {opened.surahs.length === 0 && <p className="p-4 text-sm text-muted-foreground text-center">Add surahs to start this playlist</p>}
              {opened.surahs.map((n, i) => {
                const s = surahMap.get(n); if (!s) return null;
                const on = isOpenedPlaying && activeIdx === i;
                return (
                  <div key={`${n}-${i}`} className={cn('flex items-center gap-2 p-3', on && 'bg-primary/10')}>
                    <button onClick={() => playAt(opened.id, opened.surahs, i)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                      <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold tabular-nums shrink-0', on ? 'bg-primary text-primary-foreground' : 'bg-muted/40')}>{s.number}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{s.englishName}</p>
                        <p className="text-xs text-muted-foreground">{s.numberOfAyahs} ayahs</p>
                      </div>
                    </button>
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === opened.surahs.length - 1} aria-label="Move down" className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                    <button onClick={() => remove(i)} aria-label="Remove" className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground"><X className="w-4 h-4" /></button>
                  </div>
                );
              })}
            </div>
            <button onClick={() => setAdding(true)} className="w-full card-frosted rounded-2xl border border-border/40 p-3 flex items-center justify-center gap-2 text-sm font-semibold">
              <Plus className="w-4 h-4" /> Add surahs
            </button>
            </div>
            )}
          </>
        )}
      </div>

      {!adding && (
        <div className="fixed bottom-0 inset-x-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
          {active && (
            <p className="text-center text-xs text-muted-foreground mb-2 flex items-center justify-center gap-1.5">
              <ListMusic className="w-3.5 h-3.5" /> {active.englishName}{rs ? ` · Ayah ${rs.ayah}` : rangePlayback ? ` · Ayah ${rangePlayback.current}` : ''}
            </p>
          )}
          <div className="pointer-events-auto mx-auto w-fit flex items-center gap-3 rounded-full border border-border/50 bg-card/50 backdrop-blur-xl shadow-lg px-3 py-2">
            <button onClick={() => setLoop(l => !l)} aria-label="Loop" className={cn('h-11 w-11 rounded-full flex items-center justify-center', loop ? 'text-primary bg-primary/15' : 'text-muted-foreground')}>
              <Repeat className="w-5 h-5" />
            </button>
            <button onClick={() => skip(-1)} aria-label="Previous surah" className="h-11 w-11 rounded-full flex items-center justify-center bg-muted/40"><SkipBack className="w-5 h-5" /></button>
            <button onClick={togglePlay} aria-label="Play" className="h-14 w-14 rounded-full flex items-center justify-center bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.5)]">
              {isLoading && activeIdx !== null ? <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : (rs ? phase !== 'idle' : isPlaying && activeIdx !== null) ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
            <button onClick={() => skip(1)} aria-label="Next surah" className="h-11 w-11 rounded-full flex items-center justify-center bg-muted/40"><SkipForward className="w-5 h-5" /></button>
            <button onClick={() => { setDelayIdx(i => (i + 1) % DELAY_STEPS.length); }} aria-label="Recite-along pause" className={cn('h-11 min-w-11 px-1 rounded-full flex flex-col items-center justify-center leading-none', delayIdx > 0 ? 'text-primary bg-primary/15' : 'text-muted-foreground')}>
              <Timer className="w-4 h-4" />
              <span className="text-[9px] mt-0.5">{delayIdx === 0 ? 'Off' : delayIdx === 1 ? '1×' : `+${DELAY_STEPS[delayIdx]}s`}</span>
            </button>
          </div>
        </div>
      )}

      {adding && opened && (
        <div className="fixed inset-0 z-20 flex flex-col justify-end">
          <button aria-label="Close" className="absolute inset-0 bg-background/60 backdrop-blur-sm" onClick={() => setAdding(false)} />
          <div className="relative max-w-lg w-full mx-auto h-[75vh] flex flex-col rounded-t-3xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2 p-3 pb-2">
              <div className="flex-1 flex items-center gap-2 px-3 rounded-xl bg-background/40">
                <Search className="w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search surah" className="flex-1 bg-transparent py-2.5 text-sm outline-none" />
              </div>
              <button onClick={() => setAdding(false)} className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">Done</button>
            </div>
            <p className="px-4 pb-2 text-xs text-muted-foreground">{opened.surahs.length} in playlist</p>
            <div className="flex-1 overflow-y-auto scrollbar-none overscroll-contain divide-y divide-border/30 px-2">
              {results.map(s => {
                const added = justAdded === s.number;
                const count = opened.surahs.filter(n => n === s.number).length;
                return (
                  <button key={s.number} onClick={() => addSurah(s.number)} className="w-full flex items-center gap-3 p-3 text-left active:bg-background/30">
                    <span className="w-7 text-xs text-muted-foreground tabular-nums">{s.number}</span>
                    <span className="flex-1 text-sm">{s.englishName}</span>
                    {count > 0 && <span className="text-[10px] text-muted-foreground">×{count}</span>}
                    {added ? <Check className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SurahListCourse;
