import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import {
  AUDIO_REPEATS,
  AUDIO_SPEEDS,
  countVersesInRange,
  hizbAudioRange,
  hizbOfPage,
  juzAudioRange,
  juzForAyah,
  juzOfPage,
  normalizeAudioRange,
  pageAudioRange,
  type VerseBoundary,
} from "@/lib/mushaf-data";
import { setPlaybackSpeed, startRange, stopRange, usePlayer } from "@/lib/player";
import type { MushafEditionId } from "@/lib/preferences";
import { reciterById } from "@/lib/recitation";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { mushafPaperPalette, useThemeColors, type MushafPaperTokens } from "@/lib/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  initialStart: VerseBoundary;
  initialEnd?: VerseBoundary;
  page?: number;
  edition?: MushafEditionId;
  paperColors?: MushafPaperTokens;
};

function StepperRow({
  label,
  value,
  subValue,
  onMinus,
  onPlus,
  accent,
  ink,
  muted,
  bg,
  border,
}: {
  label: string;
  value: string;
  subValue?: string;
  onMinus: () => void;
  onPlus: () => void;
  accent: string;
  ink: string;
  muted: string;
  bg: string;
  border: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: "600", color: ink }}>{label}</Text>
        {subValue ? <Text style={{ fontSize: 12, color: muted, marginTop: 2 }}>{subValue}</Text> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          onPress={() => {
            tick();
            onMinus();
          }}
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SymbolView {...symbolProps("minus")} tintColor={accent} size={18} />
        </Pressable>
        <Text style={{ minWidth: 52, textAlign: "center", fontSize: 15, fontWeight: "600", color: ink, fontVariant: ["tabular-nums"] }}>
          {value}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          onPress={() => {
            tick();
            onPlus();
          }}
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SymbolView {...symbolProps("plus")} tintColor={accent} size={18} />
        </Pressable>
      </View>
    </View>
  );
}

