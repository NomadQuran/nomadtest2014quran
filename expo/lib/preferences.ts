import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export type AppColorMode = "dark" | "light" | "system";
export type MushafPaperMode = "white" | "sepia" | "dark";
export type MushafEditionId = "madani_1421" | "madani_1405";

export type PageBookmark = {
  edition: MushafEditionId;
  page: number;
  timestamp: number;
};

export type ReaderPreferences = {
  colorMode: AppColorMode;
  mushafPaper: MushafPaperMode;
  mushafEdition: MushafEditionId;
  showTajweed: boolean;
  translationId: string;
  showTranslation: boolean;
  showTransliteration: boolean;
  showWordByWord: boolean;
  arabicFontScale: number;
  translationFontScale: number;
  lastMushafPage: number;
  pageBookmarks: PageBookmark[];
};

const STORAGE_KEY = "nomad.reader_prefs.v1";

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  colorMode: "dark",
  mushafPaper: "sepia",
  mushafEdition: "madani_1421",
  showTajweed: true,
  translationId: "eng-mustafakhattaba",
  showTranslation: true,
  showTransliteration: false,
  showWordByWord: false,
  arabicFontScale: 1,
  translationFontScale: 1,
  lastMushafPage: 1,
  pageBookmarks: [],
};

let state: ReaderPreferences = { ...DEFAULT_PREFERENCES };
let touched = false;
const listeners = new Set<() => void>();

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isPageBookmark(value: unknown): value is PageBookmark {
  if (typeof value !== "object" || value === null) return false;
  const b = value as Record<string, unknown>;
  return (
    (b.edition === "madani_1421" || b.edition === "madani_1405") &&
    typeof b.page === "number" &&
    Number.isInteger(b.page) &&
    b.page >= 1 &&
    b.page <= 604 &&
    typeof b.timestamp === "number"
  );
}

function sanitize(raw: unknown): ReaderPreferences {
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_PREFERENCES };
  const r = raw as Record<string, unknown>;
  return {
    colorMode: r.colorMode === "light" || r.colorMode === "system" ? r.colorMode : "dark",
    mushafPaper: r.mushafPaper === "white" || r.mushafPaper === "dark" ? r.mushafPaper : "sepia",
    mushafEdition: r.mushafEdition === "madani_1405" ? "madani_1405" : "madani_1421",
    showTajweed: typeof r.showTajweed === "boolean" ? r.showTajweed : DEFAULT_PREFERENCES.showTajweed,
    translationId: typeof r.translationId === "string" && r.translationId.trim() ? r.translationId : DEFAULT_PREFERENCES.translationId,
    showTranslation: typeof r.showTranslation === "boolean" ? r.showTranslation : DEFAULT_PREFERENCES.showTranslation,
    showTransliteration: typeof r.showTransliteration === "boolean" ? r.showTransliteration : DEFAULT_PREFERENCES.showTransliteration,
    showWordByWord: typeof r.showWordByWord === "boolean" ? r.showWordByWord : DEFAULT_PREFERENCES.showWordByWord,
    arabicFontScale: clamp(r.arabicFontScale, 0.8, 1.5, 1),
    translationFontScale: clamp(r.translationFontScale, 0.85, 1.4, 1),
    lastMushafPage: Math.round(clamp(r.lastMushafPage, 1, 604, 1)),
    pageBookmarks: Array.isArray(r.pageBookmarks) ? r.pageBookmarks.filter(isPageBookmark) : [],
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

void AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => {
    if (!raw || touched) return;
    state = sanitize(JSON.parse(raw));
    emit();
  })
  .catch(() => undefined);

export function getPreferences(): ReaderPreferences {
  return state;
}

export function updatePreferences(patch: Partial<ReaderPreferences>) {
  touched = true;
  state = sanitize({ ...state, ...patch });
  emit();
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
}

export function isPageBookmarked(page: number, edition: MushafEditionId, list: PageBookmark[] = state.pageBookmarks): boolean {
  return list.some((b) => b.page === page && b.edition === edition);
}

export function togglePageBookmark(page: number, edition: MushafEditionId): boolean {
  const exists = isPageBookmarked(page, edition);
  const next = exists
    ? state.pageBookmarks.filter((b) => !(b.page === page && b.edition === edition))
    : [{ edition, page, timestamp: Date.now() }, ...state.pageBookmarks];
  updatePreferences({ pageBookmarks: next });
  return !exists;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences(): ReaderPreferences {
  return useSyncExternalStore(subscribe, getPreferences, getPreferences);
}
