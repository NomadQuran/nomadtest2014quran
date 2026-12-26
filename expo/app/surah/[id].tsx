import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AudioRangeSheet } from "@/components/audio-range-sheet";
import { DisplaySettingsSheet } from "@/components/display-settings-sheet";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { TafsirSheet } from "@/components/tafsir-sheet";
import { Button } from "@/components/ui/Button";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { firstPageOfSurah } from "@/lib/mushaf-data";
import { playFrom, togglePlayback, usePlayer } from "@/lib/player";
import { usePreferences } from "@/lib/preferences";
import {
  arabicVerses,
  BISMILLAH,
  loadTranslation,
  loadTransliteration,
  loadWordByWord,
  QURAN_FONT,
  translationById,
  type WordGloss,
} from "@/lib/quran";
import { isSaved, setLastRead, toggleSaved, useReading } from "@/lib/reading";
import { recordReadingActivity } from "@/lib/progress";
import { OPENING, reciterById } from "@/lib/recitation";
import { surahByNumber, type Surah } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Verse = { ayah: number; arabic: string };
type TranslationState = { state: "loading" } | { state: "failed" } | { state: "ready"; verses: string[] };
type TranslitState = { state: "idle" | "loading" | "failed" } | { state: "ready"; verses: string[] };
type WbwState = { state: "idle" | "loading" | "failed" } | { state: "ready"; verses: WordGloss[][] };

function SurahHeading({
  surah,
  translation,
  showTranslation,
  onRetry,
  onOpenRange,
  onOpenDisplay,
}: {
  surah: Surah;
  translation: TranslationState;
  showTranslation: boolean;
  onRetry: () => void;
  onOpenRange: () => void;
  onOpenDisplay: () => void;
}) {
  const colors = useThemeColors();
  const prefs = usePreferences();
  const mushafPage = firstPageOfSurah(surah.number, prefs.mushafEdition);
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
      <Listen surah={surah} onOpenRange={onOpenRange} onOpenDisplay={onOpenDisplay} mushafPage={mushafPage} />
      {showTranslation && translation.state === "failed" ? (
        <View className="mt-group w-full items-center gap-item">
          <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
            The translation didn't load. Check your connection and try again.
          </Text>
          <Button variant="tinted" onPress={onRetry}>
            Try again
          </Button>
        </View>
      ) : null}
      <View className="mt-item flex-row items-center gap-stack">
        <Pressable
          onPress={() => {
            tick();
            onOpenRange();
          }}
          className="flex-row items-center gap-inline rounded-control bg-secondary px-item py-stack active:opacity-75"
        >
          <SymbolView {...symbolProps("repeat")} tintColor={colors.primary} size={15} />
          <Text className="text-[13px] font-semibold text-foreground">Range & Loop</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            tick();
            onOpenDisplay();
          }}
          className="flex-row items-center gap-inline rounded-control bg-secondary px-item py-stack active:opacity-75"
        >
          <SymbolView {...symbolProps("slider.horizontal.3")} tintColor={colors.primary} size={15} />
          <Text className="text-[13px] font-semibold text-foreground">Display</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            tick();
            router.push({ pathname: "/mushaf", params: { page: String(mushafPage) } });
          }}
          className="flex-row items-center gap-inline rounded-control bg-secondary px-item py-stack active:opacity-75"
        >
          <SymbolView {...symbolProps("books.vertical")} tintColor={colors.primary} size={15} />
          <Text className="text-[13px] font-semibold text-foreground">Mushaf</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Starts the surah from its opening and names the voice, which opens the list of reciters. */
