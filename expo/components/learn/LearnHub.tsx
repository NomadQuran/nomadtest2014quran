/**
 * Exact 1:1 port of src/components/learn/LearnHub.tsx with warm cream paper
 * tokens from .learn-paper in src/styles.css.
 */
import React, { useMemo } from "react";
import { router } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon } from "@/components/learn/LearnIcons";
import {
  juzProgress,
  LEARN_PAPER_COLORS,
  pickTodayPlan,
  type JuzProgress,
  type LearnProgressItem,
} from "@/lib/learn-hub";
import { buildPlanDays, type LessonPlan } from "@/lib/lesson-plans";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber } from "@/lib/surahs";

export type LearnTab = "today" | "revise" | "journey" | "reflections" | "courses";

const TABS: { id: LearnTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "revise", label: "Revise" },
  { id: "journey", label: "Journey" },
  { id: "reflections", label: "Reflections" },
];

const TITLES: Record<LearnTab, string> = {
  today: "Today",
  revise: "Revise",
  journey: "Journey",
  reflections: "Reflections",
  courses: "Courses",
};

export const SERIF_FONT = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "Georgia, serif",
});

interface LearnHubProps {
  tab: LearnTab;
  onTab: (tab: LearnTab) => void;
  plans: LessonPlan[];
  recentSurah: number | null;
  progress: LearnProgressItem[];
  dueCount: number;
  memorizedCount: number;
  onChooseSurah: () => void;
  onStartReview: () => void;
  onPractice: () => void;
  /** The existing course list, shown in the Courses view. */
  children: React.ReactNode;
}

const Row: React.FC<{
  title: string;
  detail?: string;
  onClick: () => void;
  isFirst?: boolean;
}> = ({ title, detail, onClick, isFirst = true }) => (
  <Pressable
    onPress={onClick}
    accessibilityRole="button"
    accessibilityLabel={detail ? `${title}, ${detail}` : title}
    style={({ pressed }) => ({
      flexDirection: "row",
      width: "100%",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 20,
      borderTopWidth: isFirst ? 0 : 1,
      borderTopColor: LEARN_PAPER_COLORS.border,
      backgroundColor: pressed ? LEARN_PAPER_COLORS.muted : "transparent",
    })}
  >
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text
        style={{
          fontSize: 15,
          color: LEARN_PAPER_COLORS.foreground,
          lineHeight: 22,
        }}
      >
        {title}
      </Text>
      {detail ? (
        <Text
          style={{
            fontSize: 14,
            color: LEARN_PAPER_COLORS.mutedForeground,
            lineHeight: 20,
          }}
        >
          {detail}
        </Text>
      ) : null}
    </View>
    <ChevronRightIcon size={16} color={LEARN_PAPER_COLORS.mutedForeground} />
  </Pressable>
);

const Label: React.FC<{ children: React.ReactNode; inCard?: boolean }> = ({
  children,
  inCard = false,
}) => (
  <Text
    style={{
      fontSize: 11,
      letterSpacing: 1.54,
      textTransform: "uppercase",
      color: LEARN_PAPER_COLORS.mutedForeground,
      marginBottom: inCard ? 0 : 8,
    }}
  >
    {children}
  </Text>
);

const cardStyle = {
  borderWidth: 1,
  borderColor: LEARN_PAPER_COLORS.border,
  borderRadius: 14,
  backgroundColor: LEARN_PAPER_COLORS.card,
  padding: 20,
} as const;

const listStyle = {
  borderWidth: 1,
  borderColor: LEARN_PAPER_COLORS.border,
  borderRadius: 14,
  backgroundColor: LEARN_PAPER_COLORS.card,
  overflow: "hidden",
} as const;

