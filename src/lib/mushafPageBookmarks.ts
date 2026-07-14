// Separate persistent store for Mushaf-page bookmarks.
// Kept intentionally distinct from ayah-level bookmarks (`ayah-bookmarks`)
// and surah bookmarks (`surah-bookmarks`) so the UI can present them as a
// dedicated "Pages" section that reopens directly in Mushaf view.

export const MUSHAF_PAGE_BOOKMARKS_KEY = 'mushaf-page-bookmarks';

export interface MushafPageBookmark {
  page: number;
  surahNumber: number;
  timestamp: number;
}

function read(): MushafPageBookmark[] {
  try {
    const raw = localStorage.getItem(MUSHAF_PAGE_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as MushafPageBookmark[]) : [];
  } catch { return []; }
}

function write(list: MushafPageBookmark[]) {
  try {
    localStorage.setItem(MUSHAF_PAGE_BOOKMARKS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('mushaf-page-bookmarks-changed'));
  } catch {}
}

export function listPageBookmarks(): MushafPageBookmark[] {
  return read().sort((a, b) => b.timestamp - a.timestamp);
}

export function isPageBookmarked(page: number): boolean {
  return read().some(b => b.page === page);
}

/** Toggle. Returns true if page is now bookmarked. */
export function togglePageBookmark(page: number, surahNumber: number): boolean {
  const list = read();
  const idx = list.findIndex(b => b.page === page);
  if (idx >= 0) {
    list.splice(idx, 1);
    write(list);
    return false;
  }
  list.unshift({ page, surahNumber, timestamp: Date.now() });
  write(list);
  return true;
}

export function removePageBookmark(page: number) {
  write(read().filter(b => b.page !== page));
}
