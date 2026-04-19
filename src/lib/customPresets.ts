/**
 * User-defined preset storage for the unified color theme and the Learn-card theme.
 *
 * Two independent collections, both persisted to localStorage:
 *  - main:  full CustomTheme objects (saved from the main color editor)
 *  - learn: full LearnTheme objects (saved from the Learn-card editor)
 *
 * Each entry has a stable id (timestamp), a user-supplied name, and the snapshot.
 */
import type { LearnTheme } from './learnTheme';

export interface MainCustomPreset<T = unknown> {
  id: string;
  name: string;
  createdAt: number;
  theme: T;
}

const MAIN_KEY = 'user-color-presets';
const LEARN_KEY = 'user-learn-presets';

function read<T>(key: string): MainCustomPreset<T>[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, list: MainCustomPreset<T>[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(list));
}

export function loadMainPresets<T = unknown>(): MainCustomPreset<T>[] {
  return read<T>(MAIN_KEY);
}

export function saveMainPreset<T = unknown>(name: string, theme: T): MainCustomPreset<T>[] {
  const trimmed = name.trim().slice(0, 32);
  if (!trimmed) return loadMainPresets<T>();
  const list = loadMainPresets<T>();
  const entry: MainCustomPreset<T> = {
    id: `cp_${Date.now()}`,
    name: trimmed,
    createdAt: Date.now(),
    theme,
  };
  const next = [entry, ...list].slice(0, 30);
  write(MAIN_KEY, next);
  return next;
}

export function deleteMainPreset(id: string): MainCustomPreset[] {
  const next = loadMainPresets().filter((p) => p.id !== id);
  write(MAIN_KEY, next);
  return next;
}

export function loadLearnPresets(): MainCustomPreset<LearnTheme>[] {
  return read<LearnTheme>(LEARN_KEY);
}

export function saveLearnPreset(name: string, theme: LearnTheme): MainCustomPreset<LearnTheme>[] {
  const trimmed = name.trim().slice(0, 32);
  if (!trimmed) return loadLearnPresets();
  const list = loadLearnPresets();
  const entry: MainCustomPreset<LearnTheme> = {
    id: `lp_${Date.now()}`,
    name: trimmed,
    createdAt: Date.now(),
    theme,
  };
  const next = [entry, ...list].slice(0, 30);
  write(LEARN_KEY, next);
  return next;
}

export function deleteLearnPreset(id: string): MainCustomPreset<LearnTheme>[] {
  const next = loadLearnPresets().filter((p) => p.id !== id);
  write(LEARN_KEY, next);
  return next;
}
