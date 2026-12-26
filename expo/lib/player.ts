import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import type * as AudioModule from "expo-audio";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { normalizeAudioRange, type AudioRange } from "./mushaf-data";
import {
  ayahAtIndex,
  DEFAULT_RECITER_ID,
  indexOfAyah,
  OPENING,
  queueFor,
  reciterById,
  stepAyah,
  verseUrl,
  type Queue,
} from "./recitation";
import { surahByNumber } from "./surahs";

// An installed app built before audio was added has no sound module; loading it there would close the app.
const Audio: typeof AudioModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;

export type NowPlaying = {
  surah: number;
  /** `OPENING` (0) while the Bismillah before verse 1 is recited. */
  ayah: number;
  playing: boolean;
  /** Asked to play and still fetching the recording. */
  loading: boolean;
  /** The recording didn't arrive; playing again retries it. */
  failed: boolean;
  /** Non-null while streaming an external recording (e.g., Sheikh Umal Somali Tafsir). */
  externalTitle?: string;
  externalSubtitle?: string;
  externalUrl?: string;
};

export type RangeConfig = {
  start: AudioRange["start"];
  end: AudioRange["end"];
  ayahRepeat: number;
  rangeRepeat: number;
  loop: boolean;
  label?: string;
};

export type RangeState = {
  config: RangeConfig;
  currentCycle: number;
  currentAyahPass: number;
};

type ExpandedTrack = {
  surah: number;
  ayah: number;
  url: string;
  pass: number;
};

type Player = {
  now: NowPlaying | null;
  reciterId: string;
  speed: number;
  available: boolean;
  rangeState: RangeState | null;
};

const RECITER_KEY = "nomad.reciter.v1";
const SPEED_KEY = "nomad.speed.v1";
const LOAD_LIMIT_MS = 15000;
const MAX_EXPANDED_TRACKS = 600;
const LOCK_SCREEN = { showNextTrack: true, showPreviousTrack: true, showSeekForward: false, showSeekBackward: false };

let state: Player = { now: null, reciterId: DEFAULT_RECITER_ID, speed: 1, available: Audio !== null, rangeState: null };
const listeners = new Set<() => void>();

let playlist: AudioModule.AudioPlaylist | null = null;
let queue: Queue | null = null;
let rangeTracks: ExpandedTrack[] | null = null;
let activeExternal: { url: string; title: string; subtitle: string } | null = null;
let subscriptions: { remove(): void }[] = [];
let wanted = false;
let awaited: number | null = null;
let loadTimer: ReturnType<typeof setTimeout> | undefined;
let modeSet = false;
let reciterChosen = false;
let speedChosen = false;

function set(next: Partial<Player>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function setNow(next: Partial<NowPlaying>) {
  if (state.now) set({ now: { ...state.now, ...next } });
}

void AsyncStorage.getItem(RECITER_KEY)
  .then((stored) => {
    if (stored && !reciterChosen) set({ reciterId: reciterById(stored).id });
  })
  .catch(() => undefined);

void AsyncStorage.getItem(SPEED_KEY)
  .then((stored) => {
    if (!stored || speedChosen) return;
    const rate = Number(stored);
    if (Number.isFinite(rate) && rate >= 0.5 && rate <= 2) set({ speed: rate });
  })
  .catch(() => undefined);

function ensureAudioMode() {
  if (!Audio || modeSet) return;
  modeSet = true;
  void Audio.setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: "doNotMix",
  }).catch(() => undefined);
}

function applySpeedToPlaylist() {
  if (!playlist) return;
  try {
    const p = playlist as unknown as { setPlaybackRate?: (rate: number) => void; playbackRate?: number };
    if (typeof p.setPlaybackRate === "function") p.setPlaybackRate(state.speed);
    else if ("playbackRate" in p) p.playbackRate = state.speed;
  } catch {
    // Some native versions ignore dynamic rate changes while unloaded.
  }
}

function metadata(surah: number, ayah: number) {
  if (activeExternal) {
    return {
      title: activeExternal.title,
      artist: activeExternal.subtitle,
      albumTitle: "Nomad Quran",
    };
  }
  const info = surahByNumber(surah);
  return {
    title: info ? (ayah === OPENING ? `${info.name}, opening` : `${info.name}, verse ${ayah}`) : "Quran",
    artist: reciterById(state.reciterId).name,
    albumTitle: "Nomad Quran",
  };
}

