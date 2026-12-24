import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { X, BookOpen, History, Bookmark, ChevronRight, RefreshCw, FolderPlus, FolderMinus, Folder, FolderOpen, MoreVertical, Pencil, Trash2, ChevronDown, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { surahList, surahMap } from '@/data/surahs';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { syncBookmarkField } from '@/lib/bookmarkCloudSync';
import { listPageBookmarks, removePageBookmark, type MushafPageBookmark } from '@/lib/mushafPageBookmarks';

const HISTORY_KEY = 'surah-view-history';
const BOOKMARKS_KEY = 'surah-bookmarks';
const AYAH_BOOKMARKS_KEY = 'ayah-bookmarks';
const DAILY_AYAH_KEY = 'daily-ayah';
const FOLDERS_KEY = 'bookmark-folders';
const FOLDER_ITEMS_KEY = 'bookmark-folder-items';

interface DailyAyahData {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  date: string;
}

interface AyahBookmark {
  surahNumber: number;
  ayahNumber: number;
  timestamp: number;
}

interface BookmarkFolder {
  id: string;
  name: string;
  createdAt: number;
}

interface FolderItem {
  folderId: string;
  type: 'surah' | 'ayah';
  surahNumber: number;
  ayahNumber?: number | undefined;
}

// --- Folder storage helpers ---
function getFolders(): BookmarkFolder[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveFolders(folders: BookmarkFolder[]) {
  localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
  syncBookmarkField('bookmark_folders', folders);
}

function getFolderItems(): FolderItem[] {
  try {
    const raw = localStorage.getItem(FOLDER_ITEMS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveFolderItems(items: FolderItem[]) {
  localStorage.setItem(FOLDER_ITEMS_KEY, JSON.stringify(items));
  syncBookmarkField('bookmark_folder_items', items);
}

/** Save surah visit to history */
export function recordSurahVisit(surahNumber: number) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    let history: { surahNumber: number; timestamp: number }[] = raw ? JSON.parse(raw) : [];
    history = history.filter(h => h.surahNumber !== surahNumber);
    history.unshift({ surahNumber, timestamp: Date.now() });
    if (history.length > 50) history = history.slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {}
}

/** Toggle ayah bookmark */
export function toggleAyahBookmark(surahNumber: number, ayahNumber: number): boolean {
  try {
    const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
    let bookmarks: AyahBookmark[] = raw ? JSON.parse(raw) : [];
    const idx = bookmarks.findIndex(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber);
    let added: boolean;
    if (idx >= 0) {
      bookmarks.splice(idx, 1);
      added = false;
    } else {
      bookmarks.unshift({ surahNumber, ayahNumber, timestamp: Date.now() });
      added = true;
    }
    localStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(bookmarks));
    syncBookmarkField('ayah_bookmarks', bookmarks);
    return added;
  } catch {
    return false;
  }
}

export function isAyahBookmarked(surahNumber: number, ayahNumber: number): boolean {
  try {
    const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
    if (!raw) return false;
    const bookmarks: AyahBookmark[] = JSON.parse(raw);
    return bookmarks.some(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber);
  } catch {
    return false;
  }
}

interface NomadMenuProps {
  open: boolean;
  onClose: () => void;
}

const NomadMenu: React.FC<NomadMenuProps> = ({ open, onClose }) => {
  const navigate = useNavigate();

  const [dailyAyah, setDailyAyah] = useState<DailyAyahData | null>(null);
  const [loadingAyah, setLoadingAyah] = useState(false);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [folderItems, setFolderItems] = useState<FolderItem[]>([]);
  const [openFolderIds, setOpenFolderIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('nomad-menu-open-folders');
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  });
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      return localStorage.getItem('nomad-menu-tab') || 'daily';
    } catch {
      return 'daily';
    }
  });

  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<BookmarkFolder | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  // Per-item three-dots toggle (reveals reorder arrows)
  const [itemMenuId, setItemMenuId] = useState<string | null>(null);
  // Move-to-folder state
  const [moveItem, setMoveItem] = useState<{ type: 'surah' | 'ayah'; surahNumber: number; ayahNumber?: number | undefined } | null>(null);
  // Confirmation dialog for destructive bookmark actions
  const [confirmAction, setConfirmAction] = useState<null | {
    title: string;
    description: string;
    confirmLabel?: string | undefined;
    onConfirm: () => void;
  }>(null);
  // Bumped whenever bookmarks change so lists re-read localStorage
  const [bmVersion, setBmVersion] = useState(0);

  const today = new Date().toISOString().slice(0, 10);

  // Load folders + re-load when cloud hydration repopulates localStorage
  useEffect(() => {
    if (open) {
      setFolders(getFolders());
      setFolderItems(getFolderItems());
      setPageBookmarks(listPageBookmarks());
    }
  }, [open]);

  useEffect(() => {
    const onHydrate = () => {
      setFolders(getFolders());
      setFolderItems(getFolderItems());
      setPageBookmarks(listPageBookmarks());
    };
    const onPageBookmarks = () => setPageBookmarks(listPageBookmarks());
    window.addEventListener('bookmarks-hydrated', onHydrate);
    window.addEventListener('mushaf-page-bookmarks-changed', onPageBookmarks);
    return () => {
      window.removeEventListener('bookmarks-hydrated', onHydrate);
      window.removeEventListener('mushaf-page-bookmarks-changed', onPageBookmarks);
    };
  }, []);

  const [pageBookmarks, setPageBookmarks] = useState<MushafPageBookmark[]>([]);

  // Load daily ayah
  const loadDailyAyah = useCallback(async (forceNew = false) => {
    if (!forceNew) {
      try {
        const cached = localStorage.getItem(DAILY_AYAH_KEY);
        if (cached) {
          const parsed: DailyAyahData = JSON.parse(cached);
          if (parsed.date === today && parsed.arabicText) {
            setDailyAyah(parsed);
            return;
          }
        }
      } catch {}
    }

    setLoadingAyah(true);
    try {
      const seed = forceNew
        ? Date.now()
        : today.split('-').reduce((a, b) => a + parseInt(b), 0);
      const surahIdx = seed % surahList.length;
      const surah = surahList[surahIdx];
      const ayahNum = (seed % surah!.numberOfAyahs) + 1;

      const kfgqpc = await getKfgqpcSurah(surah!.number);
      const arabicText = kfgqpc?.chapter?.find(a => a.verse === ayahNum)?.text || '';

      let translation = '';
      try {
        const res = await fetch(`https://quranapi.pages.dev/api/${surah!.number}.json`);
        if (res.ok) {
          const data = await res.json();
          if (data?.english && Array.isArray(data.english) && data.english[ayahNum - 1]) {
            translation = data.english[ayahNum - 1];
          }
        }
      } catch {}

      const ayahData: DailyAyahData = {
        surahNumber: surah!.number,
        ayahNumber: ayahNum,
        arabicText,
        translation,
        date: today,
      };
      setDailyAyah(ayahData);
      localStorage.setItem(DAILY_AYAH_KEY, JSON.stringify(ayahData));
    } catch (err) {
      console.error('Failed to load daily ayah:', err);
    } finally {
      setLoadingAyah(false);
    }
  }, [today]);

  // Prefetch on mount (not just when opened) so the card is ready instantly
  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: ((cb: () => void) => number) | undefined };
    if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(() => loadDailyAyah());
    else setTimeout(() => loadDailyAyah(), 200);
  }, [loadDailyAyah]);



  // History
  const history = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed: { surahNumber: number; timestamp: number }[] = JSON.parse(raw);
      return parsed.map(h => ({
        ...h,
        surah: surahMap.get(h.surahNumber),
      })).filter(h => h.surah);
    } catch {
      return [];
    }
  }, [open]);

  // Bookmarked surahs
  const bookmarkedSurahs = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (!raw) return [];
      const nums: number[] = JSON.parse(raw);
      return nums.map(n => surahMap.get(n)).filter(Boolean);
    } catch {
      return [];
    }
  }, [open, bmVersion]);

  // Bookmarked ayahs
  const bookmarkedAyahs = useMemo(() => {
    if (!open) return [];
    try {
      const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
      if (!raw) return [];
      return (JSON.parse(raw) as AyahBookmark[]).map(b => ({
        ...b,
        surah: surahMap.get(b.surahNumber),
      })).filter(b => b.surah);
    } catch {
      return [];
    }
  }, [open, bmVersion]);

  // Determine which items are in folders vs unfiled
  const itemInFolder = useCallback((type: 'surah' | 'ayah', surahNumber: number, ayahNumber?: number) => {
    return folderItems.find(fi =>
      fi.type === type && fi.surahNumber === surahNumber && (type === 'surah' || fi.ayahNumber === ayahNumber)
    );
  }, [folderItems]);

  const unfiledSurahs = useMemo(() => {
    return bookmarkedSurahs.filter(s => !itemInFolder('surah', s!.number));
  }, [bookmarkedSurahs, itemInFolder]);

  const unfiledAyahs = useMemo(() => {
    return bookmarkedAyahs.filter(b => !itemInFolder('ayah', b.surahNumber, b.ayahNumber));
  }, [bookmarkedAyahs, itemInFolder]);

  /** Ordered contents of a folder (respects folderItems order) */
  const getFolderContents = useCallback((folderId: string) => {
    return folderItems
      .filter(fi => fi.folderId === folderId)
      .map(fi => ({ ...fi, surah: surahMap.get(fi.surahNumber) }))
      .filter(fi => fi.surah);
  }, [folderItems]);

  /** Reorder folders */
  const moveFolder = (folderId: string, dir: -1 | 1) => {
    const idx = folders.findIndex(f => f.id === folderId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= folders.length) return;
    const updated = [...folders];
    [updated[idx], updated[target]] = [updated[target]!, updated[idx]!];
    setFolders(updated);
    saveFolders(updated);
  };

  /** Reorder an item inside its folder */
  const moveItemInFolder = (
    folderId: string,
    type: 'surah' | 'ayah',
    surahNumber: number,
    ayahNumber: number | undefined,
    dir: -1 | 1,
  ) => {
    const sameFolderIdx = folderItems
      .map((fi, i) => ({ fi, i }))
      .filter(({ fi }) => fi.folderId === folderId)
      .map(({ i }) => i);
    const posInFolder = sameFolderIdx.findIndex(i => {
      const fi = folderItems[i];
      return fi!.type === type && fi!.surahNumber === surahNumber && (type === 'surah' || fi!.ayahNumber === ayahNumber);
    });
    const targetPos = posInFolder + dir;
    if (posInFolder < 0 || targetPos < 0 || targetPos >= sameFolderIdx.length) return;
    const a = sameFolderIdx[posInFolder];
    const b = sameFolderIdx[targetPos];
    const updated = [...folderItems];
    [updated[a!], updated[b!]] = [updated[b!]!, updated[a!]!];
    setFolderItems(updated);
    saveFolderItems(updated);
  };

  /** Permanently delete a bookmark (from list and any folder) */
  const handleDeleteBookmark = (type: 'surah' | 'ayah', surahNumber: number, ayahNumber?: number) => {
    try {
      if (type === 'surah') {
        const raw = localStorage.getItem(BOOKMARKS_KEY);
        const nums: number[] = raw ? JSON.parse(raw) : [];
        const next = nums.filter(n => n !== surahNumber);
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
        syncBookmarkField('surah_bookmarks', next);
      } else {
        const raw = localStorage.getItem(AYAH_BOOKMARKS_KEY);
        const list: AyahBookmark[] = raw ? JSON.parse(raw) : [];
        const next = list.filter(b => !(b.surahNumber === surahNumber && b.ayahNumber === ayahNumber));
        localStorage.setItem(AYAH_BOOKMARKS_KEY, JSON.stringify(next));
        syncBookmarkField('ayah_bookmarks', next);
      }
    } catch {}

    const updatedItems = folderItems.filter(fi =>
      !(fi.type === type && fi.surahNumber === surahNumber && (type === 'surah' || fi.ayahNumber === ayahNumber))
    );
    setFolderItems(updatedItems);
    saveFolderItems(updatedItems);
    setBmVersion(v => v + 1);
    window.dispatchEvent(new Event('bookmarks-hydrated'));
    toast.info('Bookmark deleted');
  };


  const navigateToSurah = (surahNumber: number, ayahNumber?: number) => {
    onClose();
    const path = ayahNumber
      ? `/surah/${surahNumber}?ayah=${ayahNumber}`
      : `/surah/${surahNumber}`;
    navigate(path);
  };

  const formatTime = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  // Folder CRUD
  const handleCreateFolder = () => {
    const name = newFolderName.trim();
    if (!name) return;
    const newFolder: BookmarkFolder = { id: crypto.randomUUID(), name, createdAt: Date.now() };
    const updated = [...folders, newFolder];
    setFolders(updated);
    saveFolders(updated);
    setNewFolderName('');
    setShowCreateFolder(false);
    toast.success(`Folder "${name}" created`);
  };

  const handleRenameFolder = () => {
    if (!editingFolder) return;
    const name = editFolderName.trim();
    if (!name) return;
    const updated = folders.map(f => f.id === editingFolder.id ? { ...f, name } : f);
    setFolders(updated);
    saveFolders(updated);
    setEditingFolder(null);
    setEditFolderName('');
    toast.success('Folder renamed');
  };

  const handleDeleteFolder = (folderId: string) => {
    const updated = folders.filter(f => f.id !== folderId);
    setFolders(updated);
    saveFolders(updated);
    const updatedItems = folderItems.filter(fi => fi.folderId !== folderId);
    setFolderItems(updatedItems);
    saveFolderItems(updatedItems);
    setFolderMenuId(null);
    toast.info('Folder deleted');
  };

  const handleMoveToFolder = (folderId: string, directItem?: { type: 'surah' | 'ayah'; surahNumber: number; ayahNumber?: number | undefined }) => {
    const item = directItem || moveItem;
    if (!item) return;
    // Remove from any existing folder
    let updated = folderItems.filter(fi =>
      !(fi.type === item.type && fi.surahNumber === item.surahNumber &&
        (item.type === 'surah' || fi.ayahNumber === item.ayahNumber))
    );
    // Add to new folder
    updated.push({
      folderId,
      type: item.type,
      surahNumber: item.surahNumber,
      ayahNumber: item.ayahNumber,
    });
    setFolderItems(updated);
    saveFolderItems(updated);
    setMoveItem(null);
    toast.success('Moved to folder');
  };

  const handleRemoveFromFolder = (type: 'surah' | 'ayah', surahNumber: number, ayahNumber?: number) => {
    const updated = folderItems.filter(fi =>
      !(fi.type === type && fi.surahNumber === surahNumber &&
        (type === 'surah' || fi.ayahNumber === ayahNumber))
    );
    setFolderItems(updated);
    saveFolderItems(updated);
    toast.info('Removed from folder');
  };

  const toggleFolder = (folderId: string) => {
    setOpenFolderIds(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      try {
        localStorage.setItem('nomad-menu-open-folders', JSON.stringify([...next]));
      } catch {}
      return next;
    });
  };


  if (!open) return null;

  const renderBookmarkItem = (
    type: 'surah' | 'ayah',
    surahNumber: number,
    surahData: any,
    ayahNumber?: number,
    inFolder = false,
    reorder?: { folderId: string; canUp: boolean; canDown: boolean },
  ) => (
    <button
      key={`${type}-${surahNumber}-${ayahNumber ?? 0}`}
      onClick={() => navigateToSurah(surahNumber, ayahNumber)}
      className="w-full flex items-center gap-2 p-3 rounded-2xl border border-border/60 hover:border-primary/30 transition-all text-left shadow-soft"
      style={{
        backgroundColor: 'hsl(var(--card) / 0.55)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
        <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40" />
        <span className="relative text-primary font-semibold text-xs">{surahNumber}</span>
      </div>
      <div className="flex-1 min-w-1">
        <p className="text-sm font-medium text-foreground">
          {surahData.englishName}
          {type === 'ayah' && <span className="text-muted-foreground"> :{ayahNumber}</span>}
        </p>
        <p className="text-xs text-muted-foreground">{surahData.englishNameTranslation}</p>
      </div>
      <div className="flex items-center gap-0.5 shrink-0">
        {reorder && (() => {
          const itemKey = `${type}-${surahNumber}-${ayahNumber ?? 0}`;
          const open = itemMenuId === itemKey;
          return (
            <>
              <span
                onClick={(e) => { e.stopPropagation(); setItemMenuId(open ? null : itemKey); }}
                className={cn(
                  "p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-primary/10 transition-colors",
                  open && "text-primary bg-primary/10"
                )}
                title="Reorder"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </span>
              {open && (
                <>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      moveItemInFolder(reorder.folderId, type, surahNumber, ayahNumber, -1);
                    }}
                    className={cn(
                      "p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors",
                      !reorder.canUp && "opacity-25 pointer-events-none"
                    )}
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      moveItemInFolder(reorder.folderId, type, surahNumber, ayahNumber, 1);
                    }}
                    className={cn(
                      "p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors",
                      !reorder.canDown && "opacity-25 pointer-events-none"
                    )}
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </span>
                </>
              )}
            </>
          );
        })()}
        {inFolder ? (
          <span
            onClick={(e) => {
              e.stopPropagation();
              const label = `${surahData.englishName}${type === 'ayah' ? ` :${ayahNumber}` : ''}`;
              setConfirmAction({
                title: 'Remove from folder',
                description: `Remove "${label}" from this folder? It will return to the unfiled list.`,
                confirmLabel: 'Remove',
                onConfirm: () => handleRemoveFromFolder(type, surahNumber, ayahNumber),
              });
            }}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-primary/10 transition-colors"
            title="Remove from folder"
          >
            <FolderMinus className="w-3.5 h-3.5" />
          </span>
        ) : (
          <span
            onClick={(e) => {
              e.stopPropagation();
              if (folders.length === 0) {
                setShowCreateFolder(true);
              } else if (folders.length === 1) {
                handleMoveToFolder(folders[0]!.id, { type, surahNumber, ayahNumber });
              } else {
                setMoveItem(({ type, surahNumber, ayahNumber })!);
              }
            }}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="Move to folder"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </span>
        )}
        <span
          onClick={(e) => {
            e.stopPropagation();
            const label = `${surahData.englishName}${type === 'ayah' ? ` :${ayahNumber}` : ''}`;
            setConfirmAction({
              title: 'Delete bookmark',
              description: `Permanently delete the bookmark for "${label}"? This cannot be undone.`,
              confirmLabel: 'Delete',
              onConfirm: () => handleDeleteBookmark(type, surahNumber, ayahNumber),
            });
          }}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          title="Delete bookmark"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </span>
      </div>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[200] flex flex-col animate-in fade-in duration-200">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-app" onClick={onClose} />

      {/* Content */}
      <div className="relative flex flex-col h-full max-w-lg mx-auto w-full">
        {/* Close button */}
        <div className="flex justify-end p-4">
          <button
            onClick={onClose}
            className="p-2 rounded-2xl border border-border/60 text-foreground hover:bg-card/60 transition-all shadow-soft"
            style={{
              backgroundColor: 'hsl(var(--card) / 0.55)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v);
            try { localStorage.setItem('nomad-menu-tab', v); } catch {}
          }}
          className="flex-1 flex flex-col px-4 overflow-hidden"
        >
          <TabsList
            className="w-full h-12 p-1 rounded-2xl border border-border/60 mb-4 shadow-soft"
            style={{
              backgroundColor: 'hsl(var(--card) / 0.55)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          >
            <TabsTrigger value="daily" className="flex-1 gap-1.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <BookOpen className="w-3.5 h-3.5" />
              Daily Ayah
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1 gap-1.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <History className="w-3.5 h-3.5" />
              History
            </TabsTrigger>
            <TabsTrigger value="bookmarks" className="flex-1 gap-1.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs">
              <Bookmark className="w-3.5 h-3.5" />
              Bookmarks
            </TabsTrigger>
          </TabsList>

          {/* Daily Ayah */}
          <TabsContent value="daily" className="flex-1 overflow-y-auto pb-8 scrollbar-none">
            {loadingAyah && !dailyAyah ? (
              <div
                className="rounded-2xl border border-border/60 p-6 max-w-sm mx-auto shadow-soft animate-pulse"
                style={{
                  backgroundColor: 'hsl(var(--card) / 0.55)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                }}
              >
                <div className="h-3 w-20 rounded bg-muted/40 mb-2" />
                <div className="h-4 w-40 rounded bg-muted/40 mb-6" />
                <div className="h-6 w-full rounded bg-muted/30 mb-3" />
                <div className="h-6 w-4/5 ml-auto rounded bg-muted/30 mb-6" />
                <div className="h-3 w-full rounded bg-muted/25 mb-2" />
                <div className="h-3 w-3/4 rounded bg-muted/25" />
              </div>
            ) : dailyAyah ? (

              <div
                className="rounded-2xl border border-border/60 p-6 cursor-pointer hover:border-primary/30 transition-all max-w-sm mx-auto shadow-soft"
                style={{
                  backgroundColor: 'hsl(var(--card) / 0.55)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                }}
                onClick={() => navigateToSurah(dailyAyah.surahNumber, dailyAyah.ayahNumber)}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Daily Ayah</p>
                    <p className="text-sm font-medium text-foreground mt-0.5">
                      {surahMap.get(dailyAyah.surahNumber)?.englishName} • Ayah {dailyAyah.ayahNumber}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); loadDailyAyah(true); }}
                    className="p-2 rounded-xl border border-border/50 hover:bg-primary/10 hover:border-primary/30 transition-all text-muted-foreground"
                    style={{
                      backgroundColor: 'hsl(var(--card) / 1)',
                    }}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {dailyAyah.arabicText && (
                  <p className="font-arabic text-2xl leading-[2.2] text-right text-foreground mb-5" dir="rtl">
                    {dailyAyah.arabicText}
                  </p>
                )}

                {dailyAyah.translation && (
                  <p className="text-sm leading-relaxed text-muted-foreground italic">
                    "{dailyAyah.translation}"
                  </p>
                )}

                <div className="flex items-center gap-1.5 mt-4 text-primary text-xs font-medium">
                  <span>Open in Surah</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-20">Could not load daily ayah</p>
            )}
          </TabsContent>

          {/* History */}
          <TabsContent value="history" className="flex-1 overflow-y-auto pb-8 scrollbar-none">
            {history.length === 0 ? (
              <p className="text-center text-muted-foreground py-20 text-sm">No history yet</p>
            ) : (
              <div className="space-y-2 max-w-sm mx-auto">
                {history.map((h, i) => (
                  <button
                    key={`${h.surahNumber}-${i}`}
                    onClick={() => navigateToSurah(h.surahNumber)}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl border border-border/60 hover:border-primary/30 transition-all text-left shadow-soft"
                    style={{
                      backgroundColor: 'hsl(var(--card) / 1)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                    }}
                  >
                    <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
                      <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40" />
                      <span className="relative text-primary font-semibold text-xs">{h.surahNumber}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{h.surah!.englishName}</p>
                      <p className="text-xs text-muted-foreground">{h.surah!.englishNameTranslation}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-arabic text-sm text-primary">{h.surah!.name}</p>
                      <p className="text-[10px] text-muted-foreground">{formatTime(h.timestamp)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Bookmarks */}
          <TabsContent value="bookmarks" className="flex-1 overflow-y-auto pb-8 scrollbar-none">
            {bookmarkedSurahs.length === 0 && bookmarkedAyahs.length === 0 && pageBookmarks.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-muted-foreground text-sm">No bookmarks yet</p>
                <p className="text-muted-foreground/60 text-xs mt-1">Pin ayahs, bookmark surahs or save mushaf pages to see them here</p>
              </div>
            ) : (
              <div className="space-y-4 max-w-sm mx-auto">
                {/* Create folder button */}
                <button
                  onClick={() => setShowCreateFolder(true)}
                  className="w-full flex items-center gap-2 p-3 rounded-2xl border border-dashed border-border/60 hover:border-primary/40 transition-all text-muted-foreground hover:text-foreground shadow-soft"
                  style={{
                    backgroundColor: 'hsl(var(--card) / 0.55)',
                    backdropFilter: 'blur(14px)',
                    WebkitBackdropFilter: 'blur(14px)',
                  }}
                >
                  <FolderPlus className="w-4 h-4" />
                  <span className="text-sm">New Folder</span>
                </button>

                {/* Folders */}
                {folders.map((folder, folderIdx) => {
                  const isOpen = openFolderIds.has(folder.id);
                  const contents = getFolderContents(folder.id);
                  const itemCount = contents.length;

                  return (
                    <div
                      key={folder.id}
                      className="rounded-2xl border border-border/60 overflow-hidden shadow-soft"
                      style={{
                        backgroundColor: 'hsl(var(--card) / 0.55)',
                        backdropFilter: 'blur(14px)',
                        WebkitBackdropFilter: 'blur(14px)',
                      }}
                    >
                      <button
                        onClick={() => toggleFolder(folder.id)}
                        className="w-full flex items-center gap-3 p-3 text-left hover:bg-primary/5 transition-colors"
                      >
                        {isOpen ? (
                          <FolderOpen className="w-4.5 h-4.5 text-primary shrink-0" />
                        ) : (
                          <Folder className="w-4.5 h-4.5 text-primary shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{folder.name}</p>
                          <p className="text-[10px] text-muted-foreground">{itemCount} item{itemCount !== 1 ? 's' : ''}</p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setFolderMenuId(folderMenuId === folder.id ? null : folder.id);
                            }}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-primary/10 transition-colors"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </span>
                          <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                        </div>
                      </button>

                      {/* Folder menu */}
                      {folderMenuId === folder.id && (
                        <div className="flex gap-2 px-3 pb-2 flex-wrap items-center">
                          <button
                            onClick={() => { moveFolder(folder.id, -1); }}
                            disabled={folderIdx === 0}
                            className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-primary/10 hover:bg-primary/20 text-foreground transition-colors",
                              folderIdx === 0 && "opacity-40 pointer-events-none"
                            )}
                          >
                            <ArrowUp className="w-3 h-3" /> Up
                          </button>
                          <button
                            onClick={() => { moveFolder(folder.id, 1); }}
                            disabled={folderIdx === folders.length - 1}
                            className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-primary/10 hover:bg-primary/20 text-foreground transition-colors",
                              folderIdx === folders.length - 1 && "opacity-40 pointer-events-none"
                            )}
                          >
                            <ArrowDown className="w-3 h-3" /> Down
                          </button>
                          <button
                            onClick={() => {
                              setEditingFolder(folder);
                              setEditFolderName(folder.name);
                              setFolderMenuId(null);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-primary/10 hover:bg-primary/20 text-foreground transition-colors"
                          >
                            <Pencil className="w-3 h-3" /> Rename
                          </button>
                          <button
                            onClick={() => {
                              setConfirmAction({
                                title: 'Delete folder',
                                description: `Delete folder "${folder.name}"? Bookmarks inside will return to the unfiled list.`,
                                confirmLabel: 'Delete',
                                onConfirm: () => handleDeleteFolder(folder.id),
                              });
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}

                      {/* Folder contents */}
                      {isOpen && (
                        <div className="px-2 pb-2 space-y-1.5">
                          {itemCount === 0 && (
                            <p className="text-xs text-muted-foreground text-center py-4">
                              Tap <FolderPlus className="w-3 h-3 inline" /> on a bookmark to add it here
                            </p>
                          )}
                          {contents.map((item, i) => renderBookmarkItem(
                            item.type,
                            item.surahNumber,
                            item.surah,
                            item.ayahNumber,
                            true,
                            { folderId: folder.id, canUp: i > 0, canDown: i < itemCount - 1 },
                          ))}
                        </div>
                      )}
                    </div>

                  );
                })}

                {/* Unfiled surahs */}
                {unfiledSurahs.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-1">Surahs</p>
                    <div className="space-y-1.5">
                      {unfiledSurahs.map(surah => renderBookmarkItem('surah', surah!.number, surah))}
                    </div>
                  </div>
                )}

                {/* Unfiled ayahs */}
                {unfiledAyahs.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-1">Ayahs</p>
                    <div className="space-y-1.5">
                      {unfiledAyahs.map((b, i) => renderBookmarkItem('ayah', b.surahNumber, b.surah, b.ayahNumber))}
                    </div>
                  </div>
                )}

                {/* Mushaf pages */}
                {pageBookmarks.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-1">Mushaf Pages</p>
                    <div className="space-y-1.5">
                      {pageBookmarks.map((pb) => {
                        const s = surahMap.get(pb.surahNumber);
                        return (
                          <div
                            key={pb.page}
                            className="flex items-center gap-3 p-3 rounded-2xl border border-border/60 shadow-soft hover:border-primary/40 transition-all group"
                            style={{
                              backgroundColor: 'hsl(var(--card) / 0.55)',
                              backdropFilter: 'blur(14px)',
                              WebkitBackdropFilter: 'blur(14px)',
                            }}
                          >
                            <button
                              onClick={() => {
                                navigate(`/surah/${pb.surahNumber}?mushaf=1&page=${pb.page}`);
                                onClose();
                              }}
                              className="flex-1 flex items-center gap-3 text-left"
                            >
                              <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                                <BookOpen className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-foreground truncate">Page {pb.page}</p>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {s ? s.englishName : `Surah ${pb.surahNumber}`}
                                </p>
                              </div>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removePageBookmark(pb.page);
                                setPageBookmarks(listPageBookmarks());
                              }}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100"
                              aria-label="Remove page bookmark"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Create folder dialog */}
      <Dialog open={showCreateFolder} onOpenChange={setShowCreateFolder}>
        <DialogContent className="max-w-[320px] rounded-2xl z-[300]">
          <DialogHeader>
            <DialogTitle className="text-base">New Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Input
              placeholder="Folder name"
              value={newFolderName}
              onChange={e => setNewFolderName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
              autoFocus
              className="rounded-xl"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setShowCreateFolder(false)}>Cancel</Button>
              <Button size="sm" onClick={handleCreateFolder} disabled={!newFolderName.trim()}>Create</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rename folder dialog */}
      <Dialog open={!!editingFolder} onOpenChange={v => !v && setEditingFolder(null)}>
        <DialogContent className="max-w-[320px] rounded-2xl z-[300]">
          <DialogHeader>
            <DialogTitle className="text-base">Rename Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Input
              placeholder="Folder name"
              value={editFolderName}
              onChange={e => setEditFolderName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleRenameFolder()}
              autoFocus
              className="rounded-xl"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setEditingFolder(null)}>Cancel</Button>
              <Button size="sm" onClick={handleRenameFolder} disabled={!editFolderName.trim()}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Move to folder dialog */}
      <Dialog open={!!moveItem} onOpenChange={v => !v && setMoveItem(null)}>
        <DialogContent className="max-w-[320px] rounded-2xl z-[300]">
          <DialogHeader>
            <DialogTitle className="text-base">Move to Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 pt-2">
            {folders.map(folder => (
              <button
                key={folder.id}
                onClick={() => handleMoveToFolder(folder.id)}
                className="w-full flex items-center gap-3 p-3 rounded-2xl border border-border/60 hover:border-primary/30 hover:bg-primary/5 transition-all text-left shadow-soft"
                style={{
                  backgroundColor: 'hsl(var(--card) / 0.55)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                }}
              >
                <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
                  <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40" />
                  <Folder className="relative w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-sm font-medium text-foreground">{folder.name}</span>
              </button>
            ))}
            {folders.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Create a folder first</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation dialog for destructive bookmark actions */}
      <Dialog open={!!confirmAction} onOpenChange={v => !v && setConfirmAction(null)}>
        <DialogContent className="max-w-[320px] rounded-2xl z-[300]">
          <DialogHeader>
            <DialogTitle className="text-base">{confirmAction?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground pt-1">{confirmAction?.description}</p>
          <div className="flex gap-2 justify-end pt-3">
            <Button variant="ghost" size="sm" onClick={() => setConfirmAction(null)}>Cancel</Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                confirmAction?.onConfirm();
                setConfirmAction(null);
              }}
            >
              {confirmAction?.confirmLabel ?? 'Confirm'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default NomadMenu;
