import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { tick } from "@/lib/haptics";
import { createOrUpdatePlan, daysNeeded, useLessonPlans } from "@/lib/lesson-plans";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber, surahs, type Surah } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const QUICK_PACES = [3, 5, 10, 15] as const;
const MAX_PACE = 30;

type PlanBuilderSheetProps = {
  visible: boolean;
  /** When set, edits pace for this existing surah instead of picking a new surah. */
  initialSurah?: number;
  onClose: () => void;
  onSaved?: (surahNumber: number) => void;
};

export function PlanBuilderSheet({ visible, initialSurah, onClose, onSaved }: PlanBuilderSheetProps) {
  const colors = useThemeColors();
  const { plans } = useLessonPlans();

  const [selectedSurah, setSelectedSurah] = useState<number | null>(initialSurah ?? null);
  const [pace, setPace] = useState<number>(5);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!visible) return;
    setQuery("");
    if (initialSurah) {
      const existing = plans[String(initialSurah)];
      const info = surahByNumber(initialSurah);
      setSelectedSurah(initialSurah);
      const maxForSurah = Math.min(MAX_PACE, info?.ayahs ?? MAX_PACE);
      setPace(Math.min(maxForSurah, Math.max(1, existing?.ayahsPerDay ?? 5)));
    } else {
      setSelectedSurah(null);
      setPace(5);
    }
  }, [visible, initialSurah, plans]);

  const activeSurah: Surah | undefined = selectedSurah ? surahByNumber(selectedSurah) : undefined;
  const existingPlan = selectedSurah ? plans[String(selectedSurah)] : undefined;
  const maxPace = activeSurah ? Math.min(MAX_PACE, activeSurah.ayahs) : MAX_PACE;
  const clampedPace = Math.min(maxPace, Math.max(1, pace));
  const totalDays = activeSurah ? daysNeeded(activeSurah.number, clampedPace) : 0;
  const dayOneEnd = activeSurah ? Math.min(activeSurah.ayahs, clampedPace) : 0;
  const paceChanged = Boolean(existingPlan && existingPlan.ayahsPerDay !== clampedPace);
  const willResetTicks = paceChanged && (existingPlan?.completedDays.length ?? 0) > 0;

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        s.arabic.includes(q) ||
        String(s.number) === q,
    );
  }, [query]);

  function handleSelectSurah(surah: Surah) {
    tick();
    const existing = plans[String(surah.number)];
    setSelectedSurah(surah.number);
    const limit = Math.min(MAX_PACE, surah.ayahs);
    setPace(Math.min(limit, Math.max(1, existing?.ayahsPerDay ?? Math.min(5, limit))));
  }

  function handleAdjustPace(delta: number) {
    tick();
    setPace((prev) => Math.min(maxPace, Math.max(1, prev + delta)));
  }

  function handleSave() {
    if (!activeSurah) return;
    tick();
    createOrUpdatePlan(activeSurah.number, clampedPace);
    onSaved?.(activeSurah.number);
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      <SafeAreaView className="flex-1 bg-background">
        {/* Header */}
        <View className="flex-row items-center justify-between border-b border-hairline border-border px-margin py-item">
          {activeSurah && !initialSurah ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to surah list"
              onPress={() => {
                tick();
                setSelectedSurah(null);
              }}
              className="min-h-[44px] min-w-[44px] flex-row items-center gap-inline pr-stack active:opacity-70"
            >
              <SymbolView {...symbolProps("chevron.left")} tintColor={colors.primary} size={20} />
              <Text className="text-[16px] font-medium text-primary">Surahs</Text>
            </Pressable>
          ) : (
            <View className="min-w-[44px]" />
          )}

          <Text className="text-[17px] font-semibold text-foreground">
            {initialSurah ? "Edit Pace" : activeSurah ? "Set Daily Pace" : "New Lesson Plan"}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => {
              tick();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-70"
          >
            <SymbolView {...symbolProps("xmark.circle.fill")} tintColor={colors.mutedForeground} size={24} />
          </Pressable>
        </View>

        {!activeSurah ? (
          /* Step 1: Pick a surah */
          <View className="flex-1">
            <View className="px-margin py-item">
              <View className="flex-row items-center gap-stack rounded-control bg-secondary px-item py-stack">
                <SymbolView {...symbolProps("magnifyingglass")} tintColor={colors.mutedForeground} size={18} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search surah name or number"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{ flex: 1, fontSize: 16, color: colors.foreground, paddingVertical: 4 }}
                />
                {query.length > 0 ? (
                  <Pressable onPress={() => setQuery("")} hitSlop={8}>
                    <SymbolView {...symbolProps("xmark.circle.fill")} tintColor={colors.mutedForeground} size={18} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <FlatList
              data={filteredSurahs}
              keyExtractor={(s) => String(s.number)}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View className="mx-margin h-hairline bg-border" />}
              renderItem={({ item }) => {
                const hasPlan = Boolean(plans[String(item.number)]);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${item.number}. ${item.name}, ${item.ayahs} ayahs`}
                    onPress={() => handleSelectSurah(item)}
                    className="flex-row items-center justify-between px-margin py-item active:bg-secondary/60"
                  >
                    <View className="flex-1 flex-row items-center gap-item pr-item">
                      <View className="h-[34px] w-[34px] items-center justify-center rounded-full bg-secondary">
                        <Text
                          className="text-[13px] font-semibold text-muted-foreground"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.number}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center gap-stack">
                          <Text className="text-[16px] font-semibold text-foreground">{item.name}</Text>
                          {hasPlan ? (
                            <Text className="rounded-full bg-primary/15 px-stack py-[2px] text-[11px] font-semibold text-primary">
                              Active
                            </Text>
                          ) : null}
                        </View>
                        <Text className="text-[13px] text-muted-foreground">
                          {item.meaning} · {item.ayahs} ayahs
                        </Text>
                      </View>
                    </View>
                    <Text
                      className="text-[20px] text-foreground"
                      style={{ fontFamily: QURAN_FONT, writingDirection: "rtl" }}
                    >
                      {item.arabic}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        ) : (
          /* Step 2: Configure daily pace */
          <View className="flex-1 justify-between px-margin py-margin">
            <View className="gap-margin">
              {/* Selected surah summary */}
              <View className="items-center rounded-card border-hairline border-border bg-card p-margin">
                <Text
                  className="text-[32px] text-foreground"
                  style={{ fontFamily: QURAN_FONT, lineHeight: 54, writingDirection: "rtl" }}
                >
                  {activeSurah.arabic}
                </Text>
                <Text className="mt-inline text-[19px] font-semibold text-foreground">
                  {activeSurah.number}. {activeSurah.name}
                </Text>
                <Text className="mt-inline text-[14px] text-muted-foreground">
                  {activeSurah.meaning} · {activeSurah.ayahs} ayahs
                </Text>
              </View>

              {/* Stepper */}
              <View className="rounded-card border-hairline border-border bg-card p-inset">
                <Text className="text-center text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Ayahs per day
                </Text>
                <View className="mt-item flex-row items-center justify-center gap-group">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease ayahs per day"
                    disabled={clampedPace <= 1}
                    onPress={() => handleAdjustPace(-1)}
                    className="h-[52px] w-[52px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70"
                    style={{ opacity: clampedPace <= 1 ? 0.4 : 1 }}
                  >
                    <SymbolView {...symbolProps("minus")} tintColor={colors.foreground} size={24} />
                  </Pressable>

                  <Text
                    className="min-w-[64px] text-center text-[44px] font-bold text-foreground"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {clampedPace}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase ayahs per day"
                    disabled={clampedPace >= maxPace}
                    onPress={() => handleAdjustPace(1)}
                    className="h-[52px] w-[52px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70"
                    style={{ opacity: clampedPace >= maxPace ? 0.4 : 1 }}
                  >
                    <SymbolView {...symbolProps("plus")} tintColor={colors.foreground} size={24} />
                  </Pressable>
                </View>

                {/* Quick pace chips */}
                <View className="mt-inset flex-row justify-center gap-stack">
                  {QUICK_PACES.map((value) => {
                    if (value > activeSurah.ayahs) return null;
                    const active = clampedPace === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        onPress={() => {
                          tick();
                          setPace(value);
                        }}
                        className={
                          active
                            ? "min-h-[38px] min-w-[54px] items-center justify-center rounded-control bg-primary px-item"
                            : "min-h-[38px] min-w-[54px] items-center justify-center rounded-control bg-secondary px-item"
                        }
                      >
                        <Text
                          className={
                            active
                              ? "text-[14px] font-semibold text-primary-foreground"
                              : "text-[14px] font-semibold text-foreground"
                          }
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {value}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Live preview */}
              <View className="rounded-card bg-secondary/70 p-inset">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[14px] text-muted-foreground">Total schedule</Text>
                  <Text
                    className="text-[15px] font-semibold text-foreground"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {totalDays} {totalDays === 1 ? "day" : "days"}
                  </Text>
                </View>
                <View className="mt-stack flex-row items-center justify-between">
                  <Text className="text-[14px] text-muted-foreground">Day 1 portion</Text>
                  <Text
                    className="text-[15px] font-semibold text-foreground"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {dayOneEnd === 1 ? "Ayah 1" : `Ayahs 1–${dayOneEnd}`}
                  </Text>
                </View>
              </View>

              {/* Pace-change reset warning */}
              {willResetTicks ? (
                <View className="flex-row items-start gap-stack rounded-card border-hairline border-destructive/40 bg-destructive/10 p-inset">
                  <SymbolView {...symbolProps("exclamationmark.triangle")} tintColor={colors.destructive} size={20} />
                  <Text className="flex-1 text-[13px] leading-[18px] text-foreground">
                    Changing pace resets your {existingPlan?.completedDays.length} completed day{" "}
                    {existingPlan?.completedDays.length === 1 ? "tick" : "ticks"} and starts a fresh schedule today.
                  </Text>
                </View>
              ) : null}
            </View>

            <View className="gap-stack pt-margin">
              <Button onPress={handleSave}>
                {existingPlan ? "Update Plan" : "Start Lesson Plan"}
              </Button>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
