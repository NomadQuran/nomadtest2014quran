import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { surahByNumber } from "./surahs";

export type VerseRef = { surah: number; ayah: number };
/** A verse saved or removed on this phone that the account has not been told about yet. */
export type SavedChange = VerseRef & { saved: boolean };
type Reading = { lastRead: VerseRef | null; saved: VerseRef[] };
type Stored = Reading & {
  // The account the saved verses belong to; null while they have only ever lived on this phone.
  owner: string | null;
  pending: SavedChange[];
};

const KEY = "nomad.reading.v1";

let state: Stored = { lastRead: null, saved: [], owner: null, pending: [] };
let view: Reading = state;
let touched = false;
let writeTimer: ReturnType<typeof setTimeout> | undefined;
let pendingListener: (() => void) | null = null;
const listeners = new Set<() => void>();

function isVerse(value: unknown): value is VerseRef {
  if (typeof value !== "object" || value === null) return false;
  const { surah, ayah } = value as { surah?: unknown; ayah?: unknown };
  if (typeof surah !== "number" || typeof ayah !== "number") return false;
  const info = surahByNumber(surah);
  return info !== undefined && Number.isInteger(ayah) && ayah >= 1 && ayah <= info.ayahs;
}

function isChange(value: unknown): value is SavedChange {
  return isVerse(value) && typeof (value as { saved?: unknown }).saved === "boolean";
}

const same = (a: VerseRef, b: VerseRef) => a.surah === b.surah && a.ayah === b.ayah;

function write() {
  void AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
}

function commit(next: Stored, now: boolean) {
  if (next.lastRead !== state.lastRead || next.saved !== state.saved) view = { lastRead: next.lastRead, saved: next.saved };
  state = next;
  touched = true;
  listeners.forEach((listener) => listener());
  if (writeTimer) clearTimeout(writeTimer);
  // A saved verse is written at once; the reading place moves many times a second while scrolling, so it waits
  // until the scrolling settles.
  if (now) write();
  else writeTimer = setTimeout(write, 400);
}

/** Resolves once what this phone stored has been read, so account sync never starts from an empty list. */
export const readingReady: Promise<void> = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const parsed = JSON.parse(raw) as { lastRead?: unknown; saved?: unknown; owner?: unknown; pending?: unknown };
    const stored: VerseRef[] = Array.isArray(parsed.saved) ? parsed.saved.filter(isVerse) : [];
    const lastRead = isVerse(parsed.lastRead) ? parsed.lastRead : null;
    const owner = typeof parsed.owner === "string" ? parsed.owner : null;
    const pending: SavedChange[] = Array.isArray(parsed.pending) ? parsed.pending.filter(isChange) : [];
    // Anything done before the stored copy arrived stays on top of it.
    state = touched
      ? {
          lastRead: state.lastRead ?? lastRead,
          saved: [...state.saved, ...stored.filter((v) => !state.saved.some((s) => same(s, v)))],
          owner,
          pending: [...pending, ...state.pending],
        }
      : { lastRead, saved: stored, owner, pending };
    view = { lastRead: state.lastRead, saved: state.saved };
    listeners.forEach((listener) => listener());
  })
  .catch(() => undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where the reader stopped and the verses they saved. */
export function useReading(): Reading {
  return useSyncExternalStore(subscribe, () => view, () => view);
}

export function setLastRead(verse: VerseRef) {
  if (!isVerse(verse) || (state.lastRead && same(state.lastRead, verse))) return;
  commit({ ...state, lastRead: verse }, false);
}

export function isSaved(saved: VerseRef[], verse: VerseRef): boolean {
  return saved.some((v) => same(v, verse));
}

function withChange(saved: VerseRef[], change: SavedChange): VerseRef[] {
  const rest = saved.filter((v) => !same(v, change));
  return change.saved ? [...rest, { surah: change.surah, ayah: change.ayah }] : rest;
}

/** Saves the verse, or removes it when it is already saved; returns whether it is saved afterwards. */
export function toggleSaved(verse: VerseRef): boolean {
  if (!isVerse(verse)) return false;
  const change: SavedChange = { surah: verse.surah, ayah: verse.ayah, saved: !isSaved(state.saved, verse) };
  // Only an account's list has a second copy to tell; the latest change to a verse replaces an earlier one.
  const pending = state.owner ? [...state.pending.filter((p) => !same(p, change)), change] : state.pending;
  commit({ ...state, saved: withChange(state.saved, change), pending }, true);
  if (state.owner) pendingListener?.();
  return change.saved;
}

/** Called by account sync whenever a saved verse changes while the list belongs to an account. */
export function onPendingSaved(listener: (() => void) | null) {
  pendingListener = listener;
}

/**
 * Ties the saved verses to the signed-in account. Verses saved before any sign-in are queued to join the account;
 * a list that belonged to someone else is dropped so two people's verses never mix.
 */
export function adoptAccount(userId: string) {
  if (state.owner === userId) return;
  if (state.owner === null) {
    commit({ ...state, owner: userId, pending: state.saved.map((v) => ({ ...v, saved: true })) }, true);
  } else {
    commit({ ...state, owner: userId, saved: [], pending: [] }, true);
  }
}

/** On sign-out the account's verses leave this phone; they stay in the account. */
export function releaseAccount() {
  commit({ ...state, owner: null, saved: [], pending: [] }, true);
}

export function pendingSaved(): SavedChange[] {
  return state.pending;
}

/** Takes the account's list as the truth, keeping on top of it whatever changed here while it was being fetched. */
export function applyAccountSaved(userId: string, accountSaved: VerseRef[], sent: SavedChange[]) {
  if (state.owner !== userId) return;
  const pending = state.pending.filter((p) => !sent.includes(p));
  const saved = pending.reduce(withChange, accountSaved.filter(isVerse));
  commit({ ...state, saved, pending }, true);
}
