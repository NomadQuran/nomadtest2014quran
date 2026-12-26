import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { playAudioUrl, usePlayer } from "@/lib/player";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { fetchTafsir, fetchTafsirEditions, parseTafsirBlocks, type TafsirBlock, type TafsirEdition } from "@/lib/tafsir";
import { mushafPaperPalette, useThemeColors, type MushafPaperTokens } from "@/lib/theme";
import { findUmalLesson, formatUmalRange, UMAL_LESSONS } from "@/lib/umal-tafsir";

type Props = {
  visible: boolean;
  onClose: () => void;
  surah: number;
  ayah: number;
  paperColors?: MushafPaperTokens;
};

type Tab = "text" | "somali";

export function TafsirSheet({ visible, onClose, surah, ayah, paperColors }: Props) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { now, available } = usePlayer();

  const surface = paperColors?.chrome ?? theme.card;
  const ink = paperColors?.ink ?? theme.foreground;
  const muted = paperColors?.muted ?? theme.mutedForeground;
  const border = paperColors?.border ?? theme.border;
  const accent = paperColors?.accent ?? theme.primary;
  const badgeBg = paperColors?.badgeBg ?? theme.secondary;
  const btnInk = paperColors ? (paperColors === mushafPaperPalette.dark ? "#0f170f" : "#ffffff") : theme.primaryForeground;

  const [tab, setTab] = useState<Tab>("text");
  const [editions, setEditions] = useState<TafsirEdition[]>([]);
  const [selectedEdition, setSelectedEdition] = useState<number>(169); // Ibn Kathir (Abridged) default
  const [showEditionPicker, setShowEditionPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<TafsirBlock[]>([]);
  const [resourceName, setResourceName] = useState<string>("");
  const [attempt, setAttempt] = useState(0);
  const [showAllLessons, setShowAllLessons] = useState(false);

  const surahInfo = surahByNumber(surah);
  const matchedLesson = useMemo(() => findUmalLesson(surah, ayah), [surah, ayah]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    fetchTafsirEditions()
      .then((list) => {
        if (!active) return;
        setEditions(list);
        if (!list.some((e) => e.id === selectedEdition) && list[0]) {
          setSelectedEdition(list[0].id);
        }
      })
      .catch(() => {
        // Text fetch below handles user-facing error state.
      });
    return () => {
      active = false;
    };
  }, [visible, selectedEdition]);

  useEffect(() => {
    if (!visible || tab !== "text") return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchTafsir(selectedEdition, surah, ayah, controller.signal)
      .then((commentary) => {
        setResourceName(commentary.resource_name);
        setBlocks(parseTafsirBlocks(commentary.text));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setBlocks([]);
        setError(err instanceof Error ? err.message : "Could not load Tafsir.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [visible, tab, selectedEdition, surah, ayah, attempt]);

  const currentEdition = editions.find((e) => e.id === selectedEdition);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close Tafsir sheet" />
        <View
          style={{
            backgroundColor: surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            height: "84%",
            borderTopWidth: 1,
            borderColor: border,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 6 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: border }} />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 }}>
            <View>
              <Text style={{ fontSize: 19, fontWeight: "700", color: ink }}>Tafsir</Text>
              <Text style={{ fontSize: 13, color: muted, marginTop: 2 }}>
                {surahInfo?.name ?? `Surah ${surah}`}, verse {ayah}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: badgeBg }}
            >
              <SymbolView {...symbolProps("xmark")} tintColor={ink} size={18} />
            </Pressable>
          </View>

          {/* Segmented tabs */}
          <View style={{ flexDirection: "row", marginHorizontal: 20, marginBottom: 12, padding: 3, borderRadius: 12, backgroundColor: badgeBg }}>
            {(
              [
                { id: "text", label: "Text Commentary" },
                { id: "somali", label: "Somali Audio" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    tick();
                    setTab(item.id);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: 9,
                    alignItems: "center",
                    backgroundColor: active ? accent : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: active ? btnInk : muted }}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {tab === "text" ? (
            <View style={{ flex: 1 }}>
              {/* Edition picker toggle */}
              <Pressable
                onPress={() => {
                  tick();
                  setShowEditionPicker((v) => !v);
                }}
                style={{
                  marginHorizontal: 20,
                  marginBottom: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: border,
                  backgroundColor: badgeBg,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontSize: 11, color: muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Edition</Text>
                  <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "600", color: ink, marginTop: 1 }}>
                    {currentEdition?.name ?? resourceName ?? "Ibn Kathir (Abridged)"}
                  </Text>
                </View>
                <SymbolView {...symbolProps(showEditionPicker ? "chevron.up" : "chevron.down")} tintColor={muted} size={16} />
              </Pressable>

              {showEditionPicker ? (
                <FlatList
                  data={editions}
                  keyExtractor={(e) => String(e.id)}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
                  renderItem={({ item }) => {
                    const active = item.id === selectedEdition;
                    return (
                      <Pressable
                        onPress={() => {
                          tick();
                          setSelectedEdition(item.id);
                          setShowEditionPicker(false);
                        }}
                        style={{
                          paddingVertical: 12,
                          paddingHorizontal: 12,
                          borderRadius: 12,
                          marginBottom: 6,
                          backgroundColor: active ? badgeBg : "transparent",
                          borderWidth: 1,
                          borderColor: active ? accent : border,
                        }}
                      >
                        <Text style={{ fontSize: 14, fontWeight: "600", color: active ? accent : ink }}>{item.name}</Text>
                        <Text style={{ fontSize: 12, color: muted, marginTop: 2 }}>
                          {item.author_name} · {item.language_name}
                        </Text>
                      </Pressable>
                    );
                  }}
                />
              ) : loading ? (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
                  <ActivityIndicator color={accent} size="large" />
                  <Text style={{ fontSize: 14, color: muted }}>Loading commentary…</Text>
                </View>
              ) : error ? (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 14 }}>
                  <Text style={{ fontSize: 15, color: muted, textAlign: "center", lineHeight: 22 }}>{error}</Text>
                  <Pressable
                    onPress={() => setAttempt((n) => n + 1)}
                    style={{ paddingHorizontal: 20, paddingVertical: 11, borderRadius: 12, backgroundColor: accent }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "700", color: btnInk }}>Try again</Text>
                  </Pressable>
                </View>
              ) : (
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}>
                  {blocks.map((block, index) => {
                    if (block.kind === "heading") {
                      return (
                        <Text key={index} style={{ fontSize: 16, fontWeight: "700", color: accent, marginTop: 6 }}>
                          {block.text}
                        </Text>
                      );
                    }
                    if (block.kind === "arabic") {
                      return (
                        <Text
                          key={index}
                          style={{
                            fontFamily: QURAN_FONT,
                            fontSize: 22,
                            lineHeight: 40,
                            color: ink,
                            textAlign: "right",
                            writingDirection: "rtl",
                          }}
                        >
                          {block.text}
                        </Text>
                      );
                    }
                    return (
                      <Text key={index} style={{ fontSize: 16, lineHeight: 26, color: ink }}>
                        {block.text}
                      </Text>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
                <Text style={{ fontSize: 13, color: muted, lineHeight: 19 }}>
                  Sheikh Maxamed Cabdi Umal — 250 Somali audio lessons. Boundaries follow source labels.
                </Text>
              </View>

              {!showAllLessons && matchedLesson ? (
                <View style={{ marginHorizontal: 20, marginBottom: 12, padding: 16, borderRadius: 16, backgroundColor: badgeBg, borderWidth: 1, borderColor: border, gap: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: accent, textTransform: "uppercase", letterSpacing: 0.6 }}>
                    Matching Lesson · #{matchedLesson.lesson}
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: ink }}>{formatUmalRange(matchedLesson)}</Text>
                  <Pressable
                    disabled={!available}
                    onPress={() => {
                      tick();
                      playAudioUrl(
                        matchedLesson.url,
                        `Lesson #${matchedLesson.lesson} · Tafsir`,
                        `Sheikh Umal (${formatUmalRange(matchedLesson)})`,
                      );
                    }}
                    style={{
                      minHeight: 46,
                      borderRadius: 12,
                      backgroundColor: accent,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <SymbolView
                      {...symbolProps(
                        now?.externalUrl === matchedLesson.url && (now.playing || now.loading) ? "pause.fill" : "play.fill",
                      )}
                      tintColor={btnInk}
                      size={18}
                    />
                    <Text style={{ fontSize: 15, fontWeight: "700", color: btnInk }}>
                      {now?.externalUrl === matchedLesson.url && (now.playing || now.loading)
                        ? "Pause Lesson"
                        : "Play Somali Tafsir"}
                    </Text>
                  </Pressable>
                </View>
              ) : !showAllLessons ? (
                <View style={{ marginHorizontal: 20, marginBottom: 12, padding: 16, borderRadius: 16, backgroundColor: badgeBg, borderWidth: 1, borderColor: border }}>
                  <Text style={{ fontSize: 14, color: muted, lineHeight: 20 }}>
                    No source-labelled lesson explicitly covers {surahInfo?.name ?? `Surah ${surah}`} {ayah}. Browse all 250 lessons below to pick a nearby recording.
                  </Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => setShowAllLessons((v) => !v)}
                style={{ paddingHorizontal: 20, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: accent }}>
                  {showAllLessons ? "Hide full lesson list" : "Browse all 250 lessons"}
                </Text>
                <SymbolView {...symbolProps(showAllLessons ? "chevron.up" : "chevron.down")} tintColor={accent} size={16} />
              </Pressable>

              <FlatList
                data={showAllLessons ? UMAL_LESSONS : matchedLesson ? [matchedLesson] : UMAL_LESSONS.slice(0, 12)}
                keyExtractor={(item) => String(item.lesson)}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}
                initialNumToRender={12}
                renderItem={({ item }) => {
                  const isActive = now?.externalUrl === item.url;
                  const playing = isActive && (now?.playing || now?.loading);
                  return (
                    <Pressable
                      disabled={!available}
                      onPress={() => {
                        tick();
                        playAudioUrl(item.url, `Lesson #${item.lesson} · Tafsir`, `Sheikh Umal (${formatUmalRange(item)})`);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 12,
                        borderBottomWidth: 1,
                        borderColor: border,
                        gap: 12,
                      }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          backgroundColor: isActive ? accent : badgeBg,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <SymbolView {...symbolProps(playing ? "pause.fill" : "play.fill")} tintColor={isActive ? btnInk : accent} size={16} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: "600", color: isActive ? accent : ink }}>
                          Lesson {item.lesson}
                        </Text>
                        <Text style={{ fontSize: 12, color: muted, marginTop: 2 }}>{formatUmalRange(item)}</Text>
                      </View>
                    </Pressable>
                  );
                }}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
