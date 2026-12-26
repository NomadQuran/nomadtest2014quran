import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { Button } from "@/components/ui/Button";
import { onJump } from "@/lib/browse";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { playFrom, togglePlayback, usePlayer } from "@/lib/player";
import { arabicVerses, BISMILLAH, loadTranslation, QURAN_FONT, TRANSLATION } from "@/lib/quran";
import { isSaved, setLastRead, toggleSaved, useReading } from "@/lib/reading";
import { OPENING, reciterById } from "@/lib/recitation";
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
      <Listen surah={surah} />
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

/** Starts the surah from its opening and names the voice, which opens the list of reciters. */
function Listen({ surah }: { surah: Surah }) {
  const { now, reciterId, available } = usePlayer();
  if (!available) {
    return (
      <Text className="mt-group text-center text-[15px] leading-[20px] text-muted-foreground">
        Listening needs the newest version of the app. Update it to hear the recitation.
      </Text>
    );
  }
  const here = now?.surah === surah.number;
  const active = here && (now.playing || now.loading);
  return (
    <View className="mt-group w-full items-center gap-stack">
      <Button
        variant="tinted"
        className="self-stretch"
        onPress={() => {
          tick();
          if (here) togglePlayback();
          else playFrom(surah.number, OPENING);
        }}
      >
        {active ? "Pause" : here ? "Resume" : "Listen to this surah"}
      </Button>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Reciter: ${reciterById(reciterId).name}. Change reciter`}
        onPress={() => router.push("/reciter")}
        className="min-h-[44px] justify-center px-inset active:opacity-70"
      >
        <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
          Recited by <Text className="text-primary">{reciterById(reciterId).name}</Text>
        </Text>
      </Pressable>
    </View>
  );
}

function VerseRow({
  surah,
  verse,
  translation,
  saved,
  audio,
  onPlay,
}: {
  surah: Surah;
  verse: Verse;
  translation: Translation;
  saved: boolean;
  /** `off` when this copy of the app cannot play sound; otherwise whether this verse is the one being recited. */
  audio: "off" | "idle" | "current" | "playing";
  onPlay: (ayah: number) => void;
}) {
  const colors = useThemeColors();
  const current = audio === "current" || audio === "playing";
  return (
    <View className={current ? "bg-primary/10 px-margin py-inset" : "px-margin py-inset"}>
      <View className="flex-row items-center">
        <Text
          className="flex-1 text-[15px] font-semibold text-muted-foreground"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {surah.number}:{verse.ayah}
        </Text>
        {audio !== "off" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={audio === "playing" ? `Pause verse ${verse.ayah}` : `Play verse ${verse.ayah}`}
            onPress={() => {
              tick();
              onPlay(verse.ayah);
            }}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
          >
            <SymbolView
              {...symbolProps(audio === "playing" ? "pause.fill" : "play.fill")}
              tintColor={current ? colors.primary : colors.mutedForeground}
              size={22}
            />
          </Pressable>
        ) : null}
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
  const colors = useThemeColors();
  const { saved } = useReading();
  const { now, available } = usePlayer();
  const here = surah !== undefined && now?.surah === surah.number ? now : null;
  const recited = here ? here.ayah : null;
  const sounding = here !== null && (here.playing || here.loading);
  // A verse the reader tapped is already in view; only a verse the recitation moved on to is brought into view.
  const tapped = useRef<number | null>(null);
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

  // "Go to verse" asks for a verse while this surah is open.
  useEffect(() => {
    if (!surah) return;
    return onJump((place) => {
      if (place.surah !== surah.number) return;
      settled.current = true;
      tapped.current = null;
      setLastRead(place);
      list.current?.scrollToIndex({ index: place.ayah - 1, animated: false });
    });
  }, [surah]);

  const goToVerse = useMemo(
    () => [
      {
        icon: "magnifyingglass" as const,
        label: "Go to verse",
        onPress: () => router.push({ pathname: "/verse", params: { surah: String(number) } }),
      },
    ],
    [number],
  );

  const surahRef = useRef(surah?.number);
  surahRef.current = surah?.number;
  const onViewable = useRef(({ viewableItems }: { viewableItems: { item: Verse }[] }) => {
    const first = viewableItems[0]?.item;
    if (settled.current && first && surahRef.current) setLastRead({ surah: surahRef.current, ayah: first.ayah });
  }).current;

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const onPlay = useCallback(
    (ayah: number) => {
      if (!surah) return;
      if (recited === ayah) return togglePlayback();
      tapped.current = ayah;
      playFrom(surah.number, ayah);
    },
    [surah, recited],
  );

  useEffect(() => {
    if (recited === null || recited < 1 || !sounding) return;
    if (tapped.current === recited) return;
    tapped.current = null;
    settled.current = true;
    list.current?.scrollToIndex({ index: recited - 1, animated: true, viewPosition: 0.2 });
  }, [recited, sounding]);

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
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: surah.name }} />
      <HeaderActions actions={goToVerse} tint={colors.primary} />
      <FlatList
        ref={list}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        data={verses}
        extraData={[saved, translation, recited, sounding, available]}
        keyExtractor={(verse) => String(verse.ayah)}
        renderItem={({ item }) => (
          <VerseRow
            surah={surah}
            verse={item}
            translation={translation}
            saved={isSaved(saved, { surah: surah.number, ayah: item.ayah })}
            audio={!available ? "off" : recited !== item.ayah ? "idle" : sounding ? "playing" : "current"}
            onPlay={onPlay}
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
        contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 + (now ? PLAYER_BAR_HEIGHT + 12 : 0) }]}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 30 }}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index, animated: false }), 120);
        }}
        initialNumToRender={8}
      />
      {now ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 px-inset"
          style={{ bottom: insets.bottom + 12 }}
        >
          <View style={readable}>
            <PlayerBar openOnPress={now.surah !== surah.number} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
