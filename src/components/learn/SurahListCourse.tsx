import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadCloudPlaylists, saveCloudPlaylists } from '@/lib/playlistCloud';
import { ArrowLeft, ArrowUp, ArrowDown, X, Plus, Play, Pause, SkipBack, SkipForward, Repeat, Search, Trash2, ListMusic, Check, Pencil, ChevronRight, ChevronLeft, ChevronDown, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { surahList, surahMap } from '@/data/surahs';
import { useAudio } from '@/context/AudioContext';
import { reciteAlong } from '@/lib/surahStreamPlayer';
import { requestWakeLock, releaseWakeLock } from '@/lib/wakeLock';
import ReciteAlongCard from './ReciteAlongCard';
import { cn } from '@/lib/utils';
import { PlaybackOptionsSheet } from '@/components/learn/PlaybackOptionsSheet';
import { buildPlanDays, useLessonPlans, type LessonPlan } from '@/hooks/useLessonPlan';
import { asLessonPlan, useLeagueLessonPlans } from '@/hooks/useLeagueLessonPlans';

/** Active plans + learned ranges from personal and league plans (one entry per surah). */
export function buildSmartLists(plans: LessonPlan[], override?: SmartList[]): SmartList[] {
  if (override) return override;
  const active = new Map<number, QueueItem>();
  const learned = new Map<number, QueueItem>();
  for (const p of plans) {
    const info = surahMap.get(p.surahNumber); if (!info) continue;
    const days = buildPlanDays(p);
    if (days.some(d => !d.completed)) active.set(p.surahNumber, { s: p.surahNumber, from: 1, to: info.numberOfAyahs });
    const done = days.filter(d => d.completed);
    if (done.length) {
      const to = Math.max(...done.map(d => d.to));
      const prev = learned.get(p.surahNumber);
      if (!prev || to > prev.to) learned.set(p.surahNumber, { s: p.surahNumber, from: 1, to });
    }
  }
  return [
    { id: 'smart-active', name: 'Active plans', hint: 'Start a lesson plan to fill this list', items: [...active.values()] },
    { id: 'smart-learned', name: 'Learned ranges', hint: 'Complete a plan day to fill this list', items: [...learned.values()] },
  ];
}

const PLAYLISTS_KEY = 'surah-list-playlists-v2';
const LOOP_KEY = 'surah-list-loop-v1';
const DELAY_KEY = 'surah-list-recite-delay-v1';
const HIDE_KEY = 'surah-list-recite-hidden-v1';
/** Index 0 = off; 1 = same length as the ayah; then extra seconds on top. */
const DELAY_STEPS = [0, 0, 1, 2, 3, 5, 10];
const END_KEY = 'surah-list-end-mode-v1';
type EndMode = 'loop' | 'next' | 'stop';
const END_MODES: { id: EndMode; title: string; desc: string }[] = [
  { id: 'loop', title: 'Loop surah', desc: 'Repeats the same surah until you stop it.' },
  { id: 'next', title: 'Next in playlist', desc: 'Moves on to the next surah when this one ends.' },
  { id: 'stop', title: 'Stop after surah', desc: 'Stops on the last ayah when the surah ends.' },
];

interface Playlist { id: string; name: string; surahs: number[] }
export interface QueueItem { s: number; from: number; to: number }
export interface SmartList { id: string; name: string; hint: string; items: QueueItem[] }
const toItems = (s: number[]): QueueItem[] => s.map(n => ({ s: n, from: 1, to: surahMap.get(n)?.numberOfAyahs ?? 1 }));

const load = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
};

/** The old auto-created starter list ("My list" with pre-picked surahs). */
const isSeedList = (p: Playlist) => p.name === 'My list' && p.surahs.join(',') === '82,85,72,1,90';

const initialPlaylists = (): Playlist[] => {
  const v2 = load<Playlist[] | null>(PLAYLISTS_KEY, null);
  if (v2) return v2.filter(p => !isSeedList(p));
  // Migrate older saved lists
  const old = load<{ name: string; surahs: number[] }[]>('surah-list-saved-v1', []);
  return old.map((l, i) => ({ id: `m${i}-${Date.now()}`, name: l.name, surahs: l.surahs }));
};

