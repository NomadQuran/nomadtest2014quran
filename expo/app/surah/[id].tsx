import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { arabicVerses, BISMILLAH, loadTranslation, QURAN_FONT, TRANSLATION } from "@/lib/quran";
import { isSaved, setLastRead, toggleSaved, useReading } from "@/lib/reading";
import { surahByNumber, type Surah } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Verse = { ayah: number; arabic: string };
type Translation = { state: "loading" } | { state: "failed" } | { state: "ready"; verses: string[] };

function SurahHeading({ surah, translation, onRetry }: { surah: Surah; translation: Translation; onRetry: () => void }) {
  return (
    <View className="items-center px-margin pb-group pt-inset">
      <Text className="text-primary" style={{ fontFamily: QURAN_FONT, fontSize: 52, lineHeight: 88 }}>
        {surah.arabic}
      </Text>
      <Text className="text-[22px] font-semibold leading-[28px] text-foreground">{surah.name}</Text>
      <Text className="mt-inline text-center text-[15px] leading-[20px] text-muted-foreground">
        {surah.meaning}, {surah.ayahs} verses, revealed in {surah.place}
      </Text>
      {surah.number !== 1 && surah.number !== 9 ? (
        <Text
          accessibilityLabel="In the name of Allah, the Most Compassionate, the Most Merciful"
          className="mt-group text-center text-foreground"
          style={{ fontFamily: QURAN_FONT, fontSize: 26, lineHeight: 50 }}
        >
          {BISMILLAH}
        </Text>
      ) : null}
      {translation.state === "failed" ? (
        <View className="mt-group w-full items-center gap-item">
          <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
            The translation didn't load. Check your connection and try again.
          </Text>
          <Button variant="tinted" onPress={onRetry}>
            Try again
          </Button>
        </View>
      ) : null}
    </View>
  );
}

function VerseRow({
  surah,
  verse,
  translation,
  saved,
}: {
  surah: Surah;
  verse: Verse;
  translation: Translation;
  saved: boolean;
}) {
  const colors = useThemeColors();
  return (
    <View className="px-margin py-inset">
      <View className="flex-row items-center justify-between">
        <Text className="text-[15px] font-semibold text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {surah.number}:{verse.ayah}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          accessibilityLabel={saved ? `Remove verse ${verse.ayah} from saved` : `Save verse ${verse.ayah}`}
          onPress={() => {
            tick();
            toggleSaved({ surah: surah.number, ayah: verse.ayah });
          }}
          className="-mr-[11px] min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
        >
          <SymbolView
            {...symbolProps(saved ? "bookmark.fill" : "bookmark")}
            tintColor={saved ? colors.primary : colors.mutedForeground}
            size={22}
          />
        </Pressable>
      </View>
      <Text
        className="text-right text-foreground"
        style={{ fontFamily: QURAN_FONT, fontSize: 30, lineHeight: 60, writingDirection: "rtl" }}
      >
        {verse.arabic}
      </Text>
      {translation.state === "ready" ? (
        <Text className="mt-item text-[17px] leading-[26px] text-foreground/80">
          {translation.verses[verse.ayah - 1] ?? ""}
        </Text>
      ) : translation.state === "loading" ? (
        <View className="mt-item gap-stack" accessibilityLabel="Loading translation">
          <View className="h-[14px] w-full rounded-full bg-muted" />
          <View className="h-[14px] w-2/3 rounded-full bg-muted" />
        </View>
      ) : null}
    </View>
  );
}

const Separator = () => <View className="mx-margin h-hairline bg-border" />;

export default function SurahScreen() {
  const params = useLocalSearchParams<{ id: string; ayah?: string }>();
  const number = Number(params.id);
  const surah = Number.isInteger(number) ? surahByNumber(number) : undefined;
  const target = Number(params.ayah);
  const startAt = surah && Number.isInteger(target) && target > 1 && target <= surah.ayahs ? target : 1;

  const insets = useSafeAreaInsets();
  const { saved } = useReading();
  const list = useRef<FlatList<Verse>>(null);
  // Until the list has jumped to the verse that was asked for, the rows passing by are not "where I stopped".
  const settled = useRef(startAt === 1);
  const [translation, setTranslation] = useState<Translation>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  const verses = useMemo<Verse[]>(
    () => (surah ? arabicVerses(surah.number).map((arabic, index) => ({ ayah: index + 1, arabic })) : []),
    [surah],
  );

  useEffect(() => {
    if (!surah) return;
    let live = true;
    setTranslation({ state: "loading" });
    loadTranslation(surah.number)
      .then((loaded) => {
        if (live) setTranslation({ state: "ready", verses: loaded });
      })
      .catch(() => {
        if (live) setTranslation({ state: "failed" });
      });
    return () => {
      live = false;
    };
  }, [surah, attempt]);

  useEffect(() => {
    if (!surah) return;
    if (startAt === 1) {
      setLastRead({ surah: surah.number, ayah: 1 });
      return;
    }
    const jump = setTimeout(() => list.current?.scrollToIndex({ index: startAt - 1, animated: false }), 60);
    const release = setTimeout(() => {
      settled.current = true;
    }, 900);
    return () => {
      clearTimeout(jump);
      clearTimeout(release);
    };
  }, [surah, startAt]);

  const surahRef = useRef(surah?.number);
  surahRef.current = surah?.number;
  const onViewable = useRef(({ viewableItems }: { viewableItems: { item: Verse }[] }) => {
    const first = viewableItems[0]?.item;
    if (settled.current && first && surahRef.current) setLastRead({ surah: surahRef.current, ayah: first.ayah });
  }).current;

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (!surah) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Stack.Screen options={{ title: "" }} />
        <Text className="text-center text-[17px] leading-[22px] text-foreground">That surah couldn't be found.</Text>
        <Button onPress={() => router.replace("/")}>Back to the Quran</Button>
      </View>
    );
  }

  const next = surahByNumber(surah.number + 1);

  return (
    <>
      <Stack.Screen options={{ title: surah.name }} />
      <FlatList
        ref={list}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        data={verses}
        extraData={[saved, translation]}
        keyExtractor={(verse) => String(verse.ayah)}
        renderItem={({ item }) => (
          <VerseRow
            surah={surah}
            verse={item}
            translation={translation}
            saved={isSaved(saved, { surah: surah.number, ayah: item.ayah })}
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={<SurahHeading surah={surah} translation={translation} onRetry={retry} />}
        ListFooterComponent={
          <View className="items-center gap-item px-margin pt-group">
            <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
              {next ? `End of ${surah.name}` : "You have reached the end of the Quran."}
            </Text>
            {next ? (
              <Button
                className="self-stretch"
                onPress={() => router.replace({ pathname: "/surah/[id]", params: { id: String(next.number) } })}
              >
                {`Next: ${next.name}`}
              </Button>
            ) : null}
            <Text className="pt-item text-center text-[13px] leading-[18px] text-muted-foreground">
              Translation: {TRANSLATION.name}, {TRANSLATION.author}
            </Text>
          </View>
        }
        contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 }]}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 30 }}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index, animated: false }), 120);
        }}
        initialNumToRender={8}
      />
    </>
  );
}
