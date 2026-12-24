import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { surahByNumber } from "./surahs";

export type VerseRef = { surah: number; ayah: number };
type Reading = { lastRead: VerseRef | null; saved: VerseRef[] };

const KEY = "nomad.reading.v1";

let state: Reading = { lastRead: null, saved: [] };
let touched = false;
let writeTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function isVerse(value: unknown): value is VerseRef {
  if (typeof value !== "object" || value === null) return false;
  const { surah, ayah } = value as { surah?: unknown; ayah?: unknown };
  if (typeof surah !== "number" || typeof ayah !== "number") return false;
  const info = surahByNumber(surah);
  return info !== undefined && Number.isInteger(ayah) && ayah >= 1 && ayah <= info.ayahs;
}

const same = (a: VerseRef, b: VerseRef) => a.surah === b.surah && a.ayah === b.ayah;

function write() {
  void AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
}

function commit(next: Reading, now: boolean) {
  state = next;
  touched = true;
  listeners.forEach((listener) => listener());
  if (writeTimer) clearTimeout(writeTimer);
  // A saved verse is written at once; the reading place moves many times a second while scrolling, so it waits
  // until the scrolling settles.
  if (now) write();
  else writeTimer = setTimeout(write, 400);
}

void AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const parsed = JSON.parse(raw) as { lastRead?: unknown; saved?: unknown };
    const stored: VerseRef[] = Array.isArray(parsed.saved) ? parsed.saved.filter(isVerse) : [];
    const lastRead = isVerse(parsed.lastRead) ? parsed.lastRead : null;
    // Anything done before the stored copy arrived stays on top of it.
    state = touched
      ? { lastRead: state.lastRead ?? lastRead, saved: [...state.saved, ...stored.filter((v) => !state.saved.some((s) => same(s, v)))] }
      : { lastRead, saved: stored };
    listeners.forEach((listener) => listener());
  })
  .catch(() => undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where the reader stopped and the verses they saved, kept on this phone. */
export function useReading(): Reading {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function setLastRead(verse: VerseRef) {
  if (!isVerse(verse) || (state.lastRead && same(state.lastRead, verse))) return;
  commit({ ...state, lastRead: verse }, false);
}

export function isSaved(saved: VerseRef[], verse: VerseRef): boolean {
  return saved.some((v) => same(v, verse));
}

/** Saves the verse, or removes it when it is already saved; returns whether it is saved afterwards. */
export function toggleSaved(verse: VerseRef): boolean {
  if (!isVerse(verse)) return false;
  const had = isSaved(state.saved, verse);
  commit({ ...state, saved: had ? state.saved.filter((v) => !same(v, verse)) : [...state.saved, verse] }, true);
  return !had;
}
