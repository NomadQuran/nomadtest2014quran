import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import type * as AudioModule from "expo-audio";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import {
  ayahAtIndex,
  DEFAULT_RECITER_ID,
  indexOfAyah,
  OPENING,
  queueFor,
  reciterById,
  stepAyah,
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
};
type Player = { now: NowPlaying | null; reciterId: string; available: boolean };

const RECITER_KEY = "nomad.reciter.v1";
const LOAD_LIMIT_MS = 15000;
const LOCK_SCREEN = { showNextTrack: true, showPreviousTrack: true, showSeekForward: false, showSeekBackward: false };

let state: Player = { now: null, reciterId: DEFAULT_RECITER_ID, available: Audio !== null };
const listeners = new Set<() => void>();

let playlist: AudioModule.AudioPlaylist | null = null;
let queue: Queue | null = null;
let subscriptions: { remove(): void }[] = [];
// The listener wants sound; false after a pause, so a slow status update never reads as "still loading".
let wanted = false;
// The place just asked for; status updates still reporting the old place are ignored until it is reached.
let awaited: number | null = null;
let loadTimer: ReturnType<typeof setTimeout> | undefined;
let modeSet = false;
let reciterChosen = false;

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

function metadata(surah: number, ayah: number) {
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
      // The recording never arrived, so there is nothing to pause.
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
  awaited = null;
  wanted = false;
}

function onStatus(status: AudioModule.AudioPlaylistStatus) {
  if (!state.now || !queue) return;
  if (awaited !== null && status.currentIndex !== awaited) return;
  awaited = null;
  if (status.didJustFinish && status.currentIndex >= status.trackCount - 1) {
    stop();
    return;
  }
  const ayah = ayahAtIndex(queue, status.currentIndex);
  const loading = wanted && !status.playing && (!status.isLoaded || status.isBuffering);
  watchLoading(loading);
  const changed = ayah !== state.now.ayah;
  if (changed || status.playing !== state.now.playing || loading !== state.now.loading) {
    setNow({ ayah, playing: status.playing, loading, ...(status.playing ? { failed: false } : null) });
  }
  if (changed) {
    try {
      playlist?.updateLockScreenMetadata(metadata(queue.surah, ayah));
    } catch {
      // The lock screen keeps the last verse it was told about.
    }
  }
}

/** Plays a surah from one verse to its end; pass `OPENING` to begin with the Bismillah. */
export function playFrom(surah: number, ayah: number) {
  if (!Audio) return;
  const reciterId = state.reciterId;
  if (!queue || !playlist || queue.surah !== surah || queue.reciterId !== reciterId) {
    close();
    const next = queueFor(surah, reciterId);
    if (!next) return;
    if (!modeSet) {
      modeSet = true;
      // Plays with the ringer off and with the screen locked, and takes over from other apps' sound.
      void Audio.setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: "doNotMix",
      }).catch(() => undefined);
    }
    queue = next;
    playlist = Audio.createAudioPlaylist({ sources: next.urls.map((uri) => ({ uri })), updateInterval: 500 });
    subscriptions = [playlist.addListener("playlistStatusUpdate", onStatus)];
  }
  const index = indexOfAyah(queue, ayah);
  const shown = ayahAtIndex(queue, index);
  wanted = true;
  awaited = index;
  set({ now: { surah, ayah: shown, playing: false, loading: true, failed: false } });
  watchLoading(true);
  try {
    if (playlist.currentIndex !== index) playlist.skipTo(index);
    else void playlist.seekTo(0).catch(() => undefined);
    playlist.play();
    playlist.setActiveForLockScreen(true, metadata(surah, shown), LOCK_SCREEN);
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
  if (now.failed) return playFrom(now.surah, now.ayah);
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
}

/** Moves one verse forward or back within the surah; at either end it stays where it is. */
export function skipVerse(by: 1 | -1) {
  const now = state.now;
  if (!now || !queue) return;
  const target = stepAyah(queue, now.ayah, by);
  if (target !== null) playFrom(now.surah, target);
  else if (by === -1) playFrom(now.surah, now.ayah);
}

/** Ends the recitation and takes it off the lock screen. */
export function stop() {
  close();
  set({ now: null });
}

/** Changes the voice; a recitation in progress carries on from the same verse in the new voice. */
export function chooseReciter(id: string) {
  const reciterId = reciterById(id).id;
  reciterChosen = true;
  if (reciterId === state.reciterId) return;
  const now = state.now;
  const resume = now !== null && (now.playing || now.loading);
  close();
  set({ reciterId, now: resume ? now : null });
  void AsyncStorage.setItem(RECITER_KEY, reciterId).catch(() => undefined);
  if (resume && now) playFrom(now.surah, now.ayah);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const read = () => state;

/** What is being recited, in whose voice, and whether this copy of the app can play sound at all. */
export function usePlayer(): Player {
  return useSyncExternalStore(subscribe, read, read);
}