export function AudioRangeSheet({
  visible,
  onClose,
  initialStart,
  initialEnd,
  page,
  edition = "madani_1421",
  paperColors,
}: Props) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { reciterId, speed, rangeState, available } = usePlayer();

  const surface = paperColors?.chrome ?? theme.card;
  const ink = paperColors?.ink ?? theme.foreground;
  const muted = paperColors?.muted ?? theme.mutedForeground;
  const border = paperColors?.border ?? theme.border;
  const accent = paperColors?.accent ?? theme.primary;
  const badgeBg = paperColors?.badgeBg ?? theme.secondary;
  const btnInk = paperColors ? (paperColors === mushafPaperPalette.dark ? "#0f170f" : "#ffffff") : theme.primaryForeground;

  const [start, setStart] = useState<VerseBoundary>(initialStart);
  const [end, setEnd] = useState<VerseBoundary>(initialEnd ?? initialStart);
  const [ayahRepeat, setAyahRepeat] = useState<number>(1);
  const [rangeRepeat, setRangeRepeat] = useState<number>(1);
  const [loop, setLoop] = useState<boolean>(false);

  useEffect(() => {
    if (!visible) return;
    setStart(initialStart);
    setEnd(initialEnd ?? initialStart);
  }, [visible, initialStart.surah, initialStart.ayah, initialEnd?.surah, initialEnd?.ayah]);

  const normalized = normalizeAudioRange(start, end);
  const verseCount = countVersesInRange(normalized);
  const startInfo = surahByNumber(start.surah);
  const endInfo = surahByNumber(end.surah);
  const reciter = reciterById(reciterId);

  const adjustSurah = (current: VerseBoundary, delta: number): VerseBoundary => {
    const surah = Math.min(114, Math.max(1, current.surah + delta));
    const maxAyah = surahByNumber(surah)?.ayahs ?? 1;
    return { surah, ayah: Math.min(maxAyah, Math.max(1, delta > 0 ? 1 : current.ayah)) };
  };

  const adjustAyah = (current: VerseBoundary, delta: number): VerseBoundary => {
    const maxAyah = surahByNumber(current.surah)?.ayahs ?? 1;
    return { surah: current.surah, ayah: Math.min(maxAyah, Math.max(1, current.ayah + delta)) };
  };

  const applyPreset = (kind: "page" | "surah" | "hizb" | "juz") => {
    tick();
    if (kind === "page" && page) {
      const r = pageAudioRange(page, edition);
      setStart(r.start);
      setEnd(r.end);
      return;
    }
    if (kind === "surah") {
      const s = surahByNumber(start.surah);
      setStart({ surah: start.surah, ayah: 1 });
      setEnd({ surah: start.surah, ayah: s?.ayahs ?? 1 });
      return;
    }
    if (kind === "hizb") {
      const h = page ? hizbOfPage(page) : 1;
      const r = hizbAudioRange(h);
      setStart(r.start);
      setEnd(r.end);
      return;
    }
    const j = page ? juzOfPage(page) : juzForAyah(start.surah, start.ayah);
    const r = juzAudioRange(j);
    setStart(r.start);
    setEnd(r.end);
  };

  const handlePlay = () => {
    tick();
    const label = page ? `Page ${page}` : undefined;
    startRange({ start: normalized.start, end: normalized.end, ayahRepeat, rangeRepeat, loop, label });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close audio range sheet" />
        <View
          style={{
            backgroundColor: surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: "88%",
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
              <Text style={{ fontSize: 19, fontWeight: "700", color: ink }}>Play Audio Range</Text>
              <Text style={{ fontSize: 13, color: muted, marginTop: 2 }}>
                {verseCount} {verseCount === 1 ? "verse" : "verses"} selected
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

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20, gap: 16 }}>
            {/* Quick presets */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {page ? (
                <Pressable
                  onPress={() => applyPreset("page")}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: badgeBg, borderWidth: 1, borderColor: border }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "600", color: ink }}>Page {page}</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => applyPreset("surah")}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: badgeBg, borderWidth: 1, borderColor: border }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: ink }}>Full Surah</Text>
              </Pressable>
              {page ? (
                <Pressable
                  onPress={() => applyPreset("hizb")}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: badgeBg, borderWidth: 1, borderColor: border }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "600", color: ink }}>Hizb {hizbOfPage(page)}</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => applyPreset("juz")}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: badgeBg, borderWidth: 1, borderColor: border }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: ink }}>
                  Juz {page ? juzOfPage(page) : juzForAyah(start.surah, start.ayah)}
                </Text>
              </Pressable>
            </View>

            {/* Range bounds */}
            <View style={{ borderRadius: 16, borderWidth: 1, borderColor: border, paddingHorizontal: 14, paddingVertical: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: muted, textTransform: "uppercase", letterSpacing: 0.6, paddingTop: 6 }}>
                Start
              </Text>
              <StepperRow
                label="Surah"
                value={String(start.surah)}
                subValue={startInfo?.name}
                onMinus={() => setStart((s) => adjustSurah(s, -1))}
                onPlus={() => setStart((s) => adjustSurah(s, 1))}
                accent={accent}
                ink={ink}
                muted={muted}
                bg={badgeBg}
                border={border}
              />
              <StepperRow
                label="Ayah"
                value={String(start.ayah)}
                subValue={`of ${startInfo?.ayahs ?? 1}`}
                onMinus={() => setStart((s) => adjustAyah(s, -1))}
                onPlus={() => setStart((s) => adjustAyah(s, 1))}
                accent={accent}
                ink={ink}
                muted={muted}
                bg={badgeBg}
                border={border}
              />
              <View style={{ height: 1, backgroundColor: border, marginVertical: 4 }} />
              <Text style={{ fontSize: 12, fontWeight: "700", color: muted, textTransform: "uppercase", letterSpacing: 0.6, paddingTop: 6 }}>
                End
              </Text>
              <StepperRow
                label="Surah"
                value={String(end.surah)}
                subValue={endInfo?.name}
                onMinus={() => setEnd((e) => adjustSurah(e, -1))}
                onPlus={() => setEnd((e) => adjustSurah(e, 1))}
                accent={accent}
                ink={ink}
                muted={muted}
                bg={badgeBg}
                border={border}
              />
              <StepperRow
                label="Ayah"
                value={String(end.ayah)}
                subValue={`of ${endInfo?.ayahs ?? 1}`}
                onMinus={() => setEnd((e) => adjustAyah(e, -1))}
                onPlus={() => setEnd((e) => adjustAyah(e, 1))}
                accent={accent}
                ink={ink}
                muted={muted}
                bg={badgeBg}
                border={border}
              />
            </View>

            {/* Repeat per ayah */}
            <View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: muted, marginBottom: 8 }}>Repeat each verse</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {AUDIO_REPEATS.map((n) => {
                  const active = ayahRepeat === n;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => {
                        tick();
                        setAyahRepeat(n);
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: active ? accent : badgeBg,
                        borderWidth: 1,
                        borderColor: active ? accent : border,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: "600", color: active ? btnInk : ink }}>{n}×</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Range repeat / loop */}
            <View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: muted, marginBottom: 8 }}>Repeat full range</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {AUDIO_REPEATS.map((n) => {
                  const active = !loop && rangeRepeat === n;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => {
                        tick();
                        setLoop(false);
                        setRangeRepeat(n);
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: active ? accent : badgeBg,
                        borderWidth: 1,
                        borderColor: active ? accent : border,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: "600", color: active ? btnInk : ink }}>{n}×</Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => {
                    tick();
                    setLoop(true);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 12,
                    alignItems: "center",
                    backgroundColor: loop ? accent : badgeBg,
                    borderWidth: 1,
                    borderColor: loop ? accent : border,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "600", color: loop ? btnInk : ink }}>Loop</Text>
                </Pressable>
              </View>
            </View>

            {/* Speed */}
            <View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: muted, marginBottom: 8 }}>Playback speed</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {AUDIO_SPEEDS.map((rate) => {
                  const active = Math.abs(speed - rate) < 0.01;
                  return (
                    <Pressable
                      key={rate}
                      onPress={() => {
                        tick();
                        setPlaybackSpeed(rate);
                      }}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 12,
                        backgroundColor: active ? accent : badgeBg,
                        borderWidth: 1,
                        borderColor: active ? accent : border,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: "600", color: active ? btnInk : ink }}>{rate}×</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Reciter */}
            <Pressable
              onPress={() => {
                onClose();
                router.push("/reciter");
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 14,
                borderRadius: 14,
                backgroundColor: badgeBg,
                borderWidth: 1,
                borderColor: border,
              }}
            >
              <View>
                <Text style={{ fontSize: 12, color: muted }}>Reciter</Text>
                <Text style={{ fontSize: 15, fontWeight: "600", color: ink, marginTop: 2 }}>{reciter.name}</Text>
              </View>
              <SymbolView {...symbolProps("chevron.right")} tintColor={muted} size={18} />
            </Pressable>

            {!available ? (
              <Text style={{ fontSize: 13, color: muted, textAlign: "center" }}>
                Update the app to enable native audio playback.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Play audio range"
                  onPress={handlePlay}
                  style={{
                    minHeight: 50,
                    borderRadius: 14,
                    backgroundColor: accent,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: "700", color: btnInk }}>
                    Play {normalized.start.surah}:{normalized.start.ayah} – {normalized.end.surah}:{normalized.end.ayah}
                  </Text>
                </Pressable>
                {rangeState ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      stopRange();
                      onClose();
                    }}
                    style={{
                      minHeight: 44,
                      borderRadius: 14,
                      backgroundColor: badgeBg,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: border,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "600", color: ink }}>Stop active loop</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
