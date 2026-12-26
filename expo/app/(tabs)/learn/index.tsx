/**
 * Exact 1:1 port of the Learn hub screen (src/pages/LearnPage.tsx + src/components/learn/LearnHub.tsx).
 * Warm cream paper hub with Today, Revise, Journey, Reflections, and the Courses directory.
 */
import React, { useCallback, useMemo, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { LearnHub, SERIF_FONT, type LearnTab } from "@/components/learn/LearnHub";
import {
  ArrowRightIcon,
  BookMarkedIcon,
  BookOpenIcon,
  ChevronRightIcon,
  DropletsIcon,
  HandHeartIcon,
  HeartIcon,
  LandmarkIcon,
  LanguagesIcon,
  MusicIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  TypeIcon,
  XIcon,
} from "@/components/learn/LearnIcons";
import { PlanBuilderSheet } from "@/components/plan-builder-sheet";
import {
  getRecentLessonSurah,
  LEARN_PAPER_COLORS,
  loadLearnProgress,
  setRecentLessonSurah,
  type LearnProgressItem,
} from "@/lib/learn-hub";
import { getSortedPlans, useLessonPlans } from "@/lib/lesson-plans";
import { QURAN_FONT } from "@/lib/quran";
import { surahByNumber, surahs } from "@/lib/surahs";

type LearnTrackId = "all" | "foundations" | "quran" | "essentials" | "surahs";

const LEARN_TRACKS: { id: LearnTrackId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "foundations", label: "Reading foundations" },
  { id: "quran", label: "Quran" },
  { id: "essentials", label: "Islamic essentials" },
  { id: "surahs", label: "Practice by surah" },
];

type CourseItem = {
  group: LearnTrackId;
  title: string;
  subtitle: string;
  badge?: string;
  renderIcon: (color: string) => React.ReactNode;
  onPress: () => void;
};

