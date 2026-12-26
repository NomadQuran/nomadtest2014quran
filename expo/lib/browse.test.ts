import { expect, test } from "bun:test";

import { JUZ_STARTS, juzOf, parseAyah, parseReference, searchSurahs } from "./browse";
import { surahByNumber } from "./surahs";

test("there are 30 Juz and each begins where the website says", () => {
  expect(JUZ_STARTS).toHaveLength(30);
  expect(JUZ_STARTS[0]).toEqual({ juz: 1, surah: 1, ayah: 1 });
  expect(JUZ_STARTS[1]).toEqual({ juz: 2, surah: 2, ayah: 142 });
  expect(JUZ_STARTS[29]).toEqual({ juz: 30, surah: 78, ayah: 1 });
});

test("a verse belongs to the Juz that began at or before it", () => {
  expect(juzOf({ surah: 2, ayah: 141 })).toBe(1);
  expect(juzOf({ surah: 2, ayah: 142 })).toBe(2);
  expect(juzOf({ surah: 114, ayah: 6 })).toBe(30);
});

test("a surah is found by number, by name as people type it, by meaning and in Arabic", () => {
  expect(searchSurahs("18")[0]?.number).toBe(18);
  expect(searchSurahs("baqara")[0]?.number).toBe(2);
  expect(searchSurahs("al baqarah")[0]?.number).toBe(2);
  expect(searchSurahs("yasin")[0]?.number).toBe(36);
  expect(searchSurahs("the cow").map((s) => s.number)).toContain(2);
  expect(searchSurahs("البقرة")[0]?.number).toBe(2);
  expect(searchSurahs("zzzz")).toHaveLength(0);
  expect(searchSurahs("  ")).toHaveLength(114);
});

test("a typed verse opens only when the surah has that verse", () => {
  expect(parseReference("2:255")).toEqual({ surah: 2, ayah: 255 });
  expect(parseReference("2 255")).toEqual({ surah: 2, ayah: 255 });
  expect(parseReference("kahf 10")).toEqual({ surah: 18, ayah: 10 });
  expect(parseReference("2:287")).toBeNull();
  expect(parseReference("115:1")).toBeNull();
  expect(parseReference("baqarah")).toBeNull();
});

test("jumping inside a surah accepts only its own verse numbers", () => {
  const fatihah = surahByNumber(1)!;
  expect(parseAyah("7", fatihah)).toBe(7);
  expect(parseAyah(" 3 ", fatihah)).toBe(3);
  expect(parseAyah("8", fatihah)).toBeNull();
  expect(parseAyah("0", fatihah)).toBeNull();
  expect(parseAyah("", fatihah)).toBeNull();
});