function Listen({
  surah,
}: {
  surah: Surah;
  onOpenRange: () => void;
  onOpenDisplay: () => void;
  mushafPage: number;
}) {
  const { now, reciterId, available } = usePlayer();
  if (!available) {
    return (
      <Text className="mt-group text-center text-[15px] leading-[20px] text-muted-foreground">
        Listening needs the newest version of the app. Update it to hear the recitation.
      </Text>
    );
  }
  const here = now && !now.externalUrl && now.surah === surah.number;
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
        className="min-h-[40px] justify-center px-inset active:opacity-70"
      >
        <Text className="text-center text-[14px] leading-[20px] text-muted-foreground">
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
  translit,
  wbw,
  showTranslation,
  showTransliteration,
  showWordByWord,
  arabicFontScale,
  translationFontScale,
  saved,
  audio,
  onPlay,
  onOpenTafsir,
}: {
  surah: Surah;
  verse: Verse;
  translation: TranslationState;
  translit: TranslitState;
  wbw: WbwState;
  showTranslation: boolean;
  showTransliteration: boolean;
  showWordByWord: boolean;
  arabicFontScale: number;
  translationFontScale: number;
  saved: boolean;
  audio: "off" | "idle" | "current" | "playing";
  onPlay: (ayah: number) => void;
  onOpenTafsir: (ayah: number) => void;
}) {
  const colors = useThemeColors();
  const current = audio === "current" || audio === "playing";
  const words = wbw.state === "ready" ? (wbw.verses[verse.ayah - 1] ?? []) : [];
  const arabicSize = Math.round(30 * arabicFontScale);
  const arabicLine = Math.round(60 * arabicFontScale);
  const transSize = Math.round(17 * translationFontScale);
  const transLine = Math.round(26 * translationFontScale);

  return (
    <View className={current ? "bg-primary/10 px-margin py-inset" : "px-margin py-inset"}>
      <View className="flex-row items-center">
        <Text
          className="flex-1 text-[15px] font-semibold text-muted-foreground"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {surah.number}:{verse.ayah}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open Tafsir for verse ${verse.ayah}`}
          onPress={() => {
            tick();
            onOpenTafsir(verse.ayah);
          }}
          className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
        >
          <SymbolView {...symbolProps("doc.text")} tintColor={colors.mutedForeground} size={20} />
        </Pressable>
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

      {showWordByWord && wbw.state === "ready" && words.length > 0 ? (
        <View className="mt-inline flex-row-reverse flex-wrap gap-stack">
          {words.map((w, idx) => (
            <View
              key={idx}
              className="items-center rounded-control border-hairline border-border bg-card px-stack py-inline"
            >
              <Text
                className="text-foreground"
                style={{ fontFamily: QURAN_FONT, fontSize: Math.max(18, arabicSize - 6), lineHeight: Math.max(30, arabicLine - 20) }}
              >
                {w.arabic}
              </Text>
              {w.transliteration ? (
                <Text className="text-[11px] font-medium text-primary">{w.transliteration}</Text>
              ) : null}
              {w.translation ? (
                <Text className="text-[11px] text-muted-foreground">{w.translation}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <Text
          className="text-right text-foreground"
          style={{ fontFamily: QURAN_FONT, fontSize: arabicSize, lineHeight: arabicLine, writingDirection: "rtl" }}
        >
          {verse.arabic}
        </Text>
      )}

      {showTransliteration && translit.state === "ready" && translit.verses[verse.ayah - 1] ? (
        <Text className="mt-stack italic text-primary" style={{ fontSize: Math.max(13, transSize - 2), lineHeight: Math.max(20, transLine - 4) }}>
          {translit.verses[verse.ayah - 1]}
        </Text>
      ) : null}

      {showTranslation ? (
        translation.state === "ready" ? (
          <Text className="mt-item text-foreground/85" style={{ fontSize: transSize, lineHeight: transLine }}>
            {translation.verses[verse.ayah - 1] ?? ""}
          </Text>
        ) : translation.state === "loading" ? (
          <View className="mt-item gap-stack" accessibilityLabel="Loading translation">
            <View className="h-[14px] w-full rounded-full bg-muted" />
            <View className="h-[14px] w-2/3 rounded-full bg-muted" />
          </View>
        ) : null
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
  const prefs = usePreferences();
  const { saved } = useReading();
  const { now, available } = usePlayer();
  const here = surah !== undefined && now !== null && !now.externalUrl && now.surah === surah.number ? now : null;
  const recited = here ? here.ayah : null;
  const sounding = here !== null && (here.playing || here.loading);

  const tapped = useRef<number | null>(null);
  const list = useRef<FlatList<Verse>>(null);
  const settled = useRef(startAt === 1);

  const [translation, setTranslation] = useState<TranslationState>({ state: "loading" });
  const [translit, setTranslit] = useState<TranslitState>({ state: "idle" });
  const [wbw, setWbw] = useState<WbwState>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);

  const [displayOpen, setDisplayOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [tafsirAyah, setTafsirAyah] = useState<number | null>(null);

  const verses = useMemo<Verse[]>(
    () => (surah ? arabicVerses(surah.number).map((arabic, index) => ({ ayah: index + 1, arabic })) : []),
    [surah],
  );

  const activeTranslation = translationById(prefs.translationId);

  useEffect(() => {
    if (!surah || !prefs.showTranslation) return;
    let live = true;
    setTranslation({ state: "loading" });
    loadTranslation(surah.number, prefs.translationId)
      .then((loaded) => {
        if (live) setTranslation({ state: "ready", verses: loaded });
      })
      .catch(() => {
        if (live) setTranslation({ state: "failed" });
      });
    return () => {
      live = false;
    };
  }, [surah, prefs.translationId, prefs.showTranslation, attempt]);

  useEffect(() => {
    if (!surah || !prefs.showTransliteration) return;
    let live = true;
    setTranslit({ state: "loading" });
    loadTransliteration(surah.number)
      .then((loaded) => {
        if (live) setTranslit({ state: "ready", verses: loaded });
      })
      .catch(() => {
        if (live) setTranslit({ state: "failed" });
      });
    return () => {
      live = false;
    };
  }, [surah, prefs.showTransliteration, attempt]);

  useEffect(() => {
    if (!surah || !prefs.showWordByWord) return;
    let live = true;
    setWbw({ state: "loading" });
    loadWordByWord(surah.number)
      .then((loaded) => {
        if (live) setWbw({ state: "ready", verses: loaded });
      })
      .catch(() => {
        if (live) setWbw({ state: "failed" });
      });
    return () => {
      live = false;
    };
  }, [surah, prefs.showWordByWord, attempt]);

  useEffect(() => {
    if (!surah) return;
    if (startAt === 1) {
      setLastRead({ surah: surah.number, ayah: 1 });
      recordReadingActivity(surah.number, 1);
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
    if (settled.current && first && surahRef.current) {
      setLastRead({ surah: surahRef.current, ayah: first.ayah });
      recordReadingActivity(surahRef.current, first.ayah);
    }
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
      <Stack.Screen
        options={{
          title: surah.name,
          headerRight: () => (
            <View className="flex-row items-center gap-stack pr-stack">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Audio range and loop"
                onPress={() => {
                  tick();
                  setRangeOpen(true);
                }}
                className="min-h-[36px] min-w-[36px] items-center justify-center rounded-control"
              >
                <SymbolView {...symbolProps("repeat")} tintColor={colors.primary} size={20} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Display settings"
                onPress={() => {
                  tick();
                  setDisplayOpen(true);
                }}
                className="min-h-[36px] min-w-[36px] items-center justify-center rounded-control"
              >
                <SymbolView {...symbolProps("slider.horizontal.3")} tintColor={colors.primary} size={20} />
              </Pressable>
            </View>
          ),
        }}
      />
      <FlatList
        ref={list}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        data={verses}
        extraData={[
          saved,
          translation,
          translit,
          wbw,
          prefs.showTranslation,
          prefs.showTransliteration,
          prefs.showWordByWord,
          prefs.arabicFontScale,
          prefs.translationFontScale,
          recited,
          sounding,
          available,
        ]}
        keyExtractor={(verse) => String(verse.ayah)}
        renderItem={({ item }) => (
          <VerseRow
            surah={surah}
            verse={item}
            translation={translation}
            translit={translit}
            wbw={wbw}
            showTranslation={prefs.showTranslation}
            showTransliteration={prefs.showTransliteration}
            showWordByWord={prefs.showWordByWord}
            arabicFontScale={prefs.arabicFontScale}
            translationFontScale={prefs.translationFontScale}
            saved={isSaved(saved, { surah: surah.number, ayah: item.ayah })}
            audio={!available ? "off" : recited !== item.ayah ? "idle" : sounding ? "playing" : "current"}
            onPlay={onPlay}
            onOpenTafsir={setTafsirAyah}
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <SurahHeading
            surah={surah}
            translation={translation}
            showTranslation={prefs.showTranslation}
            onRetry={retry}
            onOpenRange={() => setRangeOpen(true)}
            onOpenDisplay={() => setDisplayOpen(true)}
          />
        }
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
              Translation: {activeTranslation.name}, {activeTranslation.author}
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
            <PlayerBar openOnPress={now.externalUrl ? false : now.surah !== surah.number} />
          </View>
        </View>
      ) : null}

      <DisplaySettingsSheet visible={displayOpen} onClose={() => setDisplayOpen(false)} />

      <AudioRangeSheet
        visible={rangeOpen}
        onClose={() => setRangeOpen(false)}
        initialStart={{ surah: surah.number, ayah: recited && recited >= 1 ? recited : startAt }}
        initialEnd={{ surah: surah.number, ayah: surah.ayahs }}
      />

      <TafsirSheet
        visible={tafsirAyah !== null}
        onClose={() => setTafsirAyah(null)}
        surah={surah.number}
        ayah={tafsirAyah ?? 1}
      />
    </View>
  );
}
