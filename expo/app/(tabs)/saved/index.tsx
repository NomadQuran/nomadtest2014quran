import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { arabicVerses, QURAN_FONT } from "@/lib/quran";
import { toggleSaved, useReading, type VerseRef } from "@/lib/reading";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function SavedRow({ verse }: { verse: VerseRef }) {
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

const Separator = () => <View className="mx-margin h-hairline bg-border" />;

export default function SavedScreen() {
  const { saved } = useReading();
  const clearance = useTabBarClearance();
  const ordered = useMemo(() => [...saved].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah), [saved]);
  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={ordered}
      keyExtractor={(verse) => `${verse.surah}:${verse.ayah}`}
      renderItem={({ item }) => <SavedRow verse={item} />}
      ItemSeparatorComponent={Separator}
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