export default function LearnScreen() {
  const { plans } = useLessonPlans();
  const [tab, setTab] = useState<LearnTab>("today");
  const [track, setTrack] = useState<LearnTrackId>("all");
  const [surahFilter, setSurahFilter] = useState<"juz" | "progress">("juz");
  const [surahSearch, setSurahSearch] = useState("");
  const [builderVisible, setBuilderVisible] = useState(false);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [dueModalOpen, setDueModalOpen] = useState(false);
  const [recentSurah, setRecentSurah] = useState<number | null>(null);
  const [progress, setProgress] = useState<LearnProgressItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getRecentLessonSurah().then((s) => {
        if (active) setRecentSurah(s);
      });
      void loadLearnProgress().then((items) => {
        if (active) setProgress(items);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const sortedPlans = useMemo(() => getSortedPlans(plans), [plans]);

  const memorizedAyahs = useMemo(
    () => progress.filter((p) => p.level >= 1),
    [progress],
  );

  const ayahsDueForReview = useMemo(() => {
    const now = Date.now();
    return progress.filter((p) => {
      if (p.level < 1 || !p.nextReview) return false;
      const ts = new Date(p.nextReview).getTime();
      return Number.isFinite(ts) && ts <= now;
    });
  }, [progress]);

  const openSurah = useCallback((surahNumber: number) => {
    router.push({ pathname: "/surah/[id]", params: { id: String(surahNumber) } });
  }, []);

  const courses: CourseItem[] = useMemo(
    () => [
      {
        group: "foundations",
        title: "Noorani Qa'idah",
        subtitle: "Tajweed foundations & pronunciation",
        badge: "17 lessons",
        renderIcon: (c) => <BookOpenIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Noorani Qa'idah"),
      },
      {
        group: "foundations",
        title: "Learn Arabic for Quran",
        subtitle: "Master the alphabet with lessons & quizzes",
        badge: "28 letters",
        renderIcon: (c) => <TypeIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Learn Arabic for Quran"),
      },
      {
        group: "foundations",
        title: "Harakat & Vowels",
        subtitle: "Quranic Arabic vowel marks",
        renderIcon: (c) => <LanguagesIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Harakat & Vowels"),
      },
      {
        group: "quran",
        title: "Popular Verses",
        subtitle: "Ayatul Kursi, Amana Rasool & more",
        renderIcon: (c) => <BookMarkedIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Popular Verses"),
      },
      {
        group: "quran",
        title: "Surah list",
        subtitle: "Your own surah playlist, looped with screen off",
        renderIcon: (c) => <MusicIcon size={16} color={c} />,
        onPress: () => router.push("/"),
      },
      {
        group: "essentials",
        title: "Hisn al-Muslim",
        subtitle: "Fortress of the Muslim",
        badge: "77+ duas",
        renderIcon: (c) => <ShieldCheckIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Hisn al-Muslim"),
      },
      {
        group: "essentials",
        title: "Dhikr & Adhkar",
        subtitle: "Daily remembrance with counter",
        renderIcon: (c) => <HandHeartIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Dhikr & Adhkar"),
      },
      {
        group: "essentials",
        title: "99 Names of Allah",
        subtitle: "Learn & quiz the Beautiful Names",
        badge: "99",
        renderIcon: (c) => <StarIcon size={16} color={c} />,
        onPress: () => setPendingNotice("99 Names of Allah"),
      },
      {
        group: "essentials",
        title: "Quranic Words",
        subtitle: "500 words covering most of the Quran",
        badge: "500",
        renderIcon: (c) => <StarIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Quranic Words"),
      },
      {
        group: "essentials",
        title: "Learn Wudu",
        subtitle: "Step-by-step ablution guide",
        renderIcon: (c) => <DropletsIcon size={16} color={c} />,
        onPress: () => setPendingNotice("Learn Wudu"),
      },
      {
        group: "essentials",
        title: "5 Pillars of Islam",
        subtitle: "The foundations of Muslim life",
        badge: "5",
        renderIcon: (c) => <LandmarkIcon size={16} color={c} />,
        onPress: () => setPendingNotice("5 Pillars of Islam"),
      },
      {
        group: "essentials",
        title: "6 Articles of Iman",
        subtitle: "The pillars of faith",
        badge: "6",
        renderIcon: (c) => <HeartIcon size={16} color={c} />,
        onPress: () => setPendingNotice("6 Articles of Iman"),
      },
    ],
    [],
  );

  // Al-Fatiha (1) + Juz Amma (78-114 reversed) when not searching; all 114 when searching.
  const displayedSurahs = useMemo(() => {
    const q = surahSearch.trim();
    if (q) {
      const lower = q.toLowerCase();
      return surahs.filter(
        (s) =>
          s.name.toLowerCase().includes(lower) ||
          s.arabic.includes(q) ||
          String(s.number) === lower ||
          s.meaning.toLowerCase().includes(lower),
      );
    }
    if (surahFilter === "progress") {
      const started = new Set(progress.filter((p) => p.level >= 1).map((p) => p.surahNumber));
      return surahs.filter((s) => started.has(s.number));
    }
    const fatiha = surahByNumber(1);
    const juzAmma = surahs.filter((s) => s.number >= 78 && s.number <= 114).reverse();
    return fatiha ? [fatiha, ...juzAmma] : juzAmma;
  }, [surahSearch, surahFilter, progress]);

  const surahPairs = useMemo(() => {
    const pairs: typeof displayedSurahs[] = [];
    for (let i = 0; i < displayedSurahs.length; i += 2) {
      pairs.push(displayedSurahs.slice(i, i + 2));
    }
    return pairs;
  }, [displayedSurahs]);

  const renderTrackIcon = (id: LearnTrackId, color: string) => {
    switch (id) {
      case "all":
        return <SparklesIcon size={14} color={color} />;
      case "foundations":
        return <TypeIcon size={14} color={color} />;
      case "quran":
        return <BookOpenIcon size={14} color={color} />;
      case "essentials":
        return <HandHeartIcon size={14} color={color} />;
      case "surahs":
        return <BookMarkedIcon size={14} color={color} />;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: LEARN_PAPER_COLORS.background }}>
      <LearnHub
        tab={tab}
        onTab={setTab}
        plans={sortedPlans}
        recentSurah={recentSurah}
        progress={progress}
        dueCount={ayahsDueForReview.length}
        memorizedCount={memorizedAyahs.length}
        onChooseSurah={() => setBuilderVisible(true)}
        onStartReview={() => {
          if (ayahsDueForReview.length > 0) setDueModalOpen(true);
        }}
        onPractice={() => {
          if (memorizedAyahs.length > 0) openSurah(memorizedAyahs[0]!.surahNumber);
        }}
      >
        {/* Track switcher */}
        <View
          style={{
            borderRadius: 16,
            borderWidth: 1,
            borderColor: LEARN_PAPER_COLORS.border,
            backgroundColor: LEARN_PAPER_COLORS.card,
            padding: 4,
            marginBottom: 16,
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 4 }}
          >
            {LEARN_TRACKS.map((t) => {
              const active = track === t.id;
              const fg = active
                ? LEARN_PAPER_COLORS.primaryForeground
                : LEARN_PAPER_COLORS.mutedForeground;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setTrack(t.id)}
                  style={{
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: active ? LEARN_PAPER_COLORS.primary : "transparent",
                  }}
                >
                  {renderTrackIcon(t.id, fg)}
                  <Text style={{ fontSize: 12, fontWeight: "600", color: fg }}>{t.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Course groups */}
        {LEARN_TRACKS.filter(
          (t) => t.id !== "all" && t.id !== "surahs" && (track === "all" || track === t.id),
        ).map((group) => {
          const items = courses.filter((c) => c.group === group.id);
          return (
            <View key={group.id} style={{ marginBottom: 20 }}>
              <Text
                style={{
                  fontSize: 10,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  color: LEARN_PAPER_COLORS.mutedForeground,
                  paddingHorizontal: 4,
                  marginBottom: 8,
                }}
              >
                {group.label}
              </Text>
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: LEARN_PAPER_COLORS.border,
                  backgroundColor: LEARN_PAPER_COLORS.card,
                  overflow: "hidden",
                }}
              >
                {items.map((c, idx) => (
                  <Pressable
                    key={c.title}
                    onPress={c.onPress}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderTopColor: LEARN_PAPER_COLORS.border,
                      backgroundColor: pressed ? LEARN_PAPER_COLORS.muted : "transparent",
                    })}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: LEARN_PAPER_COLORS.primaryBadgeBg,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {c.renderIcon(LEARN_PAPER_COLORS.primary)}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14,
                            fontWeight: "600",
                            color: LEARN_PAPER_COLORS.foreground,
                            flexShrink: 1,
                          }}
                        >
                          {c.title}
                        </Text>
                        {c.badge ? (
                          <View
                            style={{
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 6,
                              backgroundColor: LEARN_PAPER_COLORS.muted,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                color: LEARN_PAPER_COLORS.mutedForeground,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              {c.badge}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 12,
                          color: LEARN_PAPER_COLORS.mutedForeground,
                          marginTop: 1,
                        }}
                      >
                        {c.subtitle}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={LEARN_PAPER_COLORS.mutedForeground} />
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}

        {/* Practice by surah */}
        {track === "all" || track === "surahs" ? (
          <View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
                paddingHorizontal: 4,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  color: LEARN_PAPER_COLORS.mutedForeground,
                }}
              >
                Practice by surah
              </Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {(
                  [
                    ["juz", "Juz 'Amma"],
                    ["progress", "In progress"],
                  ] as const
                ).map(([id, label]) => {
                  const active = surahFilter === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setSurahFilter(id)}
                      style={{
                        height: 28,
                        paddingHorizontal: 10,
                        borderRadius: 9999,
                        borderWidth: 1,
                        borderColor: active
                          ? LEARN_PAPER_COLORS.primarySoftBorder
                          : LEARN_PAPER_COLORS.border,
                        backgroundColor: active
                          ? LEARN_PAPER_COLORS.primarySoftBg
                          : LEARN_PAPER_COLORS.card,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "500",
                          color: active
                            ? LEARN_PAPER_COLORS.primary
                            : LEARN_PAPER_COLORS.mutedForeground,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Search Input */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: LEARN_PAPER_COLORS.card,
                borderWidth: 1,
                borderColor: LEARN_PAPER_COLORS.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                height: 42,
                marginBottom: 16,
                gap: 8,
              }}
            >
              <SearchIcon size={16} color={LEARN_PAPER_COLORS.mutedForeground} />
              <TextInput
                value={surahSearch}
                onChangeText={setSurahSearch}
                placeholder="Search all 114 surahs..."
                placeholderTextColor={LEARN_PAPER_COLORS.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
                style={{
                  flex: 1,
                  fontSize: 14,
                  color: LEARN_PAPER_COLORS.foreground,
                  paddingVertical: 0,
                }}
              />
              {surahSearch ? (
                <Pressable onPress={() => setSurahSearch("")} hitSlop={8}>
                  <XIcon size={16} color={LEARN_PAPER_COLORS.mutedForeground} />
                </Pressable>
              ) : null}
            </View>

            {surahSearch ? (
              <Text
                style={{
                  fontSize: 12,
                  color: LEARN_PAPER_COLORS.mutedForeground,
                  marginBottom: 12,
                }}
              >
                {displayedSurahs.length} surah{displayedSurahs.length !== 1 ? "s" : ""} found
              </Text>
            ) : null}

            <View style={{ gap: 12 }}>
              {surahPairs.map((pair, idx) => (
                <View key={idx} style={{ flexDirection: "row", gap: 12 }}>
                  {pair.map((s) => {
                    const masteredCount = progress.filter(
                      (p) => p.surahNumber === s.number && p.level >= 5,
                    ).length;
                    const progressPercent = Math.round((masteredCount / s.ayahs) * 100);
                    return (
                      <Pressable
                        key={s.number}
                        onPress={() => openSurah(s.number)}
                        style={({ pressed }) => ({
                          position: "relative",
                          flex: 1,
                          borderRadius: 12,
                          padding: 16,
                          borderWidth: 1,
                          borderColor: LEARN_PAPER_COLORS.border,
                          backgroundColor: pressed
                            ? LEARN_PAPER_COLORS.muted
                            : LEARN_PAPER_COLORS.card,
                          overflow: "hidden",
                        })}
                      >
                        <Text
                          style={{
                            fontFamily: QURAN_FONT,
                            fontSize: 18,
                            lineHeight: 28,
                            color: LEARN_PAPER_COLORS.foreground,
                            marginBottom: 4,
                            writingDirection: "rtl",
                          }}
                        >
                          {s.arabic}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14,
                            fontWeight: "500",
                            color: LEARN_PAPER_COLORS.foreground,
                          }}
                        >
                          {s.name}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            color: LEARN_PAPER_COLORS.mutedForeground,
                          }}
                        >
                          {s.ayahs} verses
                        </Text>
                        {progressPercent > 0 ? (
                          <View
                            style={{
                              position: "absolute",
                              left: 0,
                              bottom: 0,
                              height: 4,
                              width: `${Math.min(100, progressPercent)}%`,
                              backgroundColor: LEARN_PAPER_COLORS.primary,
                            }}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                  {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>

            {!surahSearch && displayedSurahs.length === 0 ? (
              <Text
                style={{
                  fontSize: 12,
                  color: LEARN_PAPER_COLORS.mutedForeground,
                  textAlign: "center",
                  paddingVertical: 24,
                }}
              >
                No surahs in progress yet.
              </Text>
            ) : null}
          </View>
        ) : null}
      </LearnHub>

      {/* Choose a surah / Lesson Plan Builder */}
      <PlanBuilderSheet
        visible={builderVisible}
        onClose={() => setBuilderVisible(false)}
        onSaved={(surahNumber) => {
          void setRecentLessonSurah(surahNumber);
          setRecentSurah(surahNumber);
          router.push(`/plan/${surahNumber}`);
        }}
      />

      {/* Due Ayahs Quick Review Sheet */}
      <Modal
        visible={dueModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDueModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(25, 23, 20, 0.45)",
            justifyContent: "center",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              backgroundColor: LEARN_PAPER_COLORS.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: LEARN_PAPER_COLORS.border,
              padding: 20,
              maxHeight: "70%",
            }}
          >
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 22,
                color: LEARN_PAPER_COLORS.foreground,
              }}
            >
              Due for review
            </Text>
            <Text
              style={{
                marginTop: 4,
                fontSize: 14,
                color: LEARN_PAPER_COLORS.mutedForeground,
                marginBottom: 12,
              }}
            >
              {ayahsDueForReview.length} ayah{ayahsDueForReview.length === 1 ? "" : "s"} ready to revisit.
            </Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {ayahsDueForReview.slice(0, 30).map((item, idx) => {
                const s = surahByNumber(item.surahNumber);
                return (
                  <Pressable
                    key={`${item.surahNumber}-${item.ayahNumber}`}
                    onPress={() => {
                      setDueModalOpen(false);
                      router.push({
                        pathname: "/surah/[id]",
                        params: { id: String(item.surahNumber), ayah: String(item.ayahNumber) },
                      });
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: 12,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderTopColor: LEARN_PAPER_COLORS.border,
                    }}
                  >
                    <Text style={{ fontSize: 15, color: LEARN_PAPER_COLORS.foreground }}>
                      {s ? s.name : `Surah ${item.surahNumber}`} · Ayah {item.ayahNumber}
                    </Text>
                    <ArrowRightIcon size={16} color={LEARN_PAPER_COLORS.primary} />
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={() => setDueModalOpen(false)}
              style={{
                marginTop: 12,
                alignSelf: "flex-end",
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontSize: 14, color: LEARN_PAPER_COLORS.mutedForeground }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Course screen not yet ported notice */}
      <Modal
        visible={Boolean(pendingNotice)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingNotice(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(25, 23, 20, 0.45)",
            justifyContent: "center",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              backgroundColor: LEARN_PAPER_COLORS.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: LEARN_PAPER_COLORS.border,
              padding: 20,
            }}
          >
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 22,
                color: LEARN_PAPER_COLORS.foreground,
              }}
            >
              {pendingNotice}
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 14,
                lineHeight: 21,
                color: LEARN_PAPER_COLORS.mutedForeground,
              }}
            >
              This course screen will be translated next.
            </Text>
            <Pressable
              onPress={() => setPendingNotice(null)}
              style={{
                marginTop: 16,
                height: 44,
                borderRadius: 9999,
                backgroundColor: LEARN_PAPER_COLORS.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "600",
                  color: LEARN_PAPER_COLORS.primaryForeground,
                }}
              >
                OK
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