function clearLoadTimer() {
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = undefined;
}

function watchLoading(loading: boolean) {
  if (!loading) return clearLoadTimer();
  if (loadTimer) return;
  loadTimer = setTimeout(() => {
    loadTimer = undefined;
    wanted = false;
    try {
      playlist?.pause();
    } catch {
      // Nothing to pause.
    }
    setNow({ playing: false, loading: false, failed: true });
  }, LOAD_LIMIT_MS);
}

function close() {
  clearLoadTimer();
  subscriptions.forEach((subscription) => subscription.remove());
  subscriptions = [];
  try {
    playlist?.clearLockScreenControls();
    playlist?.destroy();
  } catch {
    // Already released.
  }
  playlist = null;
  queue = null;
  rangeTracks = null;
  activeExternal = null;
  awaited = null;
  wanted = false;
}

function buildRangeTracks(config: RangeConfig, reciterId: string): ExpandedTrack[] {
  const norm = normalizeAudioRange(config.start, config.end);
  const reciter = reciterById(reciterId);
  const ayahRepeat = Math.max(1, Math.min(3, Math.round(config.ayahRepeat)));
  const tracks: ExpandedTrack[] = [];

  for (let s = norm.start.surah; s <= norm.end.surah; s++) {
    const info = surahByNumber(s);
    if (!info) continue;
    const fromAyah = s === norm.start.surah ? norm.start.ayah : 1;
    const toAyah = s === norm.end.surah ? norm.end.ayah : info.ayahs;
    for (let a = fromAyah; a <= toAyah; a++) {
      const url = verseUrl(reciter, s, a);
      for (let pass = 1; pass <= ayahRepeat; pass++) {
        tracks.push({ surah: s, ayah: a, url, pass });
        if (tracks.length >= MAX_EXPANDED_TRACKS) return tracks;
      }
    }
  }
  return tracks;
}

function onStatus(status: AudioModule.AudioPlaylistStatus) {
  if (!state.now) return;
  if (awaited !== null && status.currentIndex !== awaited) return;
  awaited = null;

  if (status.didJustFinish && status.currentIndex >= status.trackCount - 1) {
    if (rangeTracks && state.rangeState) {
      const { config, currentCycle } = state.rangeState;
      const shouldRepeat = config.loop || currentCycle < Math.max(1, config.rangeRepeat);
      if (shouldRepeat && playlist) {
        const nextCycle = currentCycle + 1;
        const first = rangeTracks[0]!;
        wanted = true;
        awaited = 0;
        set({
          rangeState: { config, currentCycle: nextCycle, currentAyahPass: first.pass },
          now: { surah: first.surah, ayah: first.ayah, playing: false, loading: true, failed: false },
        });
        watchLoading(true);
        try {
          playlist.skipTo(0);
          playlist.play();
          applySpeedToPlaylist();
          playlist.updateLockScreenMetadata(metadata(first.surah, first.ayah));
          return;
        } catch {
          // Fall through to stop on unexpected failure.
        }
      }
    }
    stop();
    return;
  }

  const loading = wanted && !status.playing && (!status.isLoaded || status.isBuffering);
  watchLoading(loading);

  if (activeExternal) {
    if (status.playing !== state.now.playing || loading !== state.now.loading) {
      setNow({ playing: status.playing, loading, ...(status.playing ? { failed: false } : null) });
    }
    return;
  }

  if (rangeTracks && state.rangeState) {
    const track = rangeTracks[Math.max(0, Math.min(rangeTracks.length - 1, status.currentIndex))];
    if (!track) return;
    const changed = track.surah !== state.now.surah || track.ayah !== state.now.ayah;
    const passChanged = track.pass !== state.rangeState.currentAyahPass;
    if (changed || passChanged || status.playing !== state.now.playing || loading !== state.now.loading) {
      set({
        rangeState: passChanged ? { ...state.rangeState, currentAyahPass: track.pass } : state.rangeState,
        now: {
          ...state.now,
          surah: track.surah,
          ayah: track.ayah,
          playing: status.playing,
          loading,
          ...(status.playing ? { failed: false } : null),
        },
      });
    }
    if (changed) {
      try {
        playlist?.updateLockScreenMetadata(metadata(track.surah, track.ayah));
      } catch {
        // Keep last metadata.
      }
    }
    return;
  }

  if (!queue) return;
  const ayah = ayahAtIndex(queue, status.currentIndex);
  const changed = ayah !== state.now.ayah;
  if (changed || status.playing !== state.now.playing || loading !== state.now.loading) {
    setNow({ ayah, playing: status.playing, loading, ...(status.playing ? { failed: false } : null) });
  }
  if (changed) {
    try {
      playlist?.updateLockScreenMetadata(metadata(queue.surah, ayah));
    } catch {
      // Keep last metadata.
    }
  }
}

