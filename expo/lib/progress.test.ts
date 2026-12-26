import { describe, expect, it } from "vitest";

import {
  appendHistoryEntry,
  buildDailyBars,
  buildHeatmapWeeks,
  computeBestStreak,
  computeCurrentStreak,
  groupHistoryByDay,
  mergeDailyStats,
  type DailyStat,
  type HistoryEntry,
} from "./progress";

describe("Expo progress & streak engine", () => {
  it("max-merges daily stats without losing offline activity", () => {
    const server: DailyStat[] = [
      { date: "2026-12-24", reviews: 5, correct: 4, ayahsLearned: 2 },
      { date: "2026-12-25", reviews: 3, correct: 2, ayahsLearned: 1 },
    ];
    const local: DailyStat[] = [
      { date: "2026-12-25", reviews: 8, correct: 7, ayahsLearned: 3 },
      { date: "2026-12-26", reviews: 4, correct: 4, ayahsLearned: 2 },
    ];
    expect(mergeDailyStats(server, local)).toEqual([
      { date: "2026-12-24", reviews: 5, correct: 4, ayahsLearned: 2 },
      { date: "2026-12-25", reviews: 8, correct: 7, ayahsLearned: 3 },
      { date: "2026-12-26", reviews: 4, correct: 4, ayahsLearned: 2 },
    ]);
  });

  it("computes current streak with grace day for yesterday", () => {
    const stats: DailyStat[] = [
      { date: "2026-12-23", reviews: 2, correct: 2, ayahsLearned: 1 },
      { date: "2026-12-24", reviews: 3, correct: 3, ayahsLearned: 1 },
      { date: "2026-12-25", reviews: 1, correct: 1, ayahsLearned: 0 },
    ];
    expect(computeCurrentStreak(stats, "2026-12-26")).toBe(3);
    expect(computeCurrentStreak(stats, "2026-12-27")).toBe(0);
    expect(computeBestStreak(stats)).toBe(3);
  });

  it("builds 14 daily bars and 8x7 heatmap buckets", () => {
    const stats: DailyStat[] = [
      { date: "2026-12-26", reviews: 6, correct: 5, ayahsLearned: 2 },
    ];
    const bars = buildDailyBars(stats, "2026-12-26");
    expect(bars.length).toBe(14);
    expect(bars[13]?.total).toBe(8);

    const weeks = buildHeatmapWeeks(stats, "2026-12-26");
    expect(weeks.length).toBe(8);
    expect(weeks[0]?.length).toBe(7);
    expect(weeks[7]?.[6]?.level).toBe(4);
  });

  it("coalesces same-day same-surah reading history entries", () => {
    const first: HistoryEntry = {
      id: "r1",
      kind: "read",
      surahNumber: 2,
      fromAyah: 1,
      toAyah: 1,
      timestamp: "2026-12-26T08:00:00.000Z",
    };
    const second: HistoryEntry = {
      id: "r2",
      kind: "read",
      surahNumber: 2,
      fromAyah: 7,
      toAyah: 7,
      timestamp: "2026-12-26T08:10:00.000Z",
    };
    const merged = appendHistoryEntry([first], second);
    expect(merged.length).toBe(1);
    expect(merged[0]?.fromAyah).toBe(1);
    expect(merged[0]?.toAyah).toBe(7);

    const grouped = groupHistoryByDay(merged, "2026-12-26");
    expect(grouped[0]?.label).toBe("Today");
  });
});
