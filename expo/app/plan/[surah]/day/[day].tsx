import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { EmptyState } from "@/components/native";
import { PLAYER_BAR_HEIGHT, PlayerBar } from "@/components/player-bar";
import { Button } from "@/components/ui/Button";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { buildPlanDays, togglePlanDay, useLessonPlans } from "@/lib/lesson-plans";
import {
  advance,
  buildSteps,
  clearSession,
  focusRange,
  freshSession,
  grade,
  hiddenRange,
  loadSession,
  roundDone,
  roundsFor,
  saveSession,
  STAGES,
  stageOf,
  tapRep,
  toggleFlag,
  undoRep,
  type SessionState,
  type Step,
} from "@/lib/memorisation-session";
import { startRange, togglePlayback, usePlayer } from "@/lib/player";
import { usePreferences } from "@/lib/preferences";
import { arabicVerses, loadTranslation, QURAN_FONT, withoutVerseMark } from "@/lib/quran";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function splitWords(arabicLine: string): string[] {
  return withoutVerseMark(arabicLine)
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

function stepTitle(step: Step): string {
  if (step.kind === "prepare") return "Listen & Read";
  if (step.kind === "learn") return `Learn Ayah ${step.ayah}`;
  if (step.kind === "join") return `Join Ayahs ${step.from}–${step.to}`;
  if (step.kind === "seal") return "Seal Today's Portion";
  return "Session Complete";
}

export default function MemorisationSessionScreen() {
  const params = useLocalSearchParams<{ surah: string; day: string }>();
  const surahNumber = Number(params.surah);
  const dayNumber = Number(params.day);

  const colors = useThemeColors();
  const prefs = usePreferences();
  const { plans, ready } = useLessonPlans();
  const { now, rangeState } = usePlayer();

  const surah = surahByNumber(surahNumber);
  const plan = plans[String(surahNumber)];
  const days = useMemo(() => (plan ? buildPlanDays(plan) : []), [plan]);
  const planDay = useMemo(() => days.find((d) => d.day === dayNumber), [days, dayNumber]);
  const hasNextDay = dayNumber < days.length;

  const dayRange = useMemo(
    () => (planDay ? { from: planDay.from, to: planDay.to } : null),
    [planDay],
  );
  const steps = useMemo(() => (dayRange ? buildSteps(dayRange) : []), [dayRange]);
  const verses = useMemo(() => arabicVerses(surahNumber), [surahNumber]);

  const [session, setSession] = useState<SessionState>(freshSession);
  const [loaded, setLoaded] = useState(false);
  const [peek, setPeek] = useState(false);
  const [translation, setTranslation] = useState<string[] | null>(null);
  const closedRef = useRef(false);

  // Reset and load saved session whenever the surah/day/range changes.
  useEffect(() => {
    if (!dayRange) return;
    let active = true;
    closedRef.current = false;
    setLoaded(false);
    setPeek(false);
    void loadSession(surahNumber, dayNumber, dayRange).then((saved) => {
      if (!active) return;
      setSession(saved);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [surahNumber, dayNumber, dayRange]);

  // Optional translation for Prepare & review context.
  useEffect(() => {
    if (!prefs.showTranslation || !surah) {
      setTranslation(null);
      return;
    }
    let active = true;
    void loadTranslation(surahNumber, prefs.translationId)
      .then((lines) => {
        if (active) setTranslation(lines);
      })
      .catch(() => {
        if (active) setTranslation(null);
      });
    return () => {
      active = false;
    };
  }, [surahNumber, prefs.showTranslation, prefs.translationId, surah]);

  const currentStep = steps[session.step];
  const currentStage = currentStep ? stageOf(currentStep) : 0;

  // Persist session edits; clear and mark day complete when Close is reached.
  useEffect(() => {
    if (!loaded || !dayRange || !currentStep) return;
    if (currentStep.kind === "close") {
      if (!closedRef.current) {
        closedRef.current = true;
        togglePlanDay(surahNumber, dayNumber, true);
        void clearSession(surahNumber, dayNumber);
      }
      return;
    }
    void saveSession(surahNumber, dayNumber, dayRange, session);
  }, [loaded, dayRange, currentStep, session, surahNumber, dayNumber]);

  // Always re-hide text when step, round, count, or grading transitions.
  useEffect(() => {
    setPeek(false);
  }, [session.step, session.round, session.count, session.grading]);

  if (!surah || !planDay || !dayRange) {
    if (!ready) return <View className="flex-1 bg-background" />;
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ title: "Memorize" }} />
        <EmptyState
          title="Session unavailable"
          description="This lesson day could not be found."
          action={{ label: "Back to Plans", onPress: () => router.replace("/plans") }}
        />
      </View>
    );
  }

  if (!loaded || !currentStep) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ title: `Day ${dayNumber}` }} />
      </View>
    );
  }

  const focus = focusRange(currentStep, dayRange);
  const hidden = hiddenRange(currentStep, session, dayRange);
  const isHidden = hidden !== null && !peek;
  const rounds = roundsFor(currentStep);
  const activeRound = rounds[session.round];
  const isRoundDone = roundDone(session, currentStep);
  const isSeal = currentStep.kind === "seal";
  const isPrepare = currentStep.kind === "prepare";
  const isClose = currentStep.kind === "close";

  const focusAyahNumbers: number[] = [];
  for (let a = focus.from; a <= focus.to; a++) focusAyahNumbers.push(a);

  const isPlayingFocus = Boolean(
    now &&
      (now.playing || now.loading) &&
      rangeState &&
      rangeState.config.start.surah === surahNumber &&
      rangeState.config.start.ayah === focus.from &&
      rangeState.config.end.surah === surahNumber &&
      rangeState.config.end.ayah === focus.to,
  );

  function handleListenFocus() {
    tick();
    if (isPlayingFocus && now) {
      togglePlayback();
      return;
    }
    startRange({
      start: { surah: surahNumber, ayah: focus.from },
      end: { surah: surahNumber, ayah: focus.to },
      ayahRepeat: 1,
      rangeRepeat: 1,
      loop: true,
      label: `${surah!.name} ${focus.from === focus.to ? focus.from : `${focus.from}–${focus.to}`}`,
    });
  }

  const totalFlaggedWords = Object.values(session.flags).reduce((acc, list) => acc + list.length, 0);
  const totalRetries = Object.values(session.misses).reduce((acc, n) => acc + n, 0);
  const portionLabel =
    dayRange.from === dayRange.to ? `Ayah ${dayRange.from}` : `Ayahs ${dayRange.from}–${dayRange.to}`;

  const roundInstruction = isSeal
    ? "Recite today's entire portion from memory, then mark how it went."
    : activeRound?.mode === "look"
      ? "Read aloud while looking at the text. Tap after each pass."
      : "Recite from memory without looking. Tap after each pass.";

  const canUndo =
    session.grading || session.count > 0 || session.round > 0;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: `${surah.name} · Day ${dayNumber}` }} />

      <ScrollView
        className="flex-1"
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingTop: 12, paddingBottom: now ? PLAYER_BAR_HEIGHT + 36 : 36, gap: 16 },
        ]}
      >
        {/* 4-Stage Progress Bar */}
        <View className="flex-row gap-stack">
          {STAGES.map((label, idx) => {
            const active = idx === currentStage;
            const done = idx < currentStage;
            return (
              <View key={label} className="flex-1 items-center gap-inline">
                <View
                  className="h-[4px] w-full rounded-full"
                  style={{
                    backgroundColor: active || done ? colors.primary : colors.border,
                    opacity: done ? 0.55 : 1,
                  }}
                />
                <Text
                  className={
                    active
                      ? "text-[11px] font-semibold text-primary"
                      : "text-[11px] font-medium text-muted-foreground"
                  }
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Step Heading */}
        <View className="flex-row items-center justify-between gap-stack">
          <View className="flex-1">
            <Text className="text-[22px] font-bold text-foreground">{stepTitle(currentStep)}</Text>
            <Text className="mt-[2px] text-[13px] text-muted-foreground">
              {portionLabel} · Step {Math.min(session.step + 1, steps.length)} of {steps.length}
            </Text>
          </View>
          {!isClose ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlayingFocus ? "Pause audio" : "Listen to focus ayahs on loop"}
              onPress={handleListenFocus}
              className="min-h-[40px] flex-row items-center gap-inline rounded-control bg-secondary px-item active:bg-secondary/70"
            >
              <SymbolView
                {...symbolProps(isPlayingFocus ? "pause.fill" : "play.fill")}
                tintColor={colors.foreground}
                size={16}
              />
              <Text className="text-[13px] font-semibold text-foreground">
                {isPlayingFocus ? "Pause" : "Loop"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* ── PREPARE STAGE ── */}
        {isPrepare ? (
          <View className="gap-item">
            <View className="rounded-card border-hairline border-border bg-card p-inset">
              <Text className="mb-item text-[13px] leading-[19px] text-muted-foreground">
                Listen through today&apos;s portion and read the verses carefully before starting the 6446 rounds.
              </Text>
              <View className="gap-inset">
                {focusAyahNumbers.map((ayahNum) => {
                  const ar = verses[ayahNum - 1] ?? "";
                  const tr = translation?.[ayahNum - 1];
                  return (
                    <View key={ayahNum} className="gap-stack border-b border-hairline border-border pb-item last:border-b-0 last:pb-0">
                      <Text className="text-[12px] font-semibold text-primary">
                        {surah.number}:{ayahNum}
                      </Text>
                      <Text
                        className="text-right text-foreground"
                        style={{
                          fontFamily: QURAN_FONT,
                          fontSize: Math.round(28 * prefs.arabicFontScale),
                          lineHeight: Math.round(52 * prefs.arabicFontScale),
                          writingDirection: "rtl",
                        }}
                      >
                        {ar}
                      </Text>
                      {tr ? (
                        <Text
                          className="text-muted-foreground"
                          style={{
                            fontSize: Math.round(14 * prefs.translationFontScale),
                            lineHeight: Math.round(21 * prefs.translationFontScale),
                          }}
                        >
                          {tr}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>

            <Button
              onPress={() => {
                tick();
                setSession((s) => advance(s, steps));
              }}
            >
              Begin 6446
            </Button>
          </View>
        ) : null}

        {/* ── LEARN / JOIN / SEAL STAGES ── */}
        {!isPrepare && !isClose ? (
          <View className="gap-item">
            {/* Round strip for Learn (6446) & Join (3x3) */}
            {rounds.length > 0 ? (
              <View className="flex-row gap-stack">
                {rounds.map((r, idx) => {
                  const active = idx === session.round && !session.grading;
                  const complete = idx < session.round || (idx === session.round && session.grading);
                  return (
                    <View
                      key={`${r.mode}-${idx}`}
                      className="flex-1 items-center rounded-control border-hairline px-inline py-stack"
                      style={{
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active
                          ? `${colors.primary}20`
                          : complete
                            ? colors.secondary
                            : colors.card,
                      }}
                    >
                      <Text
                        className="text-[15px] font-bold"
                        style={{
                          color: active ? colors.primary : complete ? colors.mutedForeground : colors.foreground,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {r.target}×
                      </Text>
                      <Text
                        className="text-[11px]"
                        style={{ color: active ? colors.primary : colors.mutedForeground }}
                      >
                        {r.mode === "look" ? "Look" : "Memory"}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* Mode Instruction */}
            <View className="flex-row items-center gap-stack px-inline">
              <SymbolView
                {...symbolProps(session.grading ? "flag" : isHidden ? "eye.slash" : "eye")}
                tintColor={session.grading ? colors.primary : colors.mutedForeground}
                size={18}
              />
              <Text className="flex-1 text-[14px] leading-[19px] text-muted-foreground">
                {session.grading
                  ? "Tap any word you slipped on, then choose how that recitation went."
                  : roundInstruction}
              </Text>
            </View>

            {/* Focus Ayahs Card / Veil / Grading Word Picker */}
            <View className="rounded-card border-hairline border-border bg-card p-inset">
              {isHidden ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tap to peek at the verses"
                  onPress={() => {
                    tick();
                    setPeek(true);
                  }}
                  className="items-center justify-center py-group active:opacity-75"
                >
                  <SymbolView {...symbolProps("eye.slash")} tintColor={colors.mutedForeground} size={32} />
                  <Text className="mt-item text-[17px] font-semibold text-foreground">Recite from memory</Text>
                  <Text className="mt-inline text-[13px] text-muted-foreground">Tap to peek if you need a cue</Text>
                </Pressable>
              ) : session.grading ? (
                <View className="gap-inset">
                  {focusAyahNumbers.map((ayahNum) => {
                    const words = splitWords(verses[ayahNum - 1] ?? "");
                    const flagged = session.flags[String(ayahNum)] ?? [];
                    return (
                      <View key={ayahNum} className="gap-stack">
                        <Text className="text-[12px] font-semibold text-muted-foreground">
                          Ayah {ayahNum} — tap slipped words
                        </Text>
                        <View className="flex-row-reverse flex-wrap gap-stack">
                          {words.map((word, wIdx) => {
                            const isFlagged = flagged.includes(wIdx);
                            return (
                              <Pressable
                                key={`${ayahNum}-${wIdx}`}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isFlagged }}
                                onPress={() => {
                                  tick();
                                  setSession((s) => toggleFlag(s, ayahNum, wIdx));
                                }}
                                className="rounded-control border-hairline px-item py-stack"
                                style={{
                                  borderColor: isFlagged ? colors.destructive : colors.border,
                                  backgroundColor: isFlagged ? `${colors.destructive}22` : colors.secondary,
                                }}
                              >
                                <Text
                                  style={{
                                    fontFamily: QURAN_FONT,
                                    fontSize: Math.round(24 * prefs.arabicFontScale),
                                    lineHeight: Math.round(42 * prefs.arabicFontScale),
                                    color: isFlagged ? colors.destructive : colors.foreground,
                                    writingDirection: "rtl",
                                  }}
                                >
                                  {word}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View className="gap-item">
                  <View className="gap-inset">
                    {focusAyahNumbers.map((ayahNum) => (
                      <View key={ayahNum} className="gap-inline">
                        <Text className="text-[12px] font-semibold text-primary">
                          {surah.number}:{ayahNum}
                        </Text>
                        <Text
                          className="text-right text-foreground"
                          style={{
                            fontFamily: QURAN_FONT,
                            fontSize: Math.round(30 * prefs.arabicFontScale),
                            lineHeight: Math.round(56 * prefs.arabicFontScale),
                            writingDirection: "rtl",
                          }}
                        >
                          {verses[ayahNum - 1] ?? ""}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {hidden !== null ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        tick();
                        setPeek(false);
                      }}
                      className="min-h-[40px] flex-row items-center justify-center gap-inline rounded-control bg-secondary py-stack"
                    >
                      <SymbolView {...symbolProps("eye.slash")} tintColor={colors.foreground} size={16} />
                      <Text className="text-[13px] font-semibold text-foreground">Hide again</Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>

            {/* Grading Controls OR Tap-to-Count Controls */}
            {session.grading ? (
              <View className="gap-stack">
                <View className="flex-row gap-stack">
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      setSession((s) => grade(s, steps, false));
                    }}
                    className="min-h-[52px] flex-1 items-center justify-center rounded-control border-hairline border-destructive/40 bg-destructive/10 active:bg-destructive/20"
                  >
                    <Text className="text-[15px] font-semibold text-destructive">Needed help</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      setSession((s) => grade(s, steps, true));
                    }}
                    className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-85"
                  >
                    <Text className="text-[15px] font-semibold text-primary-foreground">I got through</Text>
                  </Pressable>
                </View>
                {canUndo ? (
                  <Button
                    variant="ghost"
                    onPress={() => {
                      tick();
                      setSession((s) => undoRep(s, currentStep));
                    }}
                  >
                    Undo last tap
                  </Button>
                ) : null}
              </View>
            ) : isSeal ? (
              <Button
                onPress={() => {
                  tick();
                  setSession((s) => advance(s, steps));
                }}
              >
                Mark It
              </Button>
            ) : activeRound ? (
              <View className="gap-item">
                {session.tries > 0 ? (
                  <Text className="text-center text-[13px] font-medium text-muted-foreground">
                    Retry #{session.tries} — steady recitation
                  </Text>
                ) : null}

                {/* Large thumb-friendly Tap to Count pad */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Recitation counter, ${session.count} of ${activeRound.target}`}
                  disabled={isRoundDone}
                  onPress={() => {
                    tick();
                    setSession((s) => tapRep(s, currentStep));
                  }}
                  className="min-h-[140px] items-center justify-center rounded-card border-hairline active:scale-[0.99]"
                  style={{
                    borderColor: isRoundDone ? colors.primary : colors.border,
                    backgroundColor: isRoundDone ? `${colors.primary}18` : colors.card,
                  }}
                >
                  <Text
                    className="text-[52px] font-bold"
                    style={{
                      color: isRoundDone ? colors.primary : colors.foreground,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {session.count}
                    <Text className="text-[28px] font-semibold text-muted-foreground"> / {activeRound.target}</Text>
                  </Text>
                  <Text className="mt-inline text-[14px] font-medium text-muted-foreground">
                    {isRoundDone ? "Round complete" : "Tap after each recitation"}
                  </Text>
                </Pressable>

                <View className="flex-row gap-stack">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Undo last count"
                    disabled={!canUndo}
                    onPress={() => {
                      tick();
                      setSession((s) => undoRep(s, currentStep));
                    }}
                    className="min-h-[48px] flex-row items-center justify-center gap-inline rounded-control bg-secondary px-inset active:bg-secondary/70"
                    style={{ opacity: canUndo ? 1 : 0.4 }}
                  >
                    <SymbolView {...symbolProps("arrow.uturn.backward")} tintColor={colors.foreground} size={18} />
                    <Text className="text-[14px] font-semibold text-foreground">Undo</Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    disabled={!isRoundDone}
                    onPress={() => {
                      tick();
                      setSession((s) => advance(s, steps));
                    }}
                    className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-85"
                    style={{ opacity: isRoundDone ? 1 : 0.4 }}
                  >
                    <Text className="text-[15px] font-semibold text-primary-foreground">
                      {session.round < rounds.length - 1 ? "Next Round" : "Check & Grade"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ── CLOSE STAGE ── */}
        {isClose ? (
          <View className="gap-item">
            <View className="items-center rounded-card border-hairline border-border bg-card p-margin">
              <View className="h-[56px] w-[56px] items-center justify-center rounded-full bg-primary/15">
                <SymbolView {...symbolProps("checkmark.circle.fill")} tintColor={colors.primary} size={32} />
              </View>
              <Text className="mt-item text-[22px] font-bold text-foreground">Day {dayNumber} complete</Text>
              <Text className="mt-inline text-center text-[14px] text-muted-foreground">
                {surah.name} · {portionLabel} has been marked done in your plan.
              </Text>

              <View className="mt-inset w-full flex-row gap-stack">
                <View className="flex-1 items-center rounded-control bg-secondary p-item">
                  <Text
                    className="text-[22px] font-bold text-foreground"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {totalFlaggedWords}
                  </Text>
                  <Text className="text-[12px] text-muted-foreground">Flagged words</Text>
                </View>
                <View className="flex-1 items-center rounded-control bg-secondary p-item">
                  <Text
                    className="text-[22px] font-bold text-foreground"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {totalRetries}
                  </Text>
                  <Text className="text-[12px] text-muted-foreground">Retries</Text>
                </View>
              </View>

              {totalFlaggedWords > 0 ? (
                <View className="mt-inset w-full gap-stack rounded-control bg-secondary/60 p-item">
                  <Text className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Words to revisit
                  </Text>
                  {Object.entries(session.flags)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([ayahKey, indices]) => {
                      const words = splitWords(verses[Number(ayahKey) - 1] ?? "");
                      const slipped = indices.map((i) => words[i]).filter(Boolean).join(" · ");
                      if (!slipped) return null;
                      return (
                        <View key={ayahKey} className="flex-row items-center justify-between gap-stack">
                          <Text className="text-[13px] font-semibold text-muted-foreground">Ayah {ayahKey}</Text>
                          <Text
                            className="flex-1 text-right text-foreground"
                            style={{ fontFamily: QURAN_FONT, fontSize: 20, lineHeight: 34, writingDirection: "rtl" }}
                          >
                            {slipped}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              ) : null}
            </View>

            <View className="gap-stack">
              {hasNextDay ? (
                <Button
                  onPress={() => {
                    tick();
                    router.replace(`/plan/${surahNumber}/day/${dayNumber + 1}`);
                  }}
                >
                  {`Start Day ${dayNumber + 1}`}
                </Button>
              ) : null}
              <Button
                variant={hasNextDay ? "tinted" : "default"}
                onPress={() => {
                  tick();
                  router.replace(`/plan/${surahNumber}`);
                }}
              >
                Back to Plan
              </Button>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {now ? (
        <View className="absolute bottom-0 left-0 right-0 px-margin pb-item">
          <PlayerBar openOnPress={false} />
        </View>
      ) : null}
    </View>
  );
}
