import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { SegmentedControl } from "@/components/native";
import { PlayerBar } from "@/components/player-bar";
import { JUZ_STARTS, parseReference, searchSurahs, type Place } from "@/lib/browse";
import { readable } from "@/lib/layout";
import { usePlayer } from "@/lib/player";
import { QURAN_FONT } from "@/lib/quran";
import { useReading } from "@/lib/reading";
import { surahByNumber, surahs, type Surah } from "@/lib/surahs";

type Browse = "surahs" | "juz";
type Row =
  | { kind: "surah"; surah: Surah }
  | { kind: "juz"; juz: number; surah: Surah; ayah: number }
  | { kind: "verse"; surah: Surah; ayah: number };

const BROWSE: { label: string; value: Browse }[] = [
  { label: "Surahs", value: "surahs" },
  { label: "Juz", value: "juz" },
];

const surahRows: Row[] = surahs.map((surah) => ({ kind: "surah", surah }));
const juzRows: Row[] = JUZ_STARTS.flatMap((start): Row[] => {
  const surah = surahByNumber(start.surah);
  return surah ? [{ kind: "juz", juz: start.juz, surah, ayah: start.ayah }] : [];
});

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

/** One of the 30 parts, opening at the verse it begins with. */
function JuzRow({ juz, surah, ayah }: { juz: number; surah: Surah; ayah: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Juz ${juz}, begins at ${surah.name}, verse ${ayah}`}
      onPress={() => openSurah(surah.number, ayah)}
      className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <Text className="w-[32px] text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {juz}
      </Text>
      <View className="flex-1">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground">Juz {juz}</Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">
          Begins at {surah.name} {surah.number}:{ayah}
        </Text>
      </View>
      <Text className="text-foreground" style={{ fontFamily: QURAN_FONT, fontSize: 24, lineHeight: 44 }}>
        {surah.arabic}
      </Text>
    </Pressable>
  );
}

/** A verse typed into the search, such as 2:255. */
function VerseResult({ surah, ayah }: { surah: Surah; ayah: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Go to ${surah.name}, verse ${ayah}`}
      onPress={() => openSurah(surah.number, ayah)}
      className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <View className="flex-1">
        <Text className="text-[17px] font-semibold leading-[22px] text-primary">
          Go to {surah.name} {surah.number}:{ayah}
        </Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">
          Verse {ayah} of {surah.ayahs}
        </Text>
      </View>
    </Pressable>
  );
}

const Separator = () => <View className="ml-[64px] mr-margin h-hairline bg-border" />;

/** The recitation in progress leads the screen, then where the reader stopped, then the way the list is arranged. */
function Header({ browse, onBrowse }: { browse: Browse; onBrowse: (value: Browse) => void }) {
  const { now } = usePlayer();
  return (
    <View>
      {now ? (
        <View className="px-margin pb-item pt-item">
          <PlayerBar />
        </View>
      ) : null}
      <Continue />
      <View className="px-margin pb-item">
        <SegmentedControl options={BROWSE} value={browse} onChange={onBrowse} />
      </View>
    </View>
  );
}

function rowKey(row: Row): string {
  if (row.kind === "juz") return `juz-${row.juz}`;
  if (row.kind === "verse") return `verse-${row.surah.number}-${row.ayah}`;
  return `surah-${row.surah.number}`;
}

function results(query: string): Row[] {
  const place: Place | null = parseReference(query);
  const surah = place ? surahByNumber(place.surah) : undefined;
  const verse: Row[] = place && surah ? [{ kind: "verse", surah, ayah: place.ayah }] : [];
  // A typed verse is the answer on its own; the surah list would only repeat its surah beneath it.
  if (verse.length > 0) return verse;
  return searchSurahs(query).map((found): Row => ({ kind: "surah", surah: found }));
}

export default function QuranScreen() {
  const clearance = useTabBarClearance();
  const [query, setQuery] = useState("");
  const [browse, setBrowse] = useState<Browse>("surahs");
  const searching = query.trim().length > 0;

  const search = useMemo(
    () => ({
      headerSearchBarOptions: {
        placeholder: "Surah, or a verse like 2:255",
        hideWhenScrolling: false,
        onChangeText: (event: { nativeEvent: { text: string } }) => setQuery(event.nativeEvent.text),
        onCancelButtonPress: () => setQuery(""),
        onClose: () => setQuery(""),
      },
    }),
    [],
  );

  const rows = useMemo(
    () => (searching ? results(query) : browse === "juz" ? juzRows : surahRows),
    [searching, query, browse],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={search} />
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={rows}
        keyExtractor={rowKey}
        renderItem={({ item }) =>
          item.kind === "juz" ? (
            <JuzRow juz={item.juz} surah={item.surah} ayah={item.ayah} />
          ) : item.kind === "verse" ? (
            <VerseResult surah={item.surah} ayah={item.ayah} />
          ) : (
            <SurahRow surah={item.surah} />
          )
        }
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={searching ? undefined : <Header browse={browse} onBrowse={setBrowse} />}
        ListEmptyComponent={
          <View className="px-margin pt-group">
            <Text className="text-center text-[17px] leading-[22px] text-foreground">Nothing matches that.</Text>
            <Text className="mt-stack text-center text-[15px] leading-[20px] text-muted-foreground">
              Try a surah's name or number, or a verse such as 2:255.
            </Text>
          </View>
        }
        contentContainerStyle={[readable, { paddingBottom: clearance }]}
        initialNumToRender={14}
      />
    </KeyboardAvoidingView>
  );
}
