import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { EmptyState } from "@/components/native";
import { PlanBuilderSheet } from "@/components/plan-builder-sheet";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import {
  buildPlanDays,
  dayLabel,
  deletePlan,
  togglePlanDay,
  useLessonPlans,
  type PlanDay,
} from "@/lib/lesson-plans";
import { startRange, togglePlayback, usePlayer } from "@/lib/player";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function DayRow({
  surahNumber,
  surahName,
  day,
  isNextDue,
  isPlayingThis,
  onListen,
}: {
  surahNumber: number;
  surahName: string;
  day: PlanDay;
  isNextDue: boolean;
  isPlayingThis: boolean;
  onListen: () => void;
}) {
  const colors = useThemeColors();
  const rangeText = day.from === day.to ? `Ayah ${day.from}` : `Ayahs ${day.from}–${day.to}`;

  return (
    <View
      className={
        isNextDue && !day.completed
          ? "rounded-card border-hairline border-primary/50 bg-card p-inset"
          : "rounded-card border-hairline border-border bg-card p-inset"
      }
      style={{ opacity: day.completed ? 0.78 : 1 }}
    >
      <View className="flex-row items-center gap-item">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: day.completed }}
          accessibilityLabel={`Mark Day ${day.day} (${rangeText}) ${day.completed ? "incomplete" : "complete"}`}
          onPress={() => {
            tick();
            togglePlanDay(surahNumber, day.day);
          }}
          className="h-[32px] w-[32px] items-center justify-center rounded-full"
          style={{
            backgroundColor: day.completed ? colors.primary : "transparent",
            borderWidth: day.completed ? 0 : 2,
            borderColor: isNextDue ? colors.primary : colors.border,
          }}
          hitSlop={8}
        >
          {day.completed ? (
            <SymbolView {...symbolProps("checkmark")} tintColor={colors.primaryForeground} size={18} />
          ) : null}
        </Pressable>

        <View className="flex-1">
          <View className="flex-row items-center gap-stack">
            <Text
              className="text-[16px] font-semibold text-foreground"
              style={{
                textDecorationLine: day.completed ? "line-through" : "none",
                fontVariant: ["tabular-nums"],
              }}
            >
              Day {day.day}
            </Text>
            <Text className="text-[13px] text-muted-foreground">{dayLabel(day.date)}</Text>
            {isNextDue && !day.completed ? (
              <Text className="rounded-full bg-primary/15 px-stack py-[2px] text-[11px] font-semibold text-primary">
                Next
              </Text>
            ) : null}
          </View>
          <Text className="mt-[2px] text-[14px] text-muted-foreground">
            {surahName} · {rangeText} ({day.ayahCount})
          </Text>
        </View>
      </View>

      <View className="mt-item flex-row items-center gap-stack">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${isPlayingThis ? "Pause" : "Listen to"} Day ${day.day}`}
          onPress={() => {
            tick();
            onListen();
          }}
          className="min-h-[40px] flex-row items-center gap-inline rounded-control bg-secondary px-item active:bg-secondary/70"
        >
          <SymbolView
            {...symbolProps(isPlayingThis ? "pause.fill" : "play.fill")}
            tintColor={colors.foreground}
            size={16}
          />
          <Text className="text-[14px] font-semibold text-foreground">
            {isPlayingThis ? "Pause" : "Listen"}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Start 6446 session for Day ${day.day}`}
          onPress={() => {
            tick();
            router.push(`/plan/${surahNumber}/day/${day.day}`);
          }}
          className={
            isNextDue && !day.completed
              ? "min-h-[40px] flex-1 flex-row items-center justify-center gap-inline rounded-control bg-primary px-item active:opacity-85"
              : "min-h-[40px] flex-1 flex-row items-center justify-center gap-inline rounded-control bg-primary/15 px-item active:opacity-85"
          }
        >
          <Text
            className={
              isNextDue && !day.completed
                ? "text-[14px] font-semibold text-primary-foreground"
                : "text-[14px] font-semibold text-primary"
            }
          >
            {day.completed ? "Review Session" : "6446 Session"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function PlanDetailScreen() {
  const params = useLocalSearchParams<{ surah: string }>();
  const surahNumber = Number(params.surah);
  const colors = useThemeColors();
  const toast = useToast();
  const { plans, ready } = useLessonPlans();
  const { now, rangeState } = usePlayer();

  const [editVisible, setEditVisible] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const surah = surahByNumber(surahNumber);
  const plan = plans[String(surahNumber)];
  const days = useMemo(() => (plan ? buildPlanDays(plan) : []), [plan]);
  const completedCount = days.filter((d) => d.completed).length;
  const pct = days.length > 0 ? Math.round((completedCount / days.length) * 100) : 0;
  const nextDueDay = days.find((d) => !d.completed)?.day ?? null;

  if (!surah || (!plan && ready)) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ title: "Lesson Plan" }} />
        <EmptyState
          title="Plan not found"
          description="This lesson plan may have been removed."
          action={{ label: "Back to Plans", onPress: () => router.replace("/plans") }}
        />
      </View>
    );
  }

  if (!plan) return <View className="flex-1 bg-background" />;

  function handleListen(day: PlanDay) {
    const isSameRange =
      rangeState &&
      rangeState.config.start.surah === surahNumber &&
      rangeState.config.start.ayah === day.from &&
      rangeState.config.end.surah === surahNumber &&
      rangeState.config.end.ayah === day.to;
    if (isSameRange && now) {
      togglePlayback();
      return;
    }
    startRange({
      start: { surah: surahNumber, ayah: day.from },
      end: { surah: surahNumber, ayah: day.to },
      ayahRepeat: 1,
      rangeRepeat: 1,
      loop: true,
      label: `${surah!.name} · Day ${day.day}`,
    });
  }

  function handleConfirmDelete() {
    tick();
    deletePlan(surahNumber);
    toast.show({ message: `Removed ${surah!.name} plan` });
    router.replace("/plans");
  }

  const header = (
    <View className="gap-item pb-item pt-stack">
      {/* Summary card */}
      <View className="rounded-card border-hairline border-border bg-card p-inset">
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            <Text className="text-[20px] font-bold text-foreground">{surah.name}</Text>
            <Text className="mt-[2px] text-[13px] text-muted-foreground">
              {plan.ayahsPerDay} {plan.ayahsPerDay === 1 ? "ayah" : "ayahs"}/day · Started {dayLabel(plan.startDate)}
            </Text>
          </View>
          <Text
            className="text-[26px] text-foreground"
            style={{ fontFamily: QURAN_FONT, writingDirection: "rtl" }}
          >
            {surah.arabic}
          </Text>
        </View>

        <View className="mt-item flex-row items-center justify-between">
          <Text
            className="text-[14px] font-semibold text-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {completedCount} of {days.length} days complete
          </Text>
          <Text
            className="text-[14px] font-semibold text-primary"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {pct}%
          </Text>
        </View>
        <View className="mt-stack h-[8px] overflow-hidden rounded-full bg-secondary">
          <View
            className="h-full rounded-full bg-primary"
            style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
          />
        </View>

        <View className="mt-inset flex-row gap-stack">
          <Button
            variant="tinted"
            className="flex-1"
            onPress={() => {
              tick();
              setEditVisible(true);
            }}
          >
            Edit Pace
          </Button>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete lesson plan"
            onPress={() => {
              tick();
              setConfirmDelete((v) => !v);
            }}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control bg-destructive/10 px-item active:bg-destructive/20"
          >
            <SymbolView {...symbolProps("trash")} tintColor={colors.destructive} size={20} />
          </Pressable>
        </View>

        {confirmDelete ? (
          <View className="mt-item rounded-control border-hairline border-destructive/40 bg-destructive/10 p-item">
            <Text className="text-[14px] font-medium text-foreground">
              Delete this plan and its completed day ticks?
            </Text>
            <View className="mt-stack flex-row gap-stack">
              <Pressable
                accessibilityRole="button"
                onPress={handleConfirmDelete}
                className="min-h-[40px] flex-1 items-center justify-center rounded-control bg-destructive active:opacity-85"
              >
                <Text className="text-[14px] font-semibold text-destructive-foreground">Delete Plan</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmDelete(false)}
                className="min-h-[40px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-85"
              >
                <Text className="text-[14px] font-semibold text-foreground">Cancel</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <Text className="px-inline text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
        Daily Schedule
      </Text>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: surah.name }} />

      <FlatList
        className="flex-1"
        data={days}
        keyExtractor={(d) => String(d.day)}
        ItemSeparatorComponent={() => <View className="h-stack" />}
        ListHeaderComponent={header}
        renderItem={({ item }) => {
          const isPlayingThis = Boolean(
            now &&
              (now.playing || now.loading) &&
              rangeState &&
              rangeState.config.start.surah === surahNumber &&
              rangeState.config.start.ayah === item.from &&
              rangeState.config.end.surah === surahNumber &&
              rangeState.config.end.ayah === item.to,
          );
          return (
            <DayRow
              surahNumber={surahNumber}
              surahName={surah.name}
              day={item}
              isNextDue={item.day === nextDueDay}
              isPlayingThis={isPlayingThis}
              onListen={() => handleListen(item)}
            />
          );
        }}
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingBottom: now ? PLAYER_BAR_HEIGHT + 28 : 28 },
        ]}
      />

      {now ? (
        <View className="absolute bottom-0 left-0 right-0 px-margin pb-item">
          <PlayerBar openOnPress={false} />
        </View>
      ) : null}

      <PlanBuilderSheet
        visible={editVisible}
        initialSurah={surahNumber}
        onClose={() => setEditVisible(false)}
      />
    </View>
  );
}
