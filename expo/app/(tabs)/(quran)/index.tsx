/**
 * Exact 1:1 port of src/pages/Index.tsx (Homepage / Surah list tab).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { BackgroundLayer, HOME_COLORS } from "@/components/home/BackgroundLayer";
import { ArrowRightIcon, SearchIcon } from "@/components/home/HomeIcons";
import { IslamicFrame } from "@/components/home/IslamicFrame";
import { NomadMenu } from "@/components/home/NomadMenu";
import SurahCard from "@/components/surah/SurahCard";
import {
  HOME_SCROLL_KEY,
  hydrateBookmarksFromCloud,
  loadMemorizationProgress,
  readJson,
  recordSurahVisit,
  subscribeBookmarks,
  SURAH_BOOKMARKS_KEY,
  syncBookmarkField,
  writeJson,
  type MemorizationProgressItem,
} from "@/lib/home-sync";
import { QURAN_FONT } from "@/lib/quran";
import { surahs, type Surah } from "@/lib/surahs";

const TEXT_SHADOW = {
  textShadowColor: "rgba(20, 27, 22, 0.8)",
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 8,
} as const;

const ListSeparator = () => <View style={{ height: 12 }} />;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [nomadMenuOpen, setNomadMenuOpen] = useState(false);
  const [bookmarkedSurahs, setBookmarkedSurahs] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<MemorizationProgressItem[]>([]);

  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load initial bookmarks, hydrate from Supabase, and load memorization progress
  useEffect(() => {
    let active = true;

    const loadBookmarks = async () => {
      const stored = await readJson<number[]>(SURAH_BOOKMARKS_KEY, []);
      if (active && Array.isArray(stored)) {
        setBookmarkedSurahs(new Set(stored));
      }
    };

    void loadBookmarks();
    void hydrateBookmarksFromCloud();
    void loadMemorizationProgress().then((items) => {
      if (active) setProgress(items);
    });

    const unsub = subscribeBookmarks(() => {
      void loadBookmarks();
    });

    return () => {
      active = false;
      unsub();
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  const toggleBookmark = useCallback((surahNumber: number) => {
    setBookmarkedSurahs((prev) => {
      const next = new Set(prev);
      if (next.has(surahNumber)) {
        next.delete(surahNumber);
      } else {
        next.add(surahNumber);
      }
      const arr = [...next];
      void writeJson(SURAH_BOOKMARKS_KEY, arr);
      syncBookmarkField("surah_bookmarks", arr);
      return next;
    });
  }, []);

  const handleSurahPress = useCallback((surahNumber: number) => {
    void recordSurahVisit(surahNumber);
    router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber) } });
  }, []);

  // Parse references like "110:3", "110 3", "110.3"
  const ayahRef = useMemo(() => {
    const m = searchQuery.trim().match(/^(\d{1,3})\s*[:.\-\s]\s*(\d{1,3})$/);
    if (!m) return null;
    const surahNumber = parseInt(m[1]!, 10);
    const ayahNumber = parseInt(m[2]!, 10);
    const surah = surahs.find((s) => s.number === surahNumber);
    if (!surah || ayahNumber < 1 || ayahNumber > surah.ayahs) return null;
    return { surah, ayahNumber };
  }, [searchQuery]);

  const goToRef = useCallback(() => {
    if (ayahRef) {
      void recordSurahVisit(ayahRef.surah.number);
      router.push({
        pathname: "/surah/[id]",
        params: { id: String(ayahRef.surah.number), ayah: String(ayahRef.ayahNumber) },
      });
    }
  }, [ayahRef]);

  const filteredSurahs = useMemo(() => {
    if (!searchQuery.trim()) return surahs;
    if (ayahRef) return [ayahRef.surah];

    const query = searchQuery.toLowerCase();
    return surahs.filter(
      (surah) =>
        surah.name.toLowerCase().includes(query) ||
        surah.arabic.includes(searchQuery) ||
        surah.number.toString().includes(query),
    );
  }, [searchQuery, ayahRef]);

  // Pre-compute progress for all surahs once (O(n) instead of O(n*m))
  const surahProgressMap = useMemo(() => {
    const map = new Map<number, number>();

    const progressBySurah = new Map<number, number>();
    for (const p of progress) {
      if (p.level >= 3) {
        progressBySurah.set(p.surahNumber, (progressBySurah.get(p.surahNumber) || 0) + 1);
      }
    }

    for (const surah of surahs) {
      const count = progressBySurah.get(surah.number) || 0;
      map.set(surah.number, Math.round((count / surah.ayahs) * 100));
    }

    return map;
  }, [progress]);

  // Throttled scroll position save
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    if (scrollTimeoutRef.current) return;
    scrollTimeoutRef.current = setTimeout(() => {
      void writeJson(HOME_SCROLL_KEY, offsetY);
      scrollTimeoutRef.current = null;
    }, 100);
  }, []);

  const renderSurahItem = useCallback(
    ({ item, index }: { item: Surah; index: number }) => (
      <View className="mx-auto w-full max-w-[512px] px-4">
        <SurahCard
          surah={item}
          progress={surahProgressMap.get(item.number) || 0}
          index={index}
          isBookmarked={bookmarkedSurahs.has(item.number)}
          onPress={handleSurahPress}
          onToggleBookmark={toggleBookmark}
        />
      </View>
    ),
    [bookmarkedSurahs, handleSurahPress, surahProgressMap, toggleBookmark],
  );

  const listHeader = useMemo(
    () => (
      <View style={{ paddingTop: insets.top }}>
        {/* Ornamental Header */}
        <View className="items-center px-6 pb-4 pt-8">
          <Pressable
            onPress={() => setNomadMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open Nomad menu"
            className="active:scale-95"
          >
            <IslamicFrame className="px-12">
              <Text
                className="text-[30px] font-bold uppercase"
                style={{
                  color: HOME_COLORS.foreground,
                  letterSpacing: 9,
                  ...TEXT_SHADOW,
                }}
              >
                NOMAD
              </Text>
            </IslamicFrame>
          </Pressable>
        </View>

        <View className="mx-auto w-full max-w-[512px] px-4 pt-4">
          {/* Arabic Greeting */}
          <View className="mb-4 items-center px-6 py-4">
            <IslamicFrame className="px-10">
              <Text
                style={{
                  fontFamily: QURAN_FONT,
                  fontSize: 30,
                  lineHeight: 52,
                  color: HOME_COLORS.foreground,
                  writingDirection: "rtl",
                  ...TEXT_SHADOW,
                }}
              >
                السلام عليكم
              </Text>
            </IslamicFrame>
          </View>

          {/* Search */}
          <View className="mb-6">
            <View
              className="h-12 flex-row items-center rounded-[16px] border px-4"
              style={{
                backgroundColor: HOME_COLORS.searchBg,
                borderColor: searchFocused ? HOME_COLORS.primary : HOME_COLORS.border,
              }}
            >
              <View className="mr-3">
                <SearchIcon size={20} color={HOME_COLORS.mutedForeground} />
              </View>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onSubmitEditing={goToRef}
                returnKeyType="go"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Search surahs or 110:3..."
                placeholderTextColor={HOME_COLORS.mutedForeground}
                className="flex-1 text-[16px]"
                style={{ color: HOME_COLORS.foreground, paddingVertical: 0 }}
              />
            </View>

            {ayahRef ? (
              <Pressable
                onPress={goToRef}
                accessibilityRole="button"
                accessibilityLabel={`Go to ${ayahRef.surah.name} Ayah ${ayahRef.ayahNumber}`}
                className="mt-2 w-full flex-row items-center justify-between gap-3 rounded-[16px] border px-4 py-3 active:scale-[0.99]"
                style={{
                  backgroundColor: HOME_COLORS.primarySoftBg,
                  borderColor: HOME_COLORS.primarySoftBorder,
                }}
              >
                <Text className="flex-1 text-[14px]" style={{ color: HOME_COLORS.foreground }}>
                  Go to <Text className="font-semibold">{ayahRef.surah.name}</Text> · Ayah{" "}
                  {ayahRef.ayahNumber}
                </Text>
                <ArrowRightIcon size={16} color={HOME_COLORS.primary} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    ),
    [ayahRef, goToRef, insets.top, searchFocused, searchQuery],
  );

  const listEmpty = useMemo(
    () => (
      <View className="items-center py-12">
        <Text className="text-[15px]" style={{ color: HOME_COLORS.mutedForeground }}>
          No surahs found
        </Text>
      </View>
    ),
    [],
  );

  return (
    <View className="flex-1" style={{ backgroundColor: HOME_COLORS.background }}>
      <BackgroundLayer />

      <FlatList
        data={filteredSurahs}
        keyExtractor={(item) => String(item.number)}
        renderItem={renderSurahItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ItemSeparatorComponent={ListSeparator}
        initialNumToRender={14}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        contentContainerStyle={{
          paddingBottom: Math.max(80, tabBarClearance + 24),
        }}
      />

      <NomadMenu open={nomadMenuOpen} onClose={() => setNomadMenuOpen(false)} />
    </View>
  );
}