/** Plays a surah from one verse to its end; pass `OPENING` to begin with the Bismillah. */
export function playFrom(surah: number, ayah: number) {
  if (!Audio) return;
  const reciterId = state.reciterId;
  if (activeExternal || rangeTracks || !queue || !playlist || queue.surah !== surah || queue.reciterId !== reciterId) {
    close();
    const next = queueFor(surah, reciterId);
    if (!next) return;
    ensureAudioMode();
    queue = next;
    playlist = Audio.createAudioPlaylist({ sources: next.urls.map((uri) => ({ uri })), updateInterval: 500 });
    subscriptions = [playlist.addListener("playlistStatusUpdate", onStatus)];
  }
  const index = indexOfAyah(queue, ayah);
  const shown = ayahAtIndex(queue, index);
  wanted = true;
  awaited = index;
  set({
    rangeState: null,
    now: { surah, ayah: shown, playing: false, loading: true, failed: false },
  });
  watchLoading(true);
  try {
    if (playlist.currentIndex !== index) playlist.skipTo(index);
    else void playlist.seekTo(0).catch(() => undefined);
    playlist.play();
    applySpeedToPlaylist();
    playlist.setActiveForLockScreen(true, metadata(surah, shown), LOCK_SCREEN);
  } catch {
    clearLoadTimer();
    wanted = false;
    setNow({ loading: false, failed: true });
  }
}

/** Plays a bounded verse range (cross-surah supported) with per-ayah repeat, range repeat, or loop. */
export function startRange(config: RangeConfig) {
  if (!Audio) return;
  const normalized = normalizeAudioRange(config.start, config.end);
  const safeConfig: RangeConfig = {
    ...config,
    start: normalized.start,
    end: normalized.end,
    ayahRepeat: Math.max(1, Math.min(3, Math.round(config.ayahRepeat))),
    rangeRepeat: Math.max(1, Math.min(10, Math.round(config.rangeRepeat))),
  };
  const tracks = buildRangeTracks(safeConfig, state.reciterId);
  if (tracks.length === 0) return;

  close();
  ensureAudioMode();
  rangeTracks = tracks;
  playlist = Audio.createAudioPlaylist({ sources: tracks.map((t) => ({ uri: t.url })), updateInterval: 500 });
  subscriptions = [playlist.addListener("playlistStatusUpdate", onStatus)];

  const first = tracks[0]!;
  wanted = true;
  awaited = 0;
  set({
    rangeState: { config: safeConfig, currentCycle: 1, currentAyahPass: first.pass },
    now: { surah: first.surah, ayah: first.ayah, playing: false, loading: true, failed: false },
  });
  watchLoading(true);
  try {
    playlist.play();
    applySpeedToPlaylist();
    playlist.setActiveForLockScreen(true, metadata(first.surah, first.ayah), LOCK_SCREEN);
  } catch {
    clearLoadTimer();
    wanted = false;
    setNow({ loading: false, failed: true });
  }
}

export function stopRange() {
  if (state.rangeState) stop();
}

