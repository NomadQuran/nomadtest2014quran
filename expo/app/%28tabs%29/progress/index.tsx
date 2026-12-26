import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState } from "@/components/native";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { Button } from "@/components/ui/Button";
import { refreshAccount, useAccount } from "@/lib/account";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { buildPlanDays, getSortedPlans, useLessonPlans } from "@/lib/lesson-plans";
import { usePlayer } from "@/lib/player";
import {
  buildDailyBars,
  buildHeatmapWeeks,
  computeBestStreak,
  computeCurrentStreak,
  groupHistoryByDay,
  useProgress,
  type HistoryEntry,
} from "@/lib/progress";
import { QURAN_FONT } from "@/lib/quran";
import { useReading } from "@/lib/reading";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Section = "overview" | "surahs" | "history";

const HEAT_OPACITY = [0.1, 0.28, 0.48, 0.72, 1] as const;

function SegmentBar({ value, onChange }: { value: Section; onChange: (next: Section) => void }) {
  const options: { key: Section; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "surahs", label: "Surahs" },
    { key: "history", label: "History" },
  ];
  return (
    <View className="flex-row rounded-control border-hairline border-border bg-secondary p-[3px]">
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) {
                tick();
                onChange(opt.key);
              }
            }}
            className={`flex-1 items-center rounded-[10px] py-[8px] ${active ? "bg-card" : ""}`}
          >
            <Text
              className={`text-[13px] ${active ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StatCard({
  icon,
  iconColor,
  value,
  label,
  hint,
}: {
  icon: "flame" | "trophy" | "book" | "bolt";
  iconColor: string;
  value: string | number;
  label: string;
  hint?: string;
}) {
  return (
    <View className="flex-1 rounded-card border-hairline border-border bg-card p-inset">
      <View className="flex-row items-center justify-between">
        <SymbolView {...symbolProps(icon)} tintColor={iconColor} size={18} />
        {hint ? (
          <Text className="text-[11px] font-medium text-muted-foreground">{hint}</Text>
        ) : null}
      </View>
      <Text
        className="mt-stack text-[26px] font-bold text-foreground"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
      <Text className="mt-[2px] text-[12px] text-muted-foreground">{label}</Text>
    </View>
  );
}

function openHistoryEntry(entry: HistoryEntry) {
  tick();
  if (entry.kind === "plan_day" || entry.kind === "memorized") {
    router.push(`/plan/${entry.surahNumber}`);
    return;
  }
  if (entry.pageNumber) {
    router.push({ pathname: "/mushaf", params: { page: String(entry.pageNumber) } });
    return;
  }
  router.push({
    pathname: "/surah/[id]",
    params: { id: String(entry.surahNumber), ayah: String(entry.fromAyah) },
  });
}

export default function ProgressScreen() {
  const colors = useThemeColors();
  const clearance = useTabBarClearance();
  const { now } = usePlayer();
  const account = useAccount();
  const reading = useReading();
  const { plans } = useLessonPlans();
  const progress = useProgress();

  const [section, setSection] = useState<Section>("overview");
  const [refreshing, setRefreshing] = useState(false);

  const currentStreak = useMemo(
    () => computeCurrentStreak(progress.dailyStats),
    [progress.dailyStats],
  );
  const bestStreak = useMemo(
    () => computeBestStreak(progress.dailyStats, progress.storedBestStreak),
    [progress.dailyStats, progress.storedBestStreak],
  );
  const totalReviews = useMemo(
    () => progress.dailyStats.reduce((sum, s) => sum + s.reviews, 0),
    [progress.dailyStats],
  );
  const totalCorrect = useMemo(
    () => progress.dailyStats.reduce((sum, s) => sum + s.correct, 0),
    [progress.dailyStats],
  );
  const totalAyahsLearned = useMemo(
    () => progress.dailyStats.reduce((sum, s) => sum + s.ayahsLearned, 0),
    [progress.dailyStats],
  );
  const retention = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : null;

  const dailyBars = useMemo(() => buildDailyBars(progress.dailyStats), [progress.dailyStats]);
  const maxBar = useMemo(
    () => Math.max(1, ...dailyBars.map((b) => b.total)),
    [dailyBars],
  );
  const heatmapWeeks = useMemo(
    () => buildHeatmapWeeks(progress.dailyStats),
    [progress.dailyStats],
  );
  const groupedHistory = useMemo(
    () => groupHistoryByDay(progress.history),
    [progress.history],
  );

  const activeSurahs = useMemo(() => {
    const sorted = getSortedPlans(plans);
    return sorted
      .map((plan) => {
        const info = surahByNumber(plan.surahNumber);
        if (!info) return null;
        const days = buildPlanDays(plan);
        const completedDays = days.filter((d) => d.completed);
        const learnedAyahs = completedDays.reduce((sum, d) => sum + d.ayahCount, 0);
        const pct = Math.min(100, Math.round((learnedAyahs / Math.max(1, info.ayahs)) * 100));
        return {
          surah: info,
          learnedAyahs,
          totalAyahs: info.ayahs,
          completedDays: completedDays.length,
          totalDays: days.length,
          pct,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => b.pct - a.pct);
  }, [plans]);

  const xp = account.profile?.xp ?? progress.xp;
  const level = account.profile?.level ?? progress.level;
  const hasAnyActivity =
    progress.dailyStats.length > 0 || progress.history.length > 0 || activeSurahs.length > 0;
  const lastReadSurah = reading.lastRead ? surahByNumber(reading.lastRead.surah) : undefined;
  const bottomPad = clearance + (now ? PLAYER_BAR_HEIGHT + 24 : 24);

  const onRefresh = async () => {
    if (account.status !== "signedIn") return;
    setRefreshing(true);
    try {
      refreshAccount();
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          account.status === "signedIn" ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottomPad, gap: 16 },
        ]}
      >
        <SegmentBar value={section} onChange={setSection} />

        {account.status === "signedIn" && (!progress.online || progress.dirty) ? (
          <Text className="px-inline text-[12px] text-muted-foreground">
            Saved on this device; will sync when connected.
          </Text>
        ) : null}

        {section === "overview" ? (
          <View className="gap-item">
            {/* Hero 2x2 stat cards */}
            <View className="flex-row gap-item">
              <StatCard
                icon="flame"
                iconColor="#d97706"
                value={currentStreak}
                label="Day streak"
                hint={currentStreak > 0 ? "Active" : undefined}
              />
              <StatCard
                icon="trophy"
                iconColor={colors.primary}
                value={bestStreak}
                label="Best streak"
              />
            </View>
            <View className="flex-row gap-item">
              <StatCard
                icon="book"
                iconColor={colors.primary}
                value={totalAyahsLearned}
                label="Ayahs learned"
                hint={retention !== null ? `${retention}% acc` : undefined}
              />
              <StatCard
                icon="bolt"
                iconColor={colors.primary}
                value={account.status === "signedIn" ? xp.toLocaleString() : totalReviews}
                label={account.status === "signedIn" ? `XP · Lv ${level}` : "Total reviews"}
              />
            </View>

            {/* Continue reading quick jump */}
            {reading.lastRead && lastReadSurah ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Continue reading ${lastReadSurah.name} ayah ${reading.lastRead.ayah}`}
                onPress={() => {
                  tick();
                  router.push({
                    pathname: "/surah/[id]",
                    params: {
                      id: String(lastReadSurah.number),
                      ayah: String(reading.lastRead!.ayah),
                    },
                  });
                }}
                className="flex-row items-center gap-item rounded-card border-hairline border-border bg-card p-inset active:opacity-80"
              >
                <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-secondary">
                  <SymbolView {...symbolProps("book.fill")} tintColor={colors.primary} size={18} />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-muted-foreground">
                    Continue reading
                  </Text>
                  <Text className="mt-[1px] text-[15px] font-semibold text-foreground">
                    {lastReadSurah.name} · Ayah {reading.lastRead.ayah}
                  </Text>
                </View>
                <SymbolView
                  {...symbolProps("chevron.right")}
                  tintColor={colors.mutedForeground}
                  size={16}
                />
              </Pressable>
            ) : null}

            {/* 14-day activity bar chart */}
            <View className="rounded-card border-hairline border-border bg-card p-inset">
              <View className="flex-row items-baseline justify-between">
                <Text className="text-[15px] font-semibold text-foreground">Last 14 days</Text>
                <Text className="text-[12px] text-muted-foreground">
                  {dailyBars.reduce((sum, b) => sum + b.total, 0)} activities
                </Text>
              </View>
              <View className="mt-inset h-[96px] flex-row items-end justify-between gap-[4px]">
                {dailyBars.map((bar) => {
                  const pct = bar.total > 0 ? Math.max(12, Math.round((bar.total / maxBar) * 100)) : 6;
                  return (
                    <View key={bar.date} className="flex-1 items-center gap-[6px]">
                      <View className="w-full flex-1 justify-end">
                        <View
                          className="w-full rounded-t-[4px]"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: bar.total > 0 ? colors.primary : colors.secondary,
                            opacity: bar.total > 0 ? 1 : 0.7,
                          }}
                        />
                      </View>
                      <Text className="text-[10px] text-muted-foreground">{bar.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* 8-week activity heatmap */}
            <View className="rounded-card border-hairline border-border bg-card p-inset">
              <View className="flex-row items-baseline justify-between">
                <Text className="text-[15px] font-semibold text-foreground">8-week heatmap</Text>
                <View className="flex-row items-center gap-[4px]">
                  <Text className="text-[11px] text-muted-foreground">Less</Text>
                  {HEAT_OPACITY.map((opacity, i) => (
                    <View
                      key={i}
                      className="h-[10px] w-[10px] rounded-[3px]"
                      style={{
                        backgroundColor: i === 0 ? colors.secondary : colors.primary,
                        opacity: i === 0 ? 0.65 : opacity,
                      }}
                    />
                  ))}
                  <Text className="text-[11px] text-muted-foreground">More</Text>
                </View>
              </View>
              <View className="mt-item flex-row justify-between gap-[6px]">
                {heatmapWeeks.map((week, wIdx) => (
                  <View key={wIdx} className="flex-1 gap-[6px]">
                    {week.map((cell) => (
                      <View
                        key={cell.date}
                        className="aspect-square w-full rounded-[4px]"
                        style={{
                          backgroundColor: cell.level === 0 ? colors.secondary : colors.primary,
                          opacity: cell.level === 0 ? 0.55 : HEAT_OPACITY[cell.level],
                        }}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>

            {!hasAnyActivity && progress.ready ? (
              <View className="gap-item rounded-card border-hairline border-border bg-card p-inset">
                <Text className="text-[15px] font-semibold text-foreground">Start your streak</Text>
                <Text className="text-[13px] leading-[19px] text-muted-foreground">
                  Open any surah to build your reading history, or complete a daily lesson plan to keep your streak going.
                </Text>
                <View className="flex-row gap-item">
                  <View className="flex-1">
                    <Button
                      onPress={() => {
                        tick();
                        router.push("/(quran)");
                      }}
                    >
                      Open Quran
                    </Button>
                  </View>
                  <View className="flex-1">
                    <Button
                      variant="secondary"
                      onPress={() => {
                        tick();
                        router.push("/plans");
                      }}
                    >
                      Start a Plan
                    </Button>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : section === "surahs" ? (
          activeSurahs.length > 0 ? (
            <View className="gap-item">
              {activeSurahs.map((item) => (
                <Pressable
                  key={item.surah.number}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.surah.name}, ${item.pct}% completed`}
                  onPress={() => {
                    tick();
                    router.push(`/plan/${item.surah.number}`);
                  }}
                  className="rounded-card border-hairline border-border bg-card p-inset active:opacity-80"
                >
                  <View className="flex-row items-center justify-between gap-item">
                    <View className="flex-1">
                      <Text className="text-[16px] font-semibold text-foreground">
                        {item.surah.number}. {item.surah.name}
                      </Text>
                      <Text className="mt-[2px] text-[12px] text-muted-foreground">
                        {item.learnedAyahs}/{item.totalAyahs} ayahs · {item.completedDays}/{item.totalDays} days
                      </Text>
                    </View>
                    <Text
                      className="text-[20px] text-foreground"
                      style={{ fontFamily: QURAN_FONT, writingDirection: "rtl" }}
                    >
                      {item.surah.arabic}
                    </Text>
                  </View>
                  <View className="mt-item h-[6px] overflow-hidden rounded-full bg-secondary">
                    <View
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(item.pct > 0 ? 4 : 0, item.pct)}%` }}
                    />
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <EmptyState
              title="No surahs in progress yet"
              description="Create a lesson plan to track memorization progress across surahs."
              action={{ label: "Open Plans", onPress: () => router.push("/plans") }}
            />
          )
        ) : groupedHistory.length > 0 ? (
          <View className="gap-inset">
            {groupedHistory.map((group) => (
              <View key={group.date} className="gap-stack">
                <Text className="px-inline text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </Text>
                <View className="overflow-hidden rounded-card border-hairline border-border bg-card">
                  {group.items.map((item, idx) => {
                    const surah = surahByNumber(item.surahNumber);
                    const isMemo = item.kind === "memorized" || item.kind === "plan_day";
                    const range =
                      item.fromAyah === item.toAyah
                        ? `Ayah ${item.fromAyah}`
                        : `Ayahs ${item.fromAyah}–${item.toAyah}`;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() => openHistoryEntry(item)}
                        className={`flex-row items-center gap-item p-inset active:opacity-80 ${
                          idx > 0 ? "border-t-hairline border-border" : ""
                        }`}
                      >
                        <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-secondary">
                          <SymbolView
                            {...symbolProps(isMemo ? "checkmark.circle.fill" : "book")}
                            tintColor={colors.primary}
                            size={17}
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-[15px] font-semibold text-foreground">
                            {surah?.name ?? `Surah ${item.surahNumber}`}
                          </Text>
                          <Text className="mt-[1px] text-[12px] text-muted-foreground">
                            {isMemo ? "Memorized" : "Read"} · {range}
                            {item.pageNumber ? ` · p. ${item.pageNumber}` : ""}
                          </Text>
                        </View>
                        <SymbolView
                          {...symbolProps("chevron.right")}
                          tintColor={colors.mutedForeground}
                          size={15}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <EmptyState
            title="No reading history yet"
            description="Pages and ayahs you read or memorize will appear here for quick jumping back."
            action={{ label: "Open Quran", onPress: () => router.push("/(quran)") }}
          />
        )}
      </ScrollView>

      {now ? (
        <View
          className="absolute bottom-0 left-0 right-0 px-margin"
          style={{ paddingBottom: Math.max(12, clearance + 8) }}
        >
          <PlayerBar />
        </View>
      ) : null}
    </View>
  );
}