export const LearnHub: React.FC<LearnHubProps> = ({
  tab,
  onTab,
  plans,
  recentSurah,
  progress,
  dueCount,
  memorizedCount,
  onChooseSurah,
  onStartReview,
  onPractice,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();

  const today = useMemo(() => pickTodayPlan(plans, recentSurah), [plans, recentSurah]);
  const finished = useMemo(
    () =>
      plans.filter(
        (p) => surahByNumber(p.surahNumber) && buildPlanDays(p).every((d) => d.completed),
      ),
    [plans],
  );
  const juz = useMemo(() => juzProgress(progress), [progress]);
  const learnedTotal = useMemo(() => juz.reduce((sum, j) => sum + j.learned, 0), [juz]);

  const juzRows = useMemo(() => {
    const rows: JuzProgress[][] = [];
    for (let i = 0; i < juz.length; i += 5) {
      rows.push(juz.slice(i, i + 5));
    }
    return rows;
  }, [juz]);

  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    [],
  );

  const surah = today ? surahByNumber(today.plan.surahNumber) : undefined;
  const showStickyToday = tab === "today";
  const showStickyRevise = tab === "revise" && dueCount > 0;
  const hasStickyButton = showStickyToday || showStickyRevise;
  const actionBottom = Math.max(16, tabBarClearance + 16);

  return (
    <View style={{ flex: 1, backgroundColor: LEARN_PAPER_COLORS.background }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 512,
          alignSelf: "center",
          paddingTop: Math.max(20, insets.top + 8),
          paddingHorizontal: 24,
          paddingBottom: hasStickyButton ? actionBottom + 76 : Math.max(112, tabBarClearance + 32),
        }}
      >
        {/* Header */}
        <View style={{ paddingTop: 8 }}>
          {tab === "courses" ? (
            <Pressable
              onPress={() => onTab("today")}
              accessibilityRole="button"
              accessibilityLabel="Back to Today"
              style={{
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
                marginLeft: -10,
                marginBottom: 4,
              }}
            >
              <ArrowLeftIcon size={20} color={LEARN_PAPER_COLORS.foreground} />
            </Pressable>
          ) : (
            <Label>{dateLabel}</Label>
          )}
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontSize: 32,
              lineHeight: 40,
              color: LEARN_PAPER_COLORS.foreground,
            }}
          >
            {TITLES[tab]}
          </Text>
        </View>

        {/* Sub-tab bar */}
        {tab !== "courses" ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            style={{
              marginTop: 20,
              marginBottom: 32,
              borderBottomWidth: 1,
              borderBottomColor: LEARN_PAPER_COLORS.border,
              flexGrow: 0,
            }}
            contentContainerStyle={{
              flexDirection: "row",
              gap: 24,
            }}
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => onTab(t.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={{
                    paddingVertical: 10,
                    marginBottom: -1,
                    borderBottomWidth: 1,
                    borderBottomColor: active ? LEARN_PAPER_COLORS.foreground : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: active ? "400" : "300",
                      color: active
                        ? LEARN_PAPER_COLORS.foreground
                        : LEARN_PAPER_COLORS.mutedForeground,
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* TODAY TAB */}
        {tab === "today" ? (
          <View style={{ gap: 24 }}>
            {today && surah ? (
              <View style={cardStyle}>
                <Label inCard>Your plan</Label>
                <View
                  style={{
                    marginTop: 8,
                    flexDirection: "row",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: SERIF_FONT,
                      fontSize: 24,
                      lineHeight: 32,
                      color: LEARN_PAPER_COLORS.foreground,
                    }}
                  >
                    {surah.name}
                  </Text>
                  <Text
                    style={{
                      fontFamily: QURAN_FONT,
                      fontSize: 20,
                      lineHeight: 32,
                      color: LEARN_PAPER_COLORS.foreground,
                      writingDirection: "rtl",
                    }}
                  >
                    {surah.arabic}
                  </Text>
                </View>
                <Text
                  style={{
                    marginTop: 4,
                    fontSize: 15,
                    color: LEARN_PAPER_COLORS.mutedForeground,
                  }}
                >
                  Day {today.next.day} of {today.days.length} ·{" "}
                  {today.next.from === today.next.to
                    ? `Ayah ${today.next.from}`
                    : `Ayahs ${today.next.from}–${today.next.to}`}
                </Text>
                <View
                  accessibilityLabel={`${today.plan.completedDays.length} of ${today.days.length} days done`}
                  style={{ marginTop: 16, flexDirection: "row", gap: 4 }}
                >
                  {today.days.map((d) => (
                    <View
                      key={d.day}
                      style={{
                        height: 3,
                        flex: 1,
                        borderRadius: 9999,
                        backgroundColor: d.completed
                          ? LEARN_PAPER_COLORS.primary
                          : LEARN_PAPER_COLORS.border,
                      }}
                    />
                  ))}
                </View>
                <Pressable
                  onPress={() => router.push(`/plan/${today.plan.surahNumber}`)}
                  accessibilityRole="button"
                  style={{ marginTop: 16, alignSelf: "flex-start" }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: LEARN_PAPER_COLORS.foreground,
                      textDecorationLine: "underline",
                      textDecorationColor: LEARN_PAPER_COLORS.border,
                    }}
                  >
                    See the whole plan
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={cardStyle}>
                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontSize: 24,
                    lineHeight: 32,
                    color: LEARN_PAPER_COLORS.foreground,
                  }}
                >
                  Begin with one surah
                </Text>
                <Text
                  style={{
                    marginTop: 8,
                    fontSize: 15,
                    lineHeight: 24,
                    color: LEARN_PAPER_COLORS.mutedForeground,
                  }}
                >
                  Choose a surah and a gentle daily pace. A few ayahs each day is enough.
                </Text>
              </View>
            )}

            {dueCount > 0 || today ? (
              <View>
                <Label>In order</Label>
                <View style={listStyle}>
                  {dueCount > 0 ? (
                    <Row
                      isFirst
                      title="Review"
                      detail={`${dueCount} ayah${dueCount === 1 ? "" : "s"} due`}
                      onClick={onStartReview}
                    />
                  ) : null}
                  {today ? (
                    <Row
                      isFirst={dueCount === 0}
                      title="New ayahs"
                      detail={`${today.next.ayahCount} ayah${today.next.ayahCount === 1 ? "" : "s"} from ${surah?.name ?? "your plan"}`}
                      onClick={() =>
                        router.push(`/plan/${today.plan.surahNumber}/day/${today.next.day}`)
                      }
                    />
                  ) : null}
                </View>
              </View>
            ) : null}

            <View style={listStyle}>
              <Row
                isFirst
                title="Courses"
                detail="Reading, tajweed, duas and essentials"
                onClick={() => onTab("courses")}
              />
            </View>
          </View>
        ) : null}

        {/* REVISE TAB */}
        {tab === "revise" ? (
          <View style={{ gap: 24 }}>
            <View style={cardStyle}>
              <Label inCard>Due today</Label>
              {dueCount > 0 ? (
                <>
                  <Text
                    style={{
                      marginTop: 8,
                      fontFamily: SERIF_FONT,
                      fontSize: 24,
                      lineHeight: 32,
                      color: LEARN_PAPER_COLORS.foreground,
                    }}
                  >
                    {dueCount} ayah{dueCount === 1 ? "" : "s"}
                  </Text>
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 15,
                      color: LEARN_PAPER_COLORS.mutedForeground,
                    }}
                  >
                    Go over these before taking on anything new.
                  </Text>
                </>
              ) : (
                <Text
                  style={{
                    marginTop: 8,
                    fontSize: 15,
                    lineHeight: 24,
                    color: LEARN_PAPER_COLORS.mutedForeground,
                  }}
                >
                  Nothing is due today. What you know is resting well.
                </Text>
              )}
            </View>

            {memorizedCount > 0 || finished.length > 0 ? (
              <View>
                <Label>Keep it fresh</Label>
                <View style={listStyle}>
                  {memorizedCount > 0 ? (
                    <Row
                      isFirst
                      title="Practise what you know"
                      detail={`${memorizedCount} ayah${memorizedCount === 1 ? "" : "s"} learned`}
                      onClick={onPractice}
                    />
                  ) : null}
                  {finished.map((p, idx) => {
                    const s = surahByNumber(p.surahNumber);
                    if (!s) return null;
                    return (
                      <Row
                        key={p.surahNumber}
                        isFirst={memorizedCount === 0 && idx === 0}
                        title={s.name}
                        detail="Recite the whole surah"
                        onClick={() => router.push(`/plan/${p.surahNumber}`)}
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* JOURNEY TAB */}
        {tab === "journey" ? (
          <View style={{ gap: 24 }}>
            <View>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 24,
                  lineHeight: 32,
                  color: LEARN_PAPER_COLORS.foreground,
                }}
              >
                {learnedTotal.toLocaleString()} of 6,236 ayahs
              </Text>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 15,
                  color: LEARN_PAPER_COLORS.mutedForeground,
                }}
              >
                Each square is one juz. It fills as you learn its ayahs.
              </Text>
            </View>

            <View style={{ gap: 8 }}>
              {juzRows.map((row, rowIdx) => (
                <View key={rowIdx} style={{ flexDirection: "row", gap: 8 }}>
                  {row.map((j) => {
                    const pct = j.total ? Math.round((j.learned / j.total) * 100) : 0;
                    const complete = j.learned >= j.total;
                    return (
                      <View
                        key={j.juz}
                        accessibilityLabel={`Juz ${j.juz}: ${j.learned} of ${j.total} ayahs learned`}
                        style={{
                          position: "relative",
                          flex: 1,
                          aspectRatio: 1,
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                          borderWidth: 1,
                          borderColor: LEARN_PAPER_COLORS.border,
                          borderRadius: 10,
                          backgroundColor: LEARN_PAPER_COLORS.card,
                        }}
                      >
                        {pct > 0 ? (
                          <View
                            style={{
                              position: "absolute",
                              left: 0,
                              right: 0,
                              bottom: 0,
                              height: `${Math.min(100, pct)}%`,
                              backgroundColor: LEARN_PAPER_COLORS.primaryJuzFill,
                            }}
                          />
                        ) : null}
                        <Text
                          style={{
                            position: "relative",
                            fontFamily: SERIF_FONT,
                            fontSize: 18,
                            lineHeight: 22,
                            color: LEARN_PAPER_COLORS.foreground,
                          }}
                        >
                          {j.juz}
                        </Text>
                        <View style={{ position: "relative", marginTop: 1 }}>
                          {complete ? (
                            <CheckIcon size={14} color={LEARN_PAPER_COLORS.primary} />
                          ) : (
                            <Text
                              style={{
                                fontSize: 11,
                                color: LEARN_PAPER_COLORS.mutedForeground,
                              }}
                            >
                              {pct}%
                            </Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* REFLECTIONS TAB */}
        {tab === "reflections" ? (
          <View style={cardStyle}>
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 24,
                lineHeight: 32,
                color: LEARN_PAPER_COLORS.foreground,
              }}
            >
              Nothing written yet
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 15,
                lineHeight: 24,
                color: LEARN_PAPER_COLORS.mutedForeground,
              }}
            >
              When you finish a surah, a few words about what stayed with you will be kept here.
            </Text>
          </View>
        ) : null}

        {/* COURSES VIEW */}
        {tab === "courses" ? <View style={{ paddingTop: 8 }}>{children}</View> : null}
      </ScrollView>

      {/* Sticky main pill action (matches .learn-paper-action / .learn-paper-main) */}
      {hasStickyButton ? (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: actionBottom,
            paddingHorizontal: 24,
            alignItems: "center",
          }}
        >
          <Pressable
            onPress={() => {
              if (showStickyRevise) {
                onStartReview();
              } else if (today) {
                router.push(`/plan/${today.plan.surahNumber}/day/${today.next.day}`);
              } else {
                onChooseSurah();
              }
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({
              height: 52,
              width: "100%",
              maxWidth: 464,
              borderRadius: 9999,
              backgroundColor: LEARN_PAPER_COLORS.primary,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: LEARN_PAPER_COLORS.primaryForeground,
              }}
            >
              {showStickyRevise
                ? "Begin review"
                : today
                  ? "Begin today's portion"
                  : "Choose a surah"}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

export default LearnHub;
