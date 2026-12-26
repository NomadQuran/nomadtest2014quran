import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState } from "@/components/native";
import { PlanBuilderSheet } from "@/components/plan-builder-sheet";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { Button } from "@/components/ui/Button";
import { useAccount } from "@/lib/account";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import {
  buildPlanDays,
  dayLabel,
  getSortedPlans,
  useLessonPlans,
  type LessonPlan,
} from "@/lib/lesson-plans";
import { findActiveSessionSummary } from "@/lib/memorisation-session";
import { usePlayer } from "@/lib/player";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type ActiveSummary = { surah: number; day: number; stage: string };

function PlanCard({ plan }: { plan: LessonPlan }) {
  const colors = useThemeColors();
  const surah = surahByNumber(plan.surahNumber);
  if (!surah) return null;

  const days = buildPlanDays(plan);
  const completedCount = days.filter((d) => d.completed).length;
  const totalCount = days.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const nextDue = days.find((d) => !d.completed) ?? null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${surah.name} lesson plan, ${completedCount} of ${totalCount} days completed`}
      onPress={() => {
        tick();
        router.push(`/plan/${plan.surahNumber}`);
      }}
      className="rounded-card border-hairline border-border bg-card p-inset active:opacity-80"
    >
      <View className="flex-row items-start justify-between gap-item">
        <View className="flex-1">
          <Text className="text-[18px] font-semibold text-foreground">
            {surah.number}. {surah.name}
          </Text>
          <Text className="mt-[2px] text-[13px] text-muted-foreground">
            {plan.ayahsPerDay} {plan.ayahsPerDay === 1 ? "ayah" : "ayahs"}/day · {completedCount}/{totalCount} days
          </Text>
        </View>
        <Text
          className="text-[22px] text-foreground"
          style={{ fontFamily: QURAN_FONT, writingDirection: "rtl" }}
        >
          {surah.arabic}
        </Text>
      </View>

      {/* Progress bar */}
      <View className="mt-item h-[6px] overflow-hidden rounded-full bg-secondary">
        <View
          className="h-full rounded-full bg-primary"
          style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
        />
      </View>

      <View className="mt-item flex-row items-center justify-between">
        {nextDue ? (
          <View className="flex-1 flex-row items-center gap-inline pr-stack">
            <SymbolView {...symbolProps("calendar")} tintColor={colors.primary} size={15} />
            <Text numberOfLines={1} className="text-[13px] font-medium text-foreground">
              {dayLabel(nextDue.date)} ·{" "}
              {nextDue.from === nextDue.to ? `Ayah ${nextDue.from}` : `Ayahs ${nextDue.from}–${nextDue.to}`}
            </Text>
          </View>
        ) : (
          <View className="flex-1 flex-row items-center gap-inline pr-stack">
            <SymbolView {...symbolProps("checkmark.circle.fill")} tintColor={colors.primary} size={15} />
            <Text className="text-[13px] font-semibold text-primary">Completed</Text>
          </View>
        )}
        <SymbolView {...symbolProps("chevron.right")} tintColor={colors.mutedForeground} size={16} />
      </View>
    </Pressable>
  );
}

export default function PlansScreen() {
  const colors = useThemeColors();
  const clearance = useTabBarClearance();
  const { now } = usePlayer();
  const account = useAccount();
  const { plans, online, ready, pendingUpserts, pendingDeletes } = useLessonPlans();

  const [builderVisible, setBuilderVisible] = useState(false);
  const [resume, setResume] = useState<ActiveSummary | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void findActiveSessionSummary().then((found) => {
        if (active) setResume(found);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const sortedPlans = useMemo(() => getSortedPlans(plans), [plans]);
  const hasPending = Object.keys(pendingUpserts).length > 0 || pendingDeletes.length > 0;
  const resumeSurah = resume && plans[String(resume.surah)] ? surahByNumber(resume.surah) : undefined;
  const bottomPad = clearance + (now ? PLAYER_BAR_HEIGHT + 24 : 24);

  const header = (
    <View className="gap-item pb-item pt-stack">
      {resume && resumeSurah ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Resume ${resumeSurah.name} day ${resume.day}`}
          onPress={() => {
            tick();
            router.push(`/plan/${resume.surah}/day/${resume.day}`);
          }}
          className="flex-row items-center gap-item rounded-card border-hairline border-primary/40 bg-primary/10 p-inset active:opacity-80"
        >
          <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-primary">
            <SymbolView {...symbolProps("play.fill")} tintColor={colors.primaryForeground} size={18} />
          </View>
          <View className="flex-1">
            <Text className="text-[12px] font-semibold uppercase tracking-wider text-primary">
              Resume Session · {resume.stage}
            </Text>
            <Text className="mt-[2px] text-[16px] font-semibold text-foreground">
              {resumeSurah.name} — Day {resume.day}
            </Text>
          </View>
          <SymbolView {...symbolProps("chevron.right")} tintColor={colors.primary} size={18} />
        </Pressable>
      ) : null}

      {sortedPlans.length > 0 ? (
        <Button
          onPress={() => {
            tick();
            setBuilderVisible(true);
          }}
        >
          New Lesson Plan
        </Button>
      ) : null}

      {account.status === "signedIn" && (!online || hasPending) ? (
        <Text className="px-inline text-[12px] text-muted-foreground">
          Changes saved locally; will sync when online.
        </Text>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        data={sortedPlans}
        keyExtractor={(p) => String(p.surahNumber)}
        renderItem={({ item }) => <PlanCard plan={item} />}
        ItemSeparatorComponent={() => <View className="h-item" />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          ready ? (
            <EmptyState
              title="No lesson plans yet"
              description="Pick a surah and daily pace to memorize with guided 6446 sessions — works offline and syncs when signed in."
              action={{ label: "Create First Plan", onPress: () => setBuilderVisible(true) }}
            />
          ) : null
        }
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingBottom: bottomPad, flexGrow: 1 },
        ]}
      />

      {now ? (
        <View
          className="absolute bottom-0 left-0 right-0 px-margin"
          style={{ paddingBottom: Math.max(12, clearance + 8) }}
        >
          <PlayerBar />
        </View>
      ) : null}

      <PlanBuilderSheet
        visible={builderVisible}
        onClose={() => setBuilderVisible(false)}
        onSaved={(surahNumber) => router.push(`/plan/${surahNumber}`)}
      />
    </View>
  );
}
