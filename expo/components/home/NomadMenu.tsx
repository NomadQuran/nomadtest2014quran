/**
 * Exact 1:1 port of src/components/home/NomadMenu.tsx
 * Includes Daily Ayah, History, and Bookmarks (with folder CRUD, reordering,
 * move-to-folder, delete confirmation, and Mushaf Pages bookmarks).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackgroundLayer, HOME_COLORS } from "@/components/home/BackgroundLayer";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookmarkIcon,
  BookOpenIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderMinusIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  HistoryIcon,
  MoreVerticalIcon,
  PencilIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "@/components/home/HomeIcons";
import {
  AYAH_BOOKMARKS_KEY,
  DAILY_AYAH_KEY,
  emitBookmarksHydrated,
  FOLDER_ITEMS_KEY,
  FOLDERS_KEY,
  HISTORY_KEY,
  MUSHAF_PAGE_BOOKMARKS_KEY,
  NOMAD_MENU_OPEN_FOLDERS_KEY,
  NOMAD_MENU_TAB_KEY,
  readJson,
  subscribeBookmarks,
  SURAH_BOOKMARKS_KEY,
  syncBookmarkField,
  writeJson,
  type AyahBookmark,
  type BookmarkFolder,
  type DailyAyahData,
  type FolderItem,
  type HistoryItem,
  type MushafPageBookmark,
} from "@/lib/home-sync";
import { arabicVerses, QURAN_FONT } from "@/lib/quran";
import { surahByNumber, surahs, type Surah } from "@/lib/surahs";

interface NomadMenuProps {
  open: boolean;
  onClose: () => void;
}

type MenuTab = "daily" | "history" | "bookmarks";

function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const NomadMenu: React.FC<NomadMenuProps> = ({ open, onClose }) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<MenuTab>("daily");
  const [dailyAyah, setDailyAyah] = useState<DailyAyahData | null>(null);
  const [loadingAyah, setLoadingAyah] = useState(false);

  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [surahBookmarks, setSurahBookmarks] = useState<number[]>([]);
  const [ayahBookmarks, setAyahBookmarks] = useState<AyahBookmark[]>([]);
  const [pageBookmarks, setPageBookmarks] = useState<MushafPageBookmark[]>([]);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [folderItems, setFolderItems] = useState<FolderItem[]>([]);
  const [openFolderIds, setOpenFolderIds] = useState<Set<string>>(new Set());

  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingFolder, setEditingFolder] = useState<BookmarkFolder | null>(null);
  const [editFolderName, setEditFolderName] = useState("");
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [itemMenuId, setItemMenuId] = useState<string | null>(null);
  const [moveItem, setMoveItem] = useState<{ type: "surah" | "ayah"; surahNumber: number; ayahNumber?: number } | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | {
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const loadStoredMenuData = useCallback(async () => {
    const [tab, openIds, hist, sBm, aBm, pBm, fld, fldItems] = await Promise.all([
      readJson<string>(NOMAD_MENU_TAB_KEY, "daily"),
      readJson<string[]>(NOMAD_MENU_OPEN_FOLDERS_KEY, []),
      readJson<HistoryItem[]>(HISTORY_KEY, []),
      readJson<number[]>(SURAH_BOOKMARKS_KEY, []),
      readJson<AyahBookmark[]>(AYAH_BOOKMARKS_KEY, []),
      readJson<MushafPageBookmark[]>(MUSHAF_PAGE_BOOKMARKS_KEY, []),
      readJson<BookmarkFolder[]>(FOLDERS_KEY, []),
      readJson<FolderItem[]>(FOLDER_ITEMS_KEY, []),
    ]);
    if (tab === "daily" || tab === "history" || tab === "bookmarks") setActiveTab(tab);
    setOpenFolderIds(new Set(openIds));
    setHistoryItems(hist);
    setSurahBookmarks(sBm);
    setAyahBookmarks(aBm);
    setPageBookmarks([...pBm].sort((a, b) => b.timestamp - a.timestamp));
    setFolders(fld);
    setFolderItems(fldItems);
  }, []);

  const loadDailyAyah = useCallback(
    async (forceNew = false) => {
      if (!forceNew) {
        const cached = await readJson<DailyAyahData | null>(DAILY_AYAH_KEY, null);
        if (cached && cached.date === today && cached.arabicText) {
          setDailyAyah(cached);
          return;
        }
      }
      setLoadingAyah(true);
      try {
        const seed = forceNew
          ? Date.now()
          : today.split("-").reduce((a, b) => a + parseInt(b, 10), 0);
        const surah = surahs[seed % surahs.length]!;
        const ayahNum = (seed % surah.ayahs) + 1;

        // KFGQPC Hafs v18 text is bundled offline in Expo
        const arabicText = arabicVerses(surah.number)[ayahNum - 1] ?? "";

        let translation = "";
        try {
          const res = await fetch(`https://quranapi.pages.dev/api/${surah.number}.json`);
          if (res.ok) {
            const data = (await res.json()) as { english?: unknown };
            if (Array.isArray(data?.english) && typeof data.english[ayahNum - 1] === "string") {
              translation = data.english[ayahNum - 1] as string;
            }
          }
        } catch {
          // Network offline fallback: show Arabic text without failing
        }

        const ayahData: DailyAyahData = {
          surahNumber: surah.number,
          ayahNumber: ayahNum,
          arabicText,
          translation,
          date: today,
        };
        setDailyAyah(ayahData);
        await writeJson(DAILY_AYAH_KEY, ayahData);
      } catch (err) {
        console.error("Failed to load daily ayah:", err);
      } finally {
        setLoadingAyah(false);
      }
    },
    [today],
  );

  useEffect(() => {
    void loadDailyAyah(false);
  }, [loadDailyAyah]);

  useEffect(() => {
    if (open) void loadStoredMenuData();
  }, [open, loadStoredMenuData]);

  useEffect(() => subscribeBookmarks(() => void loadStoredMenuData()), [loadStoredMenuData]);

  const changeTab = (next: MenuTab) => {
    setActiveTab(next);
    void writeJson(NOMAD_MENU_TAB_KEY, next);
  };

  const navigateToSurah = (surahNumber: number, ayahNumber?: number) => {
    onClose();
    router.push({
      pathname: "/surah/[id]",
      params: ayahNumber ? { id: String(surahNumber), ayah: String(ayahNumber) } : { id: String(surahNumber) },
    });
  };

  const saveFolders = (next: BookmarkFolder[]) => {
    setFolders(next);
    void writeJson(FOLDERS_KEY, next);
    syncBookmarkField("bookmark_folders", next);
  };

  const saveFolderItems = (next: FolderItem[]) => {
    setFolderItems(next);
    void writeJson(FOLDER_ITEMS_KEY, next);
    syncBookmarkField("bookmark_folder_items", next);
  };

  const itemInFolder = useCallback(
    (type: "surah" | "ayah", surahNumber: number, ayahNumber?: number) =>
      folderItems.find(
        (fi) => fi.type === type && fi.surahNumber === surahNumber && (type === "surah" || fi.ayahNumber === ayahNumber),
      ),
    [folderItems],
  );

  const resolvedHistory = useMemo(
    () =>
      historyItems
        .map((h) => ({ ...h, surah: surahByNumber(h.surahNumber) }))
        .filter((h): h is HistoryItem & { surah: Surah } => Boolean(h.surah)),
    [historyItems],
  );

  const bookmarkedSurahObjects = useMemo(
    () => surahBookmarks.map((n) => surahByNumber(n)).filter((s): s is Surah => Boolean(s)),
    [surahBookmarks],
  );

  const resolvedAyahBookmarks = useMemo(
    () =>
      ayahBookmarks
        .map((b) => ({ ...b, surah: surahByNumber(b.surahNumber) }))
        .filter((b): b is AyahBookmark & { surah: Surah } => Boolean(b.surah)),
    [ayahBookmarks],
  );

  const unfiledSurahs = useMemo(
    () => bookmarkedSurahObjects.filter((s) => !itemInFolder("surah", s.number)),
    [bookmarkedSurahObjects, itemInFolder],
  );

  const unfiledAyahs = useMemo(
    () => resolvedAyahBookmarks.filter((b) => !itemInFolder("ayah", b.surahNumber, b.ayahNumber)),
    [resolvedAyahBookmarks, itemInFolder],
  );

  const getFolderContents = useCallback(
    (folderId: string) =>
      folderItems
        .filter((fi) => fi.folderId === folderId)
        .map((fi) => ({ ...fi, surah: surahByNumber(fi.surahNumber) }))
        .filter((fi): fi is FolderItem & { surah: Surah } => Boolean(fi.surah)),
    [folderItems],
  );

  const handleCreateFolder = () => {
    const name = newFolderName.trim();
    if (!name) return;
    saveFolders([...folders, { id: generateId(), name, createdAt: Date.now() }]);
    setNewFolderName("");
    setShowCreateFolder(false);
  };

  const handleRenameFolder = () => {
    if (!editingFolder) return;
    const name = editFolderName.trim();
    if (!name) return;
    saveFolders(folders.map((f) => (f.id === editingFolder.id ? { ...f, name } : f)));
    setEditingFolder(null);
    setEditFolderName("");
  };

  const handleDeleteFolder = (folderId: string) => {
    saveFolders(folders.filter((f) => f.id !== folderId));
    saveFolderItems(folderItems.filter((fi) => fi.folderId !== folderId));
    setFolderMenuId(null);
  };

  const moveFolder = (folderId: string, dir: -1 | 1) => {
    const idx = folders.findIndex((f) => f.id === folderId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= folders.length) return;
    const updated = [...folders];
    const tmp = updated[idx]!;
    updated[idx] = updated[target]!;
    updated[target] = tmp;
    saveFolders(updated);
  };

  const moveItemInFolder = (
    folderId: string,
    type: "surah" | "ayah",
    surahNumber: number,
    ayahNumber: number | undefined,
    dir: -1 | 1,
  ) => {
    const sameFolderIdx = folderItems
      .map((fi, i) => ({ fi, i }))
      .filter(({ fi }) => fi.folderId === folderId)
      .map(({ i }) => i);
    const pos = sameFolderIdx.findIndex((i) => {
      const fi = folderItems[i]!;
      return fi.type === type && fi.surahNumber === surahNumber && (type === "surah" || fi.ayahNumber === ayahNumber);
    });
    const targetPos = pos + dir;
    if (pos < 0 || targetPos < 0 || targetPos >= sameFolderIdx.length) return;
    const a = sameFolderIdx[pos]!;
    const b = sameFolderIdx[targetPos]!;
    const updated = [...folderItems];
    const tmp = updated[a]!;
    updated[a] = updated[b]!;
    updated[b] = tmp;
    saveFolderItems(updated);
  };

  const handleMoveToFolder = (
    folderId: string,
    directItem?: { type: "surah" | "ayah"; surahNumber: number; ayahNumber?: number },
  ) => {
    const item = directItem ?? moveItem;
    if (!item) return;
    const updated = folderItems.filter(
      (fi) =>
        !(fi.type === item.type && fi.surahNumber === item.surahNumber && (item.type === "surah" || fi.ayahNumber === item.ayahNumber)),
    );
    updated.push({
      folderId,
      type: item.type,
      surahNumber: item.surahNumber,
      ayahNumber: item.ayahNumber,
    });
    saveFolderItems(updated);
    setMoveItem(null);
  };

  const handleRemoveFromFolder = (type: "surah" | "ayah", surahNumber: number, ayahNumber?: number) => {
    saveFolderItems(
      folderItems.filter(
        (fi) => !(fi.type === type && fi.surahNumber === surahNumber && (type === "surah" || fi.ayahNumber === ayahNumber)),
      ),
    );
  };

  const handleDeleteBookmark = (type: "surah" | "ayah", surahNumber: number, ayahNumber?: number) => {
    if (type === "surah") {
      const next = surahBookmarks.filter((n) => n !== surahNumber);
      setSurahBookmarks(next);
      void writeJson(SURAH_BOOKMARKS_KEY, next);
      syncBookmarkField("surah_bookmarks", next);
    } else {
      const next = ayahBookmarks.filter((b) => !(b.surahNumber === surahNumber && b.ayahNumber === ayahNumber));
      setAyahBookmarks(next);
      void writeJson(AYAH_BOOKMARKS_KEY, next);
      syncBookmarkField("ayah_bookmarks", next);
    }
    handleRemoveFromFolder(type, surahNumber, ayahNumber);
    emitBookmarksHydrated();
  };

  const toggleFolder = (folderId: string) => {
    setOpenFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      void writeJson(NOMAD_MENU_OPEN_FOLDERS_KEY, [...next]);
      return next;
    });
  };

  const removePageBookmark = (page: number) => {
    const next = pageBookmarks.filter((b) => b.page !== page);
    setPageBookmarks(next);
    void writeJson(MUSHAF_PAGE_BOOKMARKS_KEY, next);
  };

  const renderBookmarkItem = (
    type: "surah" | "ayah",
    surahNumber: number,
    surahData: Surah,
    ayahNumber?: number,
    inFolder = false,
    reorder?: { folderId: string; canUp: boolean; canDown: boolean },
  ) => {
    const itemKey = `${type}-${surahNumber}-${ayahNumber ?? 0}`;
    const menuOpen = itemMenuId === itemKey;
    const label = `${surahData.name}${type === "ayah" ? ` :${ayahNumber}` : ""}`;

    return (
      <Pressable
        key={itemKey}
        onPress={() => navigateToSurah(surahNumber, ayahNumber)}
        className="w-full flex-row items-center gap-2 rounded-2xl border p-3"
        style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
      >
        <View className="relative h-9 w-9 shrink-0 items-center justify-center rounded-xl border" style={{ backgroundColor: HOME_COLORS.primarySoftBg, borderColor: HOME_COLORS.primarySoftBorder }}>
          <Text className="text-[12px] font-semibold" style={{ color: HOME_COLORS.primary }}>{surahNumber}</Text>
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
            {surahData.name}
            {type === "ayah" ? <Text style={{ color: HOME_COLORS.mutedForeground }}> :{ayahNumber}</Text> : null}
          </Text>
          <Text numberOfLines={1} className="text-[12px]" style={{ color: HOME_COLORS.mutedForeground }}>
            {surahData.meaning}
          </Text>
        </View>
        <View className="shrink-0 flex-row items-center gap-0.5">
          {reorder ? (
            <>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  setItemMenuId(menuOpen ? null : itemKey);
                }}
                className="rounded-lg p-1.5"
              >
                <MoreVerticalIcon size={14} color={menuOpen ? HOME_COLORS.primary : HOME_COLORS.mutedForeground} />
              </Pressable>
              {menuOpen ? (
                <>
                  <Pressable
                    disabled={!reorder.canUp}
                    onPress={(e) => {
                      e.stopPropagation();
                      moveItemInFolder(reorder.folderId, type, surahNumber, ayahNumber, -1);
                    }}
                    className="rounded-lg p-1.5"
                    style={{ opacity: reorder.canUp ? 1 : 0.25 }}
                  >
                    <ArrowUpIcon size={14} color={HOME_COLORS.mutedForeground} />
                  </Pressable>
                  <Pressable
                    disabled={!reorder.canDown}
                    onPress={(e) => {
                      e.stopPropagation();
                      moveItemInFolder(reorder.folderId, type, surahNumber, ayahNumber, 1);
                    }}
                    className="rounded-lg p-1.5"
                    style={{ opacity: reorder.canDown ? 1 : 0.25 }}
                  >
                    <ArrowDownIcon size={14} color={HOME_COLORS.mutedForeground} />
                  </Pressable>
                </>
              ) : null}
            </>
          ) : null}
          {inFolder ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setConfirmAction({
                  title: "Remove from folder",
                  description: `Remove "${label}" from this folder? It will return to the unfiled list.`,
                  confirmLabel: "Remove",
                  onConfirm: () => handleRemoveFromFolder(type, surahNumber, ayahNumber),
                });
              }}
              className="rounded-lg p-1.5"
            >
              <FolderMinusIcon size={14} color={HOME_COLORS.mutedForeground} />
            </Pressable>
          ) : (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                if (folders.length === 0) setShowCreateFolder(true);
                else if (folders.length === 1) handleMoveToFolder(folders[0]!.id, { type, surahNumber, ayahNumber });
                else setMoveItem({ type, surahNumber, ayahNumber });
              }}
              className="rounded-lg p-1.5"
            >
              <FolderPlusIcon size={14} color={HOME_COLORS.mutedForeground} />
            </Pressable>
          )}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              setConfirmAction({
                title: "Delete bookmark",
                description: `Permanently delete the bookmark for "${label}"? This cannot be undone.`,
                confirmLabel: "Delete",
                onConfirm: () => handleDeleteBookmark(type, surahNumber, ayahNumber),
              });
            }}
            className="rounded-lg p-1.5"
          >
            <Trash2Icon size={14} color={HOME_COLORS.mutedForeground} />
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <Modal visible={open} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View className="flex-1" style={{ backgroundColor: HOME_COLORS.background }}>
        <BackgroundLayer />

        <View
          className="mx-auto w-full max-w-[512px] flex-1"
          style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
        >
          {/* Close button */}
          <View className="flex-row justify-end p-4">
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close menu"
              className="rounded-2xl border p-2"
              style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
            >
              <XIcon size={20} color={HOME_COLORS.foreground} />
            </Pressable>
          </View>

          {/* Tabs */}
          <View className="px-4">
            <View
              className="mb-4 h-12 w-full flex-row rounded-2xl border p-1"
              style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
            >
              {(
                [
                  { id: "daily", label: "Daily Ayah", Icon: BookOpenIcon },
                  { id: "history", label: "History", Icon: HistoryIcon },
                  { id: "bookmarks", label: "Bookmarks", Icon: BookmarkIcon },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => changeTab(id)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl"
                    style={{ backgroundColor: active ? HOME_COLORS.primary : "transparent" }}
                  >
                    <Icon
                      size={14}
                      color={active ? HOME_COLORS.primaryForeground : HOME_COLORS.mutedForeground}
                      fill={id === "bookmarks" && active ? HOME_COLORS.primaryForeground : "none"}
                    />
                    <Text
                      className="text-[12px] font-medium"
                      style={{ color: active ? HOME_COLORS.primaryForeground : HOME_COLORS.mutedForeground }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Tab content */}
          <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: 32 }}>
            {activeTab === "daily" ? (
              loadingAyah && !dailyAyah ? (
                <View
                  className="mx-auto w-full max-w-[384px] items-center rounded-2xl border p-6"
                  style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                >
                  <ActivityIndicator color={HOME_COLORS.primary} />
                </View>
              ) : dailyAyah ? (
                <Pressable
                  onPress={() => navigateToSurah(dailyAyah.surahNumber, dailyAyah.ayahNumber)}
                  className="mx-auto w-full max-w-[384px] rounded-2xl border p-6"
                  style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                >
                  <View className="mb-4 flex-row items-center justify-between">
                    <View>
                      <Text className="text-[12px] uppercase tracking-wider" style={{ color: HOME_COLORS.mutedForeground }}>
                        Daily Ayah
                      </Text>
                      <Text className="mt-0.5 text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
                        {surahByNumber(dailyAyah.surahNumber)?.name} • Ayah {dailyAyah.ayahNumber}
                      </Text>
                    </View>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        void loadDailyAyah(true);
                      }}
                      className="rounded-xl border p-2"
                      style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.cardBorder }}
                    >
                      <RefreshCwIcon size={16} color={HOME_COLORS.mutedForeground} />
                    </Pressable>
                  </View>

                  {dailyAyah.arabicText ? (
                    <Text
                      className="mb-5 text-right"
                      style={{
                        fontFamily: QURAN_FONT,
                        fontSize: 24,
                        lineHeight: 52,
                        color: HOME_COLORS.foreground,
                        writingDirection: "rtl",
                      }}
                    >
                      {dailyAyah.arabicText}
                    </Text>
                  ) : null}

                  {dailyAyah.translation ? (
                    <Text className="text-[14px] italic leading-relaxed" style={{ color: HOME_COLORS.mutedForeground }}>
                      "{dailyAyah.translation}"
                    </Text>
                  ) : null}

                  <View className="mt-4 flex-row items-center gap-1.5">
                    <Text className="text-[12px] font-medium" style={{ color: HOME_COLORS.primary }}>
                      Open in Surah
                    </Text>
                    <ChevronRightIcon size={14} color={HOME_COLORS.primary} />
                  </View>
                </Pressable>
              ) : (
                <Text className="py-20 text-center" style={{ color: HOME_COLORS.mutedForeground }}>
                  Could not load daily ayah
                </Text>
              )
            ) : null}

            {activeTab === "history" ? (
              resolvedHistory.length === 0 ? (
                <Text className="py-20 text-center text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>
                  No history yet
                </Text>
              ) : (
                <View className="mx-auto w-full max-w-[384px] gap-2">
                  {resolvedHistory.map((h, i) => (
                    <Pressable
                      key={`${h.surahNumber}-${i}`}
                      onPress={() => navigateToSurah(h.surahNumber)}
                      className="w-full flex-row items-center gap-3 rounded-2xl border p-3"
                      style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.cardBorder }}
                    >
                      <View
                        className="h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                        style={{ backgroundColor: HOME_COLORS.primarySoftBg, borderColor: HOME_COLORS.primarySoftBorder }}
                      >
                        <Text className="text-[12px] font-semibold" style={{ color: HOME_COLORS.primary }}>
                          {h.surahNumber}
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className="text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
                          {h.surah.name}
                        </Text>
                        <Text numberOfLines={1} className="text-[12px]" style={{ color: HOME_COLORS.mutedForeground }}>
                          {h.surah.meaning}
                        </Text>
                      </View>
                      <View className="shrink-0 items-end">
                        <Text style={{ fontFamily: QURAN_FONT, fontSize: 14, color: HOME_COLORS.primary }}>
                          {h.surah.arabic}
                        </Text>
                        <Text className="text-[10px]" style={{ color: HOME_COLORS.mutedForeground }}>
                          {formatTime(h.timestamp)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )
            ) : null}

            {activeTab === "bookmarks" ? (
              bookmarkedSurahObjects.length === 0 && resolvedAyahBookmarks.length === 0 && pageBookmarks.length === 0 ? (
                <View className="items-center py-20">
                  <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>
                    No bookmarks yet
                  </Text>
                  <Text className="mt-1 text-center text-[12px]" style={{ color: HOME_COLORS.mutedForeground, opacity: 0.65 }}>
                    Pin ayahs, bookmark surahs or save mushaf pages to see them here
                  </Text>
                </View>
              ) : (
                <View className="mx-auto w-full max-w-[384px] gap-4">
                  {/* New Folder */}
                  <Pressable
                    onPress={() => setShowCreateFolder(true)}
                    className="w-full flex-row items-center gap-2 rounded-2xl border border-dashed p-3"
                    style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                  >
                    <FolderPlusIcon size={16} color={HOME_COLORS.mutedForeground} />
                    <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>
                      New Folder
                    </Text>
                  </Pressable>

                  {/* Folders */}
                  {folders.map((folder, folderIdx) => {
                    const isOpen = openFolderIds.has(folder.id);
                    const contents = getFolderContents(folder.id);
                    return (
                      <View
                        key={folder.id}
                        className="overflow-hidden rounded-2xl border"
                        style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                      >
                        <Pressable
                          onPress={() => toggleFolder(folder.id)}
                          className="flex-row items-center gap-3 p-3"
                        >
                          {isOpen ? (
                            <FolderOpenIcon size={18} color={HOME_COLORS.primary} />
                          ) : (
                            <FolderIcon size={18} color={HOME_COLORS.primary} />
                          )}
                          <View className="min-w-0 flex-1">
                            <Text numberOfLines={1} className="text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
                              {folder.name}
                            </Text>
                            <Text className="text-[10px]" style={{ color: HOME_COLORS.mutedForeground }}>
                              {contents.length} item{contents.length !== 1 ? "s" : ""}
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-0.5">
                            <Pressable
                              onPress={(e) => {
                                e.stopPropagation();
                                setFolderMenuId(folderMenuId === folder.id ? null : folder.id);
                              }}
                              className="rounded-lg p-1.5"
                            >
                              <MoreVerticalIcon size={14} color={HOME_COLORS.mutedForeground} />
                            </Pressable>
                            <View style={{ transform: [{ rotate: isOpen ? "180deg" : "0deg" }] }}>
                              <ChevronDownIcon size={14} color={HOME_COLORS.mutedForeground} />
                            </View>
                          </View>
                        </Pressable>

                        {folderMenuId === folder.id ? (
                          <View className="flex-row flex-wrap items-center gap-2 px-3 pb-2">
                            <Pressable
                              disabled={folderIdx === 0}
                              onPress={() => moveFolder(folder.id, -1)}
                              className="flex-row items-center gap-1.5 rounded-lg px-3 py-1.5"
                              style={{ backgroundColor: HOME_COLORS.primarySoftBg, opacity: folderIdx === 0 ? 0.4 : 1 }}
                            >
                              <ArrowUpIcon size={12} color={HOME_COLORS.foreground} />
                              <Text className="text-[12px]" style={{ color: HOME_COLORS.foreground }}>Up</Text>
                            </Pressable>
                            <Pressable
                              disabled={folderIdx === folders.length - 1}
                              onPress={() => moveFolder(folder.id, 1)}
                              className="flex-row items-center gap-1.5 rounded-lg px-3 py-1.5"
                              style={{ backgroundColor: HOME_COLORS.primarySoftBg, opacity: folderIdx === folders.length - 1 ? 0.4 : 1 }}
                            >
                              <ArrowDownIcon size={12} color={HOME_COLORS.foreground} />
                              <Text className="text-[12px]" style={{ color: HOME_COLORS.foreground }}>Down</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => {
                                setEditingFolder(folder);
                                setEditFolderName(folder.name);
                                setFolderMenuId(null);
                              }}
                              className="flex-row items-center gap-1.5 rounded-lg px-3 py-1.5"
                              style={{ backgroundColor: HOME_COLORS.primarySoftBg }}
                            >
                              <PencilIcon size={12} color={HOME_COLORS.foreground} />
                              <Text className="text-[12px]" style={{ color: HOME_COLORS.foreground }}>Rename</Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                setConfirmAction({
                                  title: "Delete folder",
                                  description: `Delete folder "${folder.name}"? Bookmarks inside will return to the unfiled list.`,
                                  confirmLabel: "Delete",
                                  onConfirm: () => handleDeleteFolder(folder.id),
                                })
                              }
                              className="flex-row items-center gap-1.5 rounded-lg px-3 py-1.5"
                              style={{ backgroundColor: HOME_COLORS.destructiveSoftBg }}
                            >
                              <Trash2Icon size={12} color={HOME_COLORS.destructive} />
                              <Text className="text-[12px]" style={{ color: HOME_COLORS.destructive }}>Delete</Text>
                            </Pressable>
                          </View>
                        ) : null}

                        {isOpen ? (
                          <View className="gap-1.5 px-2 pb-2">
                            {contents.length === 0 ? (
                              <Text className="py-4 text-center text-[12px]" style={{ color: HOME_COLORS.mutedForeground }}>
                                Tap folder+ on a bookmark to add it here
                              </Text>
                            ) : (
                              contents.map((item, i) =>
                                renderBookmarkItem(item.type, item.surahNumber, item.surah, item.ayahNumber, true, {
                                  folderId: folder.id,
                                  canUp: i > 0,
                                  canDown: i < contents.length - 1,
                                }),
                              )
                            )}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}

                  {/* Unfiled surahs */}
                  {unfiledSurahs.length > 0 ? (
                    <View>
                      <Text className="mb-2 px-1 text-[12px] uppercase tracking-wider" style={{ color: HOME_COLORS.mutedForeground }}>
                        Surahs
                      </Text>
                      <View className="gap-1.5">
                        {unfiledSurahs.map((s) => renderBookmarkItem("surah", s.number, s))}
                      </View>
                    </View>
                  ) : null}

                  {/* Unfiled ayahs */}
                  {unfiledAyahs.length > 0 ? (
                    <View>
                      <Text className="mb-2 px-1 text-[12px] uppercase tracking-wider" style={{ color: HOME_COLORS.mutedForeground }}>
                        Ayahs
                      </Text>
                      <View className="gap-1.5">
                        {unfiledAyahs.map((b) => renderBookmarkItem("ayah", b.surahNumber, b.surah, b.ayahNumber))}
                      </View>
                    </View>
                  ) : null}

                  {/* Mushaf pages */}
                  {pageBookmarks.length > 0 ? (
                    <View>
                      <Text className="mb-2 px-1 text-[12px] uppercase tracking-wider" style={{ color: HOME_COLORS.mutedForeground }}>
                        Mushaf Pages
                      </Text>
                      <View className="gap-1.5">
                        {pageBookmarks.map((pb) => {
                          const s = surahByNumber(pb.surahNumber);
                          return (
                            <View
                              key={pb.page}
                              className="flex-row items-center gap-3 rounded-2xl border p-3"
                              style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                            >
                              <Pressable
                                onPress={() => {
                                  onClose();
                                  router.push({ pathname: "/mushaf", params: { page: String(pb.page) } });
                                }}
                                className="flex-1 flex-row items-center gap-3"
                              >
                                <View
                                  className="h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                                  style={{ backgroundColor: HOME_COLORS.primarySoftBg }}
                                >
                                  <BookOpenIcon size={16} color={HOME_COLORS.primary} />
                                </View>
                                <View className="min-w-0 flex-1">
                                  <Text numberOfLines={1} className="text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
                                    Page {pb.page}
                                  </Text>
                                  <Text numberOfLines={1} className="text-[11px]" style={{ color: HOME_COLORS.mutedForeground }}>
                                    {s ? s.name : `Surah ${pb.surahNumber}`}
                                  </Text>
                                </View>
                              </Pressable>
                              <Pressable onPress={() => removePageBookmark(pb.page)} className="rounded-lg p-1.5">
                                <Trash2Icon size={14} color={HOME_COLORS.mutedForeground} />
                              </Pressable>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>
              )
            ) : null}
          </ScrollView>
        </View>

        {/* Create Folder Dialog */}
        <Modal visible={showCreateFolder} transparent animationType="fade" onRequestClose={() => setShowCreateFolder(false)}>
          <View className="flex-1 items-center justify-center bg-black/60 px-6">
            <View
              className="w-full max-w-[320px] rounded-2xl border p-5"
              style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.border }}
            >
              <Text className="text-[16px] font-semibold" style={{ color: HOME_COLORS.foreground }}>New Folder</Text>
              <TextInput
                value={newFolderName}
                onChangeText={setNewFolderName}
                placeholder="Folder name"
                placeholderTextColor={HOME_COLORS.mutedForeground}
                autoFocus
                onSubmitEditing={handleCreateFolder}
                className="mt-3 h-10 rounded-xl border px-3 text-[15px]"
                style={{
                  backgroundColor: HOME_COLORS.background,
                  borderColor: HOME_COLORS.border,
                  color: HOME_COLORS.foreground,
                }}
              />
              <View className="mt-4 flex-row justify-end gap-2">
                <Pressable onPress={() => setShowCreateFolder(false)} className="rounded-lg px-3 py-2">
                  <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={!newFolderName.trim()}
                  onPress={handleCreateFolder}
                  className="rounded-lg px-4 py-2"
                  style={{ backgroundColor: HOME_COLORS.primary, opacity: newFolderName.trim() ? 1 : 0.5 }}
                >
                  <Text className="text-[14px] font-semibold" style={{ color: HOME_COLORS.primaryForeground }}>Create</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Rename Folder Dialog */}
        <Modal visible={Boolean(editingFolder)} transparent animationType="fade" onRequestClose={() => setEditingFolder(null)}>
          <View className="flex-1 items-center justify-center bg-black/60 px-6">
            <View
              className="w-full max-w-[320px] rounded-2xl border p-5"
              style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.border }}
            >
              <Text className="text-[16px] font-semibold" style={{ color: HOME_COLORS.foreground }}>Rename Folder</Text>
              <TextInput
                value={editFolderName}
                onChangeText={setEditFolderName}
                placeholder="Folder name"
                placeholderTextColor={HOME_COLORS.mutedForeground}
                autoFocus
                onSubmitEditing={handleRenameFolder}
                className="mt-3 h-10 rounded-xl border px-3 text-[15px]"
                style={{
                  backgroundColor: HOME_COLORS.background,
                  borderColor: HOME_COLORS.border,
                  color: HOME_COLORS.foreground,
                }}
              />
              <View className="mt-4 flex-row justify-end gap-2">
                <Pressable onPress={() => setEditingFolder(null)} className="rounded-lg px-3 py-2">
                  <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={!editFolderName.trim()}
                  onPress={handleRenameFolder}
                  className="rounded-lg px-4 py-2"
                  style={{ backgroundColor: HOME_COLORS.primary, opacity: editFolderName.trim() ? 1 : 0.5 }}
                >
                  <Text className="text-[14px] font-semibold" style={{ color: HOME_COLORS.primaryForeground }}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Move to Folder Dialog */}
        <Modal visible={Boolean(moveItem)} transparent animationType="fade" onRequestClose={() => setMoveItem(null)}>
          <View className="flex-1 items-center justify-center bg-black/60 px-6">
            <View
              className="w-full max-w-[320px] rounded-2xl border p-5"
              style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.border }}
            >
              <Text className="mb-3 text-[16px] font-semibold" style={{ color: HOME_COLORS.foreground }}>Move to Folder</Text>
              <View className="gap-2">
                {folders.map((folder) => (
                  <Pressable
                    key={folder.id}
                    onPress={() => handleMoveToFolder(folder.id)}
                    className="flex-row items-center gap-3 rounded-2xl border p-3"
                    style={{ backgroundColor: HOME_COLORS.menuCardBg, borderColor: HOME_COLORS.cardBorder }}
                  >
                    <View
                      className="h-8 w-8 items-center justify-center rounded-lg border"
                      style={{ backgroundColor: HOME_COLORS.primarySoftBg, borderColor: HOME_COLORS.primarySoftBorder }}
                    >
                      <FolderIcon size={14} color={HOME_COLORS.primary} />
                    </View>
                    <Text className="text-[14px] font-medium" style={{ color: HOME_COLORS.foreground }}>
                      {folder.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => setMoveItem(null)} className="mt-3 self-end px-3 py-2">
                <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* Confirm Action Dialog */}
        <Modal visible={Boolean(confirmAction)} transparent animationType="fade" onRequestClose={() => setConfirmAction(null)}>
          <View className="flex-1 items-center justify-center bg-black/60 px-6">
            <View
              className="w-full max-w-[320px] rounded-2xl border p-5"
              style={{ backgroundColor: HOME_COLORS.card, borderColor: HOME_COLORS.border }}
            >
              <Text className="text-[16px] font-semibold" style={{ color: HOME_COLORS.foreground }}>
                {confirmAction?.title}
              </Text>
              <Text className="mt-2 text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>
                {confirmAction?.description}
              </Text>
              <View className="mt-4 flex-row justify-end gap-2">
                <Pressable onPress={() => setConfirmAction(null)} className="rounded-lg px-3 py-2">
                  <Text className="text-[14px]" style={{ color: HOME_COLORS.mutedForeground }}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    confirmAction?.onConfirm();
                    setConfirmAction(null);
                  }}
                  className="rounded-lg px-4 py-2"
                  style={{ backgroundColor: HOME_COLORS.destructive }}
                >
                  <Text className="text-[14px] font-semibold" style={{ color: "#ffffff" }}>
                    {confirmAction?.confirmLabel ?? "Confirm"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

export default NomadMenu;