/** Streams an external audio URL (e.g., Sheikh Umal Somali Tafsir) through the shared player. */
export function playAudioUrl(url: string, title: string, subtitle: string) {
  if (!Audio) return;
  if (activeExternal && activeExternal.url === url && playlist) {
    togglePlayback();
    return;
  }
  close();
  ensureAudioMode();
  activeExternal = { url, title, subtitle };
  playlist = Audio.createAudioPlaylist({ sources: [{ uri: url }], updateInterval: 500 });
  subscriptions = [playlist.addListener("playlistStatusUpdate", onStatus)];

  wanted = true;
  awaited = 0;
  set({
    rangeState: null,
    now: {
      surah: 0,
      ayah: 0,
      playing: false,
      loading: true,
      failed: false,
      externalTitle: title,
      externalSubtitle: subtitle,
      externalUrl: url,
    },
  });
  watchLoading(true);
  try {
    playlist.play();
    applySpeedToPlaylist();
    playlist.setActiveForLockScreen(true, metadata(0, 0), {
      showNextTrack: false,
      showPreviousTrack: false,
      showSeekForward: true,
      showSeekBackward: true,
    });
  } catch {
    clearLoadTimer();
    wanted = false;
    setNow({ loading: false, failed: true });
  }
}

/** Pauses, resumes, or tries again after a recording failed to arrive. */
export function togglePlayback() {
  const now = state.now;
  if (!now || !playlist) return;
  if (now.failed) {
    if (now.externalUrl) {
      return playAudioUrl(now.externalUrl, now.externalTitle ?? "Audio", now.externalSubtitle ?? "");
    }
    if (state.rangeState) return startRange(state.rangeState.config);
    return playFrom(now.surah, now.ayah);
  }
  if (now.playing || now.loading) {
    wanted = false;
    clearLoadTimer();
    playlist.pause();
    setNow({ playing: false, loading: false });
    return;
  }
  wanted = true;
  setNow({ loading: true });
  watchLoading(true);
  playlist.play();
  applySpeedToPlaylist();
}

/** Moves one verse forward or back within the active queue or range. */
export function skipVerse(by: 1 | -1) {
  const now = state.now;
  if (!now || !playlist || activeExternal) return;

  if (rangeTracks) {
    const idx = Math.max(0, Math.min(rangeTracks.length - 1, (playlist.currentIndex ?? 0) + by));
    const target = rangeTracks[idx];
    if (!target) return;
    wanted = true;
    awaited = idx;
    set({
      rangeState: state.rangeState ? { ...state.rangeState, currentAyahPass: target.pass } : null,
      now: { ...now, surah: target.surah, ayah: target.ayah, playing: false, loading: true, failed: false },
    });
    watchLoading(true);
    try {
      playlist.skipTo(idx);
      playlist.play();
      applySpeedToPlaylist();
    } catch {
      clearLoadTimer();
      wanted = false;
      setNow({ loading: false, failed: true });
    }
    return;
  }

  if (!queue) return;
  const target = stepAyah(queue, now.ayah, by);
  if (target !== null) playFrom(now.surah, target);
  else if (by === -1) playFrom(now.surah, now.ayah);
}

/** Sets playback speed (0.5x to 1.75x) and persists it. */
export function setPlaybackSpeed(rate: number) {
  const safe = Math.min(1.75, Math.max(0.5, Number(rate) || 1));
  speedChosen = true;
  set({ speed: safe });
  applySpeedToPlaylist();
  void AsyncStorage.setItem(SPEED_KEY, String(safe)).catch(() => undefined);
}

/** Ends playback and clears lock screen controls. */
export function stop() {
  close();
  set({ now: null, rangeState: null });
}

/** Changes the voice; a recitation in progress carries on from the same verse or range in the new voice. */
export function chooseReciter(id: string) {
  const reciterId = reciterById(id).id;
  reciterChosen = true;
  if (reciterId === state.reciterId) return;
  const now = state.now;
  const range = state.rangeState?.config ?? null;
  const resume = now !== null && !now.externalUrl && (now.playing || now.loading);
  close();
  set({ reciterId, now: resume ? now : null, rangeState: null });
  void AsyncStorage.setItem(RECITER_KEY, reciterId).catch(() => undefined);
  if (resume && now) {
    if (range) startRange(range);
    else playFrom(now.surah, now.ayah);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const read = () => state;

/** What is playing, in whose voice, range loop status, speed, and native audio availability. */
export function usePlayer(): Player {
  return useSyncExternalStore(subscribe, read, read);
}
