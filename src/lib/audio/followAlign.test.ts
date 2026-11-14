// @ts-ignore
import { describe, expect, it } from "bun:test";
import { advance, collapseIds, textToTokens } from "./followAlign";

const words = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ", "ٱلرَّحِيمِ"];

describe("followAlign", () => {
  it("maps Bismillah letters to model ids", () => {
    const { tokens } = textToTokens(["بِسْمِ"]);
    expect(tokens).toEqual([2, 31, 12, 24, 31]);
  });

  it("collapses blanks/repeats and maps long a", () => {
    expect(collapseIds([0, 2, 2, 0, 33, 37, 31])).toEqual([2, 30, 31]);
  });

  it("follows a real model decode of 1:1 to the last word", () => {
    // Actual output of the follower model on Alafasy reciting 1:1.
    const heard = collapseIds([2, 31, 23, 12, 31, 24, 31, 30, 23, 23, 30, 26, 31, 30, 10, 30, 6, 24, 33, 24, 31, 37, 10, 10, 30]);
    const { tokens, wordOf } = textToTokens(words);
    expect(advance(heard, tokens, wordOf, 0)).toBeGreaterThanOrEqual(3);
  });

  it("never moves backwards", () => {
    const { tokens, wordOf } = textToTokens(words);
    expect(advance([2, 31, 12, 24, 31], tokens, wordOf, 3)).toBe(3);
  });
});
