import { router } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PlayerBar } from "@/components/player-bar";
import { readable } from "@/lib/layout";
import { usePlayer } from "@/lib/player";
import { QURAN_FONT } from "@/lib/quran";
import { useReading } from "@/lib/reading";
import { surahByNumber, surahs, type Surah } from "@/lib/surahs";

function openSurah(surah: number, ayah?: number) {
  router.push({ pathname: "/surah/[id]", params: ayah ? { id: String(surah), ayah: String(ayah) } : { id: String(surah) } });
}

/** Where the reader stopped, set in the mushaf's own lettering. */
function Continue() {
  const { lastRead } = useReading();
  const surah = surahByNumber(lastRead?.surah ?? 1);
  if (!surah) return null;
  return (
    <View className="px-margin pb-group pt-item">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          lastRead ? `Continue ${surah.name}, verse ${lastRead.ayah}` : `Begin reading with ${surah.name}`
        }
        onPress={() => openSurah(surah.number, lastRead?.ayah)}
        className="active:opacity-80"
      >
        <Text
          className="text-right text-primary"
          style={{ fontFamily: QURAN_FONT, fontSize: 64, lineHeight: 104, writingDirection: "rtl" }}
        >
          {surah.arabic}
        </Text>
        <View className="mt-stack flex-row items-center gap-item">
          <View className="flex-1">
            <Text className="text-[22px] font-semibold leading-[28px] text-foreground">{surah.name}</Text>
            <Text className="mt-inline text-[15px] leading-[20px] text-muted-foreground">
              {lastRead ? `Verse ${lastRead.ayah} of ${surah.ayahs}` : surah.meaning}
            </Text>
          </View>
          <View className="min-h-[44px] items-center justify-center rounded-control bg-primary px-margin">
            <Text className="text-[17px] font-semibold text-primary-foreground">{lastRead ? "Continue" : "Begin"}</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function SurahRow({ surah }: { surah: Surah }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${surah.name}, ${surah.meaning}, ${surah.ayahs} verses`}
      onPress={() => openSurah(surah.number)}
      className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <Text className="w-[32px] text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {surah.number}
      </Text>
      <View className="flex-1">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{surah.name}</Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">
          {surah.meaning}, {surah.ayahs} verses
        </Text>
      </View>
      <Text className="text-foreground" style={{ fontFamily: QURAN_FONT, fontSize: 24, lineHeight: 44 }}>
        {surah.arabic}
      </Text>
    </Pressable>
  );
}

const Separator = () => <View className="ml-[64px] mr-margin h-hairline bg-border" />;

/** The recitation in progress leads the screen, so it can be paused or stopped from outside the surah. */
function Header() {
  const { now } = usePlayer();
  return (
    <View>
      {now ? (
        <View className="px-margin pb-item pt-item">
          <PlayerBar />
        </View>
      ) : null}
      <Continue />
    </View>
  );
}

export default function QuranScreen() {
  const clearance = useTabBarClearance();
  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={surahs}
      keyExtractor={(surah) => String(surah.number)}
      renderItem={({ item }) => <SurahRow surah={item} />}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={<Header />}
      contentContainerStyle={[readable, { paddingBottom: clearance }]}
      initialNumToRender={14}
    />
  );
}