const SurahListCourse: React.FC<{ onClose: () => void; smart?: SmartList[] | undefined; title?: string | undefined }> = ({ onClose, smart: smartProp, title = 'Surah list' }) => {
  const { list: planList } = useLessonPlans();
  const { leaguePlans } = useLeagueLessonPlans();
  const smart = useMemo<SmartList[]>(() => buildSmartLists([...planList, ...leaguePlans.map(asLessonPlan)], smartProp), [smartProp, planList, leaguePlans]);
  const { startRangePlayback, stopRangePlayback, pauseAudio, resumePlayback, isPlaying, isLoading, rangePlayback, playAyah, stopAudio, skipNextAyah, skipPrevAyah, updateRangeRepeat } = useAudio();
  const [playlists, setPlaylists] = useState<Playlist[]>(initialPlaylists);
  const [loop, setLoop] = useState<boolean>(() => load(LOOP_KEY, true));
  const [openId, setOpenId] = useState<string | null>(null);
  const [listExpanded, setListExpanded] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [justAdded, setJustAdded] = useState<number | null>(null);

  const cloudReady = useRef(false);
  // Pull the cloud copy once; cloud wins, but a cloud-empty account gets the local lists uploaded.
  useEffect(() => {
    let cancelled = false;
    loadCloudPlaylists<Playlist>().then(cloud => {
      if (cancelled) return;
      if (Array.isArray(cloud)) setPlaylists(cloud.filter(p => !isSeedList(p)));
      else if (cloud === null) saveCloudPlaylists(playlists).catch(() => {});
      cloudReady.current = true;
    }).catch(() => { cloudReady.current = true; });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
    if (!cloudReady.current) return;
    const t = setTimeout(() => { saveCloudPlaylists(playlists).catch(() => {}); }, 800);
    return () => clearTimeout(t);
  }, [playlists]);
  useEffect(() => { localStorage.setItem(LOOP_KEY, JSON.stringify(loop)); }, [loop]);
  /** What happens when a surah finishes: loop it, advance in the playlist, or stop. */
  const [endMode, setEndMode] = useState<EndMode>(() => load<EndMode>(END_KEY, 'next'));
  useEffect(() => { localStorage.setItem(END_KEY, JSON.stringify(endMode)); }, [endMode]);
  const [delayIdx, setDelayIdx] = useState<number>(() => Math.min(DELAY_STEPS.length - 1, Math.max(0, load(DELAY_KEY, 0))));
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [hidden, setHidden] = useState<boolean>(() => load(HIDE_KEY, false));
  useEffect(() => { localStorage.setItem(HIDE_KEY, JSON.stringify(hidden)); }, [hidden]);
  const [turnUntil, setTurnUntil] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    localStorage.setItem(DELAY_KEY, JSON.stringify(delayIdx));
    // Recite-along runs inside the full-surah stream (one continuous file,
    // so phones never block the next ayah).
    reciteAlong.enabled = delayIdx > 0;
    reciteAlong.multiplier = 1;
    reciteAlong.extraSec = DELAY_STEPS[delayIdx]!;
    reciteAlong.onDelay = (on, until) => setTurnUntil(on && until ? until : null);
  }, [delayIdx]);
  useEffect(() => () => {
    reciteAlong.enabled = false; reciteAlong.onDelay = undefined;
    stopAudio(); releaseWakeLock();
  }, [stopAudio]);
  useEffect(() => {
    if (!turnUntil) return;
    const tick = () => setSecondsLeft(Math.max(0, (turnUntil - Date.now()) / 1000));
    tick();
    const t = window.setInterval(tick, 200);
    return () => window.clearInterval(t);
  }, [turnUntil]);

  const opened = playlists.find(p => p.id === openId) ?? null;
  const [openSmartId, setOpenSmartId] = useState<string | null>(null);
  const openSmart = smart.find(p => p.id === openSmartId) ?? null;
  const playingQueue: QueueItem[] = smart.find(p => p.id === playingId)?.items ?? toItems(playlists.find(p => p.id === playingId)?.surahs ?? []);

  const stateRef = useRef({ q: playingQueue, loop, activeIdx, endMode: 'next' as EndMode });
  stateRef.current = { q: playingQueue, loop, activeIdx, endMode };
  const lastRangeRef = useRef<typeof rangePlayback>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [cued, setCued] = useState(false);
  const playAt = (pid: string, items: QueueItem[], i: number) => {
    const it = items[i];
    const s = it && surahMap.get(it.s);
    if (!s) return;
    if (delayIdx > 0) requestWakeLock();
    setTurnUntil(null);
    setCued(false);
    setPlayingId(pid);
    setActiveIdx(i);
    lastRangeRef.current = null;
    startRangePlayback(s.number, it.from, s.number, it.to, endMode === 'loop', 1, 1);
  };
  /** Select a surah without playing; the learner presses Play to start. */
  const cueAt = (pid: string, i: number) => {
    lastRangeRef.current = null;
    stopAudio();
    setTurnUntil(null);
    setPlayingId(pid);
    setActiveIdx(i);
    setCued(true);
  };

  useEffect(() => {
    const prev = lastRangeRef.current;
    lastRangeRef.current = rangePlayback;
    const { q, loop: lp, activeIdx: idx, endMode: em } = stateRef.current;
    if (idx === null) return;
    if (rangePlayback && rangePlayback.surahNumber !== q[idx]?.s) {
      if (prev) setActiveIdx(null);
      return;
    }
    if (!rangePlayback && prev && prev.current >= prev.end && em === 'stop') {
      // Stay on this surah, cued at the start, ready to play again.
      setCued(true);
      return;
    }
    if (!rangePlayback && prev && prev.current >= prev.end) {
      let next = idx + 1;
      if (next >= q.length) { if (!lp) { setActiveIdx(null); return; } next = 0; }
      const it = q[next]; const s = it && surahMap.get(it.s);
      if (!s) return;
      setActiveIdx(next);
      startRangePlayback(s.number, it.from, s.number, it.to, false, 1, 1);
    } else if (!rangePlayback && prev) {
      setActiveIdx(null);
    }
  }, [rangePlayback, startRangePlayback]);

  const updateOpened = (fn: (s: number[]) => number[]) => {
    if (!opened) return;
    setPlaylists(ps => ps.map(p => p.id === opened.id ? { ...p, surahs: fn(p.surahs) } : p));
  };

  const togglePlay = () => {
    if (cued && !rangePlayback && activeIdx !== null && playingId) { playAt(playingId, playingQueue, activeIdx); return; }
    if (activeIdx !== null && playingId) {
      // During "your turn", play means "I'm done, continue".
      if (turnUntil) {
        // On the last ayah, play/pause pauses — it never jumps to the next surah.
        if (rangePlayback && rangePlayback.current >= rangePlayback.end) { pauseAudio(); setTurnUntil(null); return; }
        skipNextAyah(); if (!isPlaying) resumePlayback(); return;
      }
      if (isPlaying) pauseAudio(); else resumePlayback(); return;
    }
    if (openSmart) { if (openSmart.items.length) playAt(openSmart.id, openSmart.items, 0); return; }
    const target = opened ?? playlists[0];
    if (target?.surahs.length) playAt(target.id, toItems(target.surahs), 0);
    else if (smart[0]?.items.length) playAt(smart[0].id, smart[0].items, 0);
  };
  const skip = (d: number) => {
    if (!playingId || !playingQueue.length) return;
    const base = activeIdx ?? 0;
    playAt(playingId, playingQueue, (base + d + playingQueue.length) % playingQueue.length);
  };

  const isOpenedPlaying = opened && playingId === opened.id;
  const move = (i: number, d: number) => {
    if (!opened) return;
    const j = i + d; if (j < 0 || j >= opened.surahs.length) return;
    updateOpened(s => { const n = [...s]; [n[i], n[j]] = [n[j]!, n[i]!]; return n; });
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

  const active = activeIdx !== null ? surahMap.get(playingQueue[activeIdx]?.s ?? 0) : null;
  const totalAyahs = (s: number[]) => s.reduce((a, n) => a + (surahMap.get(n)?.numberOfAyahs ?? 0), 0);

  return (
    <div ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto scrollbar-none">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{
        backgroundImage: 'linear-gradient(hsl(var(--custom-background) / var(--app-background-overlay, 0)), hsl(var(--custom-background) / var(--app-background-overlay, 0))), var(--app-background-image)',
        backgroundColor: 'hsl(var(--custom-background))',
        backgroundSize: 'cover, var(--app-background-size, cover)',
        backgroundRepeat: 'no-repeat, var(--app-background-repeat, no-repeat)',
        backgroundPosition: 'center, center', transform: 'translateZ(0)',
      }} />
      <div className="max-w-lg mx-auto px-4 pt-4 pb-40">
        <div className="flex items-center gap-2 mb-5">
          <button onClick={() => (openSmart ? setOpenSmartId(null) : opened ? (setOpenId(null), setAdding(false)) : onClose())} aria-label="Back" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold truncate">{openSmart ? openSmart.name : opened ? opened.name : title}</h1>
            <p className="text-xs text-muted-foreground truncate">
              {openSmart ? `${openSmart.items.length} surahs` : opened ? `${opened.surahs.length} surahs · ${totalAyahs(opened.surahs)} ayahs` : 'Your surah playlists'}
            </p>
          </div>
          {opened && (
            <button onClick={() => renamePlaylist(opened)} aria-label="Rename" className="w-9 h-9 rounded-full flex items-center justify-center active:bg-muted/40">
              <Pencil className="w-4 h-4" />
            </button>
          )}
        </div>

        {openSmart && (
          <div className="card-frosted rounded-2xl border border-border/40 overflow-hidden divide-y divide-border/30 mb-3">
            {openSmart.items.length === 0 && <p className="p-4 text-sm text-muted-foreground text-center">{openSmart.hint}</p>}
            {openSmart.items.map((it, i) => {
              const s = surahMap.get(it.s); if (!s) return null;
              const on = playingId === openSmart.id && activeIdx === i;
              return (
                <button key={`${it.s}-${i}`} onClick={() => { cueAt(openSmart.id, i); requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })); }} className={cn('w-full flex items-center gap-3 p-3 text-left', on && 'bg-primary/10')}>
                  <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold tabular-nums shrink-0', on ? 'bg-primary text-primary-foreground' : 'bg-muted/40')}>{s.number}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{s.englishName}</p>
                    <p className="text-xs text-muted-foreground">Ayahs {it.from}–{it.to}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        )}

        {!opened && !openSmart && smart.length > 0 && (
          <div className="mb-5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-2 px-1">Smart playlists</p>
            <div className="space-y-2.5">
              {smart.map(p => {
                const on = playingId === p.id && activeIdx !== null;
                const empty = p.items.length === 0;
                return (
                  <div key={p.id} className={cn('card-frosted rounded-2xl border border-border/40 flex items-center gap-3 p-3', on && 'border-primary/50', empty && 'opacity-60')}>
                    <button disabled={empty} onClick={() => (on ? (isPlaying ? pauseAudio() : resumePlayback()) : playAt(p.id, p.items, 0))}
                      aria-label={`Play ${p.name}`}
                      className={cn('w-11 h-11 rounded-full flex items-center justify-center shrink-0', on ? 'bg-primary text-primary-foreground' : 'bg-primary/15 text-primary')}>
                      {on && isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                    </button>
                    <button onClick={() => setOpenSmartId(p.id)} className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{empty ? p.hint : p.items.map(it => `${surahMap.get(it.s)?.englishName ?? it.s}${it.from > 1 || it.to < (surahMap.get(it.s)?.numberOfAyahs ?? 0) ? ` ${it.from}–${it.to}` : ''}`).join(' · ')}</p>
                    </button>
                    <button onClick={() => setOpenSmartId(p.id)} aria-label="Open" className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mt-5 -mb-2 px-1">Your playlists</p>
          </div>
        )}
        {!opened && !openSmart && (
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
                    <button onClick={() => (on ? (isPlaying ? pauseAudio() : resumePlayback()) : p.surahs.length && playAt(p.id, toItems(p.surahs), 0))}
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

        {activeIdx !== null && (rangePlayback || cued) && playingQueue[activeIdx] && (
          <ReciteAlongCard surah={playingQueue[activeIdx].s} ayah={rangePlayback?.current ?? playingQueue[activeIdx].from} phase={turnUntil ? 'turn' : isPlaying ? 'listening' : 'idle'} secondsLeft={secondsLeft} hidden={hidden} onToggleHidden={() => setHidden(h => !h)} />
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
                    <button onClick={() => { setListExpanded(false); cueAt(opened.id, i); requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })); }} className="flex-1 min-w-0 flex items-center gap-3 text-left">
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
              <ListMusic className="w-3.5 h-3.5" /> {active.englishName}{rangePlayback ? ` · Ayah ${rangePlayback.current}` : ''}
            </p>
          )}
          <div className="pointer-events-auto mx-auto w-fit flex items-center gap-1 rounded-full border border-border/50 bg-card/50 backdrop-blur-xl shadow-lg px-2 py-2">
            <button onClick={() => setLoop(l => !l)} aria-label="Loop" className={cn('h-9 w-9 rounded-full flex items-center justify-center', loop ? 'text-primary bg-primary/15' : 'text-muted-foreground')}>
              <Repeat className="w-4 h-4" />
            </button>
            <button onClick={() => skip(-1)} aria-label="Previous surah" className="h-9 w-9 rounded-full flex items-center justify-center bg-muted/40"><SkipBack className="w-4 h-4" /></button>
            <button onClick={() => activeIdx !== null && skipPrevAyah()} disabled={activeIdx === null || !rangePlayback} aria-label="Previous ayah" className="h-9 w-9 rounded-full flex items-center justify-center disabled:opacity-40"><ChevronLeft className="w-5 h-5" /></button>
            <button onClick={togglePlay} aria-label="Play" className="h-12 w-12 mx-0.5 rounded-full flex items-center justify-center bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.5)]">
              {isLoading && activeIdx !== null ? <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : isPlaying && activeIdx !== null ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
            <button onClick={() => activeIdx !== null && skipNextAyah()} disabled={activeIdx === null || !rangePlayback} aria-label="Next ayah" className="h-9 w-9 rounded-full flex items-center justify-center disabled:opacity-40"><ChevronRight className="w-5 h-5" /></button>
            <button onClick={() => skip(1)} aria-label="Next surah" className="h-9 w-9 rounded-full flex items-center justify-center bg-muted/40"><SkipForward className="w-4 h-4" /></button>
            <button onClick={() => setOptionsOpen(true)} aria-label="Playback options" className={cn('h-9 min-w-9 px-1 rounded-full flex flex-col items-center justify-center leading-none', delayIdx > 0 ? 'text-primary bg-primary/15' : 'text-muted-foreground')}>
              <Timer className="w-4 h-4" />
              <span className="text-[9px] mt-0.5">{delayIdx === 0 ? 'Off' : delayIdx === 1 ? '1×' : `+${DELAY_STEPS[delayIdx]}s`}</span>
            </button>
          </div>
        </div>
      )}

      <PlaybackOptionsSheet
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        delayIdx={delayIdx}
        onDelay={setDelayIdx}
        reciteNote="Pauses after each ayah so you can recite it back."
        extra={
          <div className="space-y-2">
          <h3 className="font-semibold text-foreground text-sm">When the surah ends</h3>
          {END_MODES.map(m => (
            <button key={m.id} onClick={() => {
              setEndMode(m.id);
              if (rangePlayback) updateRangeRepeat(m.id === 'loop', 1, 1);
            }} className={cn('w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left border transition-colors', endMode === m.id ? 'border-primary/60 bg-primary/15' : 'border-border/30 bg-background/20')}>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground">{m.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{m.desc}</div>
              </div>
              {endMode === m.id && <Check className="w-5 h-5 text-primary shrink-0" />}
            </button>
          ))}
          {endMode === 'next' && <button onClick={() => setLoop(l => !l)} className={cn('w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left border transition-colors', loop ? 'border-primary/60 bg-primary/15' : 'border-border/30 bg-background/20')}>
            <Repeat className="w-4 h-4 text-primary" />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-foreground">Loop playlist</div>
              <div className="text-xs text-muted-foreground mt-0.5">Starts again from the first surah when the list ends.</div>
            </div>
            {loop && <Check className="w-5 h-5 text-primary shrink-0" />}
          </button>}
          </div>
        }
      />

      {adding && opened && (
        <div className="fixed inset-0 z-20 flex flex-col justify-end">
          <button aria-label="Close" className="absolute inset-0 bg-background/60 backdrop-blur-xs" onClick={() => setAdding(false)} />
          <div className="relative max-w-lg w-full mx-auto h-[75vh] flex flex-col rounded-t-3xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2 p-3 pb-2">
              <div className="flex-1 flex items-center gap-2 px-3 rounded-xl bg-background/40">
                <Search className="w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search surah" className="flex-1 bg-transparent py-2.5 text-sm outline-hidden" />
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
