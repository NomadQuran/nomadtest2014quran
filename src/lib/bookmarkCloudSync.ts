import { supabase } from '@/integrations/supabase/client';

// localStorage keys (must match NomadMenu / Index)
export const SURAH_BOOKMARKS_KEY = 'surah-bookmarks';
export const AYAH_BOOKMARKS_KEY = 'ayah-bookmarks';
export const FOLDERS_KEY = 'bookmark-folders';
export const FOLDER_ITEMS_KEY = 'bookmark-folder-items';

type Field =
  | 'surah_bookmarks'
  | 'ayah_bookmarks'
  | 'bookmark_folders'
  | 'bookmark_folder_items'
  | 'pinned_ayahs';

const debounceTimers: Partial<Record<Field, ReturnType<typeof setTimeout>>> = {};

async function getUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export function syncBookmarkField(field: Field, value: unknown, debounceMs = 600) {
  if (debounceTimers[field]) clearTimeout(debounceTimers[field]);
  debounceTimers[field] = setTimeout(async () => {
    const userId = await getUserId();
    if (!userId) return;
    const { error } = await supabase
      .from('profiles')
      .update({ [field]: value as any })
      .eq('id', userId);
    if (error) console.error(`Failed to sync ${field}:`, error);
  }, debounceMs);
}

/** Hydrate localStorage from a freshly-fetched profile row. */
export function hydrateBookmarksFromProfile(profile: Record<string, any> | null | undefined) {
  if (!profile) return;
  try {
    const surahs = profile["surah_bookmarks"];
    if (Array.isArray(surahs)) {
      localStorage.setItem(SURAH_BOOKMARKS_KEY, JSON.stringify(surahs));
    }
    const ayahs = profile["ayah_bookmarks"];
    if (Array.isArray(ayahs)) {
      localStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(ayahs));
    }
    const folders = profile["bookmark_folders"];
    if (Array.isArray(folders)) {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    }
    const folderItems = profile["bookmark_folder_items"];
    if (Array.isArray(folderItems)) {
      localStorage.setItem(FOLDER_ITEMS_KEY, JSON.stringify(folderItems));
    }
    const pinned = profile["pinned_ayahs"];
    if (pinned && typeof pinned === 'object') {
      for (const [surahNum, ayahNums] of Object.entries(pinned)) {
        if (Array.isArray(ayahNums)) {
          localStorage.setItem(`pinned-ayahs-${surahNum}`, JSON.stringify(ayahNums));
        }
      }
    }
    window.dispatchEvent(new Event('bookmarks-hydrated'));
  } catch (e) {
    console.error('hydrateBookmarksFromProfile failed:', e);
  }
}
