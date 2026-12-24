import { expect, test } from "bun:test";

import { ayahAtIndex, indexOfAyah, OPENING, queueFor, reciterById, reciters, stepAyah, verseUrl } from "./recitation";

test("a verse's recording is addressed by reciter, surah and verse", () => {
  expect(verseUrl(reciterById("mishary"), 2, 255)).toBe("https://everyayah.com/data/Alafasy_128kbps/002255.mp3");
});

test("the nine website reciters are offered and an unknown choice falls back to Mishary", () => {
  expect(reciters).toHaveLength(9);
  expect(reciterById("someone-removed").id).toBe("mishary");
});

test("a surah plays the Bismillah first, then every verse in order", () => {
  const queue = queueFor(112, "mishary");
  expect(queue?.opening).toBe(true);
  expect(queue?.urls).toHaveLength(5);
  expect(queue?.urls[0]).toEndWith("/001001.mp3");
  expect(queue?.urls[1]).toEndWith("/112001.mp3");
  expect(queue?.urls[4]).toEndWith("/112004.mp3");
});

test("Al-Fatihah and At-Tawbah have no separate Bismillah", () => {
  for (const surah of [1, 9]) {
    const queue = queueFor(surah, "husary");
    expect(queue?.opening).toBe(false);
    expect(queue?.urls[0]).toEndWith(`/00${surah}001.mp3`);
    expect(indexOfAyah(queue!, OPENING)).toBe(0);
    expect(ayahAtIndex(queue!, 0)).toBe(1);
  }
  expect(queueFor(1, "husary")?.urls).toHaveLength(7);
  expect(queueFor(9, "husary")?.urls).toHaveLength(129);
});

test("a tapped verse starts at that verse and playback stops at the surah's end", () => {
  const queue = queueFor(114, "sudais")!;
  expect(queue.urls[indexOfAyah(queue, 3)]).toEndWith("/114003.mp3");
  expect(ayahAtIndex(queue, indexOfAyah(queue, 3))).toBe(3);
  expect(stepAyah(queue, 3, 1)).toBe(4);
  expect(stepAyah(queue, 6, 1)).toBeNull();
  expect(stepAyah(queue, 1, -1)).toBe(OPENING);
  expect(stepAyah(queue, OPENING, -1)).toBeNull();
});

test("a surah that doesn't exist has nothing to play", () => {
  expect(queueFor(115, "mishary")).toBeNull();
});
