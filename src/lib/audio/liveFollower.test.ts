// @ts-ignore
import { describe, expect, it } from "bun:test";
import { followProgress, normalizeArabic } from "./liveFollower";

const target = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ", "ٱلرَّحِيمِ"].map(normalizeArabic);

describe("liveFollower", () => {
  it("strips tashkeel and unifies alif forms", () => {
    expect(normalizeArabic("ٱللَّهِ")).toBe("الله");
  });
  it("follows spoken words in order", () => {
    expect(followProgress(["بسم", "الله"], target)).toBe(2);
  });
  it("skips a misheard word and catches up", () => {
    expect(followProgress(["بسم", "xyz", "الرحمن"], target)).toBe(3);
  });
  it("tolerates small spelling differences", () => {
    expect(followProgress(["بسم", "الله", "الرحمان", "الرحيم"], target)).toBe(4);
  });
});
