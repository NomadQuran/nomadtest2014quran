/**
 * Exact 1:1 port of the web homepage's Supabase queries and local persistence:
 * - src/lib/bookmarkCloudSync.ts (profiles: surah_bookmarks, ayah_bookmarks,
 *   bookmark_folders, bookmark_folder_items, pinned_ayahs)
 * - src/hooks/useCloudSync.ts (memorization_progress: surah_number, ayah_number, level)
 * - src/components/home/NomadMenu.tsx (surah-view-history, daily-ayah)
 * - src/lib/mushafPageBookmarks.ts (mushaf-page-bookmarks)
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/integrations/supabase/client";

export const SURAH_BOOKMARKS_KEY = "surah-bookmarks";
export const AYAH_BOOKMARKS_KEY = "ayah-bookmarks";
export const FOLDERS_KEY = "bookmark-folders";
export const FOLDER_ITEMS_KEY = "bookmark-folder-items";
export const HISTORY_KEY = "surah-view-history";
export const DAILY_AYAH_KEY = "daily-ayah";
export const MUSHAF_PAGE_BOOKMARKS_KEY = "mushaf-page-bookmarks";
export const NOMAD_MENU_TAB_KEY = "nomad-menu-tab";
export const NOMAD_MENU_OPEN_FOLDERS_KEY = "nomad-menu-open-folders";
export const HOME_SCROLL_KEY = "home-scroll-position";
export const QURAN_PROGRESS_KEY = "quran-progress";

export interface AyahBookmark {
  surahNumber: number;
  ayahNumber: number;
  timestamp: number;
}

export interface BookmarkFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface FolderItem {
  folderId: string;
  type: "surah" | "ayah";
  surahNumber: number;
  ayahNumber?: number | undefined;
}

export interface HistoryItem {
  surahNumber: number;
  timestamp: number;
}

export interface MushafPageBookmark {
  page: number;
  surahNumber: number;
  timestamp: number;
}

export interface DailyAyahData {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  date: string;
}

export interface MemorizationProgressItem {
  surahNumber: number;
  ayahNumber: number;
  level: number;
}

type BookmarkField =
  | "surah_bookmarks"
  | "ayah_bookmarks"
  | "bookmark_folders"
  | "bookmark_folder_items"
  | "pinned_ayahs";

const debounceTimers: Partial<Record<BookmarkField, ReturnType<typeof setTimeout>>> = {};
const bookmarkListeners = new Set<() => void>();

export function subscribeBookmarks(listener: () => void): () => void {
  bookmarkListeners.add(listener);
  return () => {
    bookmarkListeners.delete(listener);
  };
}

export function emitBookmarksHydrated(): void {
  bookmarkListeners.forEach((fn) => fn());
}

function getSafeSupabase() {
  try {
    // Accessing auth triggers lazy client creation, which throws if EXPO_PUBLIC_SUPABASE_* are unset.
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      return null;
    }
    return supabase;
  } catch {
    return null;
  }
}

export async function getSupabaseUserId(): Promise<string | null> {
  const client = getSafeSupabase();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

export function syncBookmarkField(field: BookmarkField, value: unknown, debounceMs = 600): void {
  if (debounceTimers[field]) clearTimeout(debounceTimers[field]);
  debounceTimers[field] = setTimeout(() => {
    void (async () => {
      const client = getSafeSupabase();
      if (!client) return;
      const userId = await getSupabaseUserId();
      if (!userId) return;
      const { error } = await client
        .from("profiles")
        .update({ [field]: value } as Record<string, unknown>)
        .eq("id", userId);
      if (error) console.error(`Failed to sync ${field}:`, error);
    })();
  }, debounceMs);
}

/** Exact port of hydrateBookmarksFromProfile from src/lib/bookmarkCloudSync.ts */
export async function hydrateBookmarksFromCloud(): Promise<void> {
  const client = getSafeSupabase();
  if (!client) return;
  const userId = await getSupabaseUserId();
  if (!userId) return;
  try {
    const { data: profile, error } = await client
      .from("profiles")
      .select("surah_bookmarks, ayah_bookmarks, bookmark_folders, bookmark_folder_items, pinned_ayahs")
      .eq("id", userId)
      .maybeSingle();

    if (error || !profile) return;

    const p = profile as Record<string, unknown>;
    if (Array.isArray(p["surah_bookmarks"])) {
      await AsyncStorage.setItem(SURAH_BOOKMARKS_KEY, JSON.stringify(p["surah_bookmarks"]));
    }
    if (Array.isArray(p["ayah_bookmarks"])) {
      await AsyncStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(p["ayah_bookmarks"]));
    }
    if (Array.isArray(p["bookmark_folders"])) {
      await AsyncStorage.setItem(FOLDERS_KEY, JSON.stringify(p["bookmark_folders"]));
    }
    if (Array.isArray(p["bookmark_folder_items"])) {
      await AsyncStorage.setItem(FOLDER_ITEMS_KEY, JSON.stringify(p["bookmark_folder_items"]));
    }
    const pinned = p["pinned_ayahs"];
    if (pinned && typeof pinned === "object" && !Array.isArray(pinned)) {
      for (const [surahNum, ayahNums] of Object.entries(pinned as Record<string, unknown>)) {
        if (Array.isArray(ayahNums)) {
          await AsyncStorage.setItem(`pinned-ayahs-${surahNum}`, JSON.stringify(ayahNums));
        }
      }
    }
    emitBookmarksHydrated();
  } catch (e) {
    console.error("hydrateBookmarksFromCloud failed:", e);
  }
}

