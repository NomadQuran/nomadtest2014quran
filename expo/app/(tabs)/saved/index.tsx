import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { juzOfPage } from "@/lib/mushaf-data";
import { togglePageBookmark, usePreferences, type PageBookmark } from "@/lib/preferences";
import { arabicVerses, QURAN_FONT } from "@/lib/quran";
import { toggleSaved, useReading, type VerseRef } from "@/lib/reading";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function SavedVerseRow({ verse }: { verse: VerseRef }) {
  const colors = useThemeColors();
  const toast = useToast();
  const surah = surahByNumber(verse.surah);
  const arabic = arabicVerses(verse.surah)[verse.ayah - 1] ?? "";
  if (!surah) return null;
  const label = `${surah.name}, verse ${verse.ayah}`;
  return (
    <View className="flex-row items-center pl-margin pr-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${label}`}
        onPress={() => router.push({ pathname: "/surah/[id]", params: { id: String(verse.surah), ayah: String(verse.ayah) } })}
        className="min-h-[64px] flex-1 justify-center py-item active:opacity-70"
      >
        <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{label}</Text>
        <Text
          numberOfLines={2}
          className="mt-stack text-right text-foreground"
          style={{ fontFamily: QURAN_FONT, fontSize: 22, lineHeight: 42, writingDirection: "rtl" }}
        >
          {arabic}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label} from saved`}
        onPress={() => {
          tick();
          toggleSaved(verse);
          toast.show({ message: "Removed from saved", action: { label: "Undo", onPress: () => toggleSaved(verse) } });
        }}
        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
      >
        <SymbolView {...symbolProps("bookmark.fill")} tintColor={colors.primary} size={22} />
      </Pressable>
    </View>
  );
}

function SavedPageRow({ bookmark }: { bookmark: PageBookmark }) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center pl-margin pr-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open Mushaf page ${bookmark.page}`}
        onPress={() => router.push({ pathname: "/mushaf", params: { page: String(bookmark.page) } })}
        className="min-h-[64px] flex-1 justify-center py-item active:opacity-70"
      >
        <Text className="text-[17px] font-semibold text-foreground">Page {bookmark.page}</Text>
        <Text className="mt-inline text-[13px] text-muted-foreground">
          Juz {juzOfPage(bookmark.page)} · {bookmark.edition === "madani_1405" ? "Madani 1405" : "Madani 1421"}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove page ${bookmark.page} bookmark`}
        onPress={() => {
          tick();
          togglePageBookmark(bookmark.page, bookmark.edition);
        }}
        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
      >
        <SymbolView {...symbolProps("bookmark.fill")} tintColor={colors.primary} size={22} />
      </Pressable>
    </View>
  );
}

const Separator = () => <View className="mx-margin h-hairline bg-border" />;

export default function SavedScreen() {
  const { saved } = useReading();
  const { pageBookmarks } = usePreferences();
  const clearance = useTabBarClearance();
  const [segment, setSegment] = useState<"verses" | "pages">("verses");

  const orderedVerses = useMemo(() => [...saved].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah), [saved]);
  const orderedPages = useMemo(
    () => [...pageBookmarks].sort((a, b) => b.timestamp - a.timestamp),
    [pageBookmarks],
  );

  const header = (
    <View className="px-margin pb-item pt-item">
      <View className="flex-row rounded-control bg-secondary p-inline">
        {(
          [
            { id: "verses", label: `Verses (${orderedVerses.length})` },
            { id: "pages", label: `Mushaf Pages (${orderedPages.length})` },
          ] as const
        ).map((item) => {
          const active = segment === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                tick();
                setSegment(item.id);
              }}
              className={
                active
                  ? "flex-1 items-center rounded-control bg-primary py-stack"
                  : "flex-1 items-center rounded-control py-stack"
              }
            >
              <Text
                className={
                  active ? "text-[14px] font-semibold text-primary-foreground" : "text-[14px] font-semibold text-muted-foreground"
                }
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  if (segment === "pages") {
    return (
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        data={orderedPages}
        keyExtractor={(b) => `${b.edition}:${b.page}`}
        renderItem={({ item }) => <SavedPageRow bookmark={item} />}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            title="No saved Mushaf pages yet"
            description="Open the Mushaf tab and tap the bookmark icon on any page."
            action={{ label: "Open Mushaf", onPress: () => router.navigate("/mushaf") }}
          />
        }
        contentContainerStyle={[readable, { paddingBottom: clearance, flexGrow: 1 }]}
      />
    );
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={orderedVerses}
      keyExtractor={(verse) => `${verse.surah}:${verse.ayah}`}
      renderItem={({ item }) => <SavedVerseRow verse={item} />}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          title="No saved verses yet"
          description="Tap the bookmark beside a verse to keep it here."
          action={{ label: "Open the Quran", onPress: () => router.navigate("/") }}
        />
      }
      contentContainerStyle={[readable, { paddingBottom: clearance, flexGrow: 1 }]}
    />
  );
}