/** Exact port of loadProgressFromCloud from src/hooks/useCloudSync.ts */
export async function loadMemorizationProgress(): Promise<MemorizationProgressItem[]> {
  let local: MemorizationProgressItem[] = [];
  try {
    const raw = await AsyncStorage.getItem(QURAN_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        local = parsed.filter(
          (x): x is MemorizationProgressItem =>
            typeof x === "object" &&
            x !== null &&
            typeof (x as MemorizationProgressItem).surahNumber === "number" &&
            typeof (x as MemorizationProgressItem).ayahNumber === "number" &&
            typeof (x as MemorizationProgressItem).level === "number",
        );
      }
    }
  } catch {
    local = [];
  }

  const client = getSafeSupabase();
  if (!client) return local;
  const userId = await getSupabaseUserId();
  if (!userId) return local;

  try {
    const { data, error } = await client
      .from("memorization_progress")
      .select("surah_number, ayah_number, level")
      .eq("user_id", userId);

    if (error || !Array.isArray(data)) return local;

    const cloud: MemorizationProgressItem[] = data.map((row: Record<string, unknown>) => ({
      surahNumber: Number(row["surah_number"]),
      ayahNumber: Number(row["ayah_number"]),
      level: Number(row["level"]),
    }));

    const merged = new Map<string, MemorizationProgressItem>();
    for (const p of local) {
      merged.set(`${p.surahNumber}-${p.ayahNumber}`, p);
    }
    for (const p of cloud) {
      const key = `${p.surahNumber}-${p.ayahNumber}`;
      const existing = merged.get(key);
      if (!existing || p.level >= existing.level) {
        merged.set(key, p);
      }
    }
    const result = Array.from(merged.values());
    await AsyncStorage.setItem(QURAN_PROGRESS_KEY, JSON.stringify(result));
    return result;
  } catch (err) {
    console.error("Error loading progress from cloud:", err);
    return local;
  }
}

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export async function recordSurahVisit(surahNumber: number): Promise<void> {
  try {
    const current = await readJson<HistoryItem[]>(HISTORY_KEY, []);
    let history = current.filter((h) => h.surahNumber !== surahNumber);
    history.unshift({ surahNumber, timestamp: Date.now() });
    if (history.length > 50) history = history.slice(0, 50);
    await writeJson(HISTORY_KEY, history);
  } catch {
    // ignore
  }
}
