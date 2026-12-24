import { describe, expect, test } from "bun:test";

import { applySavedChanges } from "./account";

const web = {
  bookmarks: [{ surahNumber: 92, ayahNumber: 2, timestamp: 5 }],
  pins: { "92": [2] },
};

describe("saved verses shared between the phone and the website", () => {
  test("a verse saved on the phone lands in both the website's bookmark list and its pins", () => {
    const out = applySavedChanges(web, { add: [{ surah: 2, ayah: 255 }], remove: [] }, 100);
    expect(out.bookmarks[0]).toEqual({ surahNumber: 2, ayahNumber: 255, timestamp: 100 });
    expect(out.pins).toEqual({ "92": [2], "2": [255] });
    expect(out.saved).toEqual([{ surah: 2, ayah: 255 }, { surah: 92, ayah: 2 }]);
    expect(out.changed).toBe(true);
  });

  test("a verse removed on the phone leaves both, and an emptied surah has no pins entry", () => {
    const out = applySavedChanges(web, { add: [], remove: [{ surah: 92, ayah: 2 }] }, 100);
    expect(out.bookmarks).toEqual([]);
    expect(out.pins).toEqual({});
    expect(out.saved).toEqual([]);
  });

  test("saving a verse the website already has changes nothing", () => {
    const out = applySavedChanges(web, { add: [{ surah: 92, ayah: 2 }], remove: [] }, 100);
    expect(out.changed).toBe(false);
    expect(out.bookmarks).toEqual(web.bookmarks);
  });

  test("a verse that does not exist is never saved", () => {
    const out = applySavedChanges(web, { add: [{ surah: 1, ayah: 8 }], remove: [] }, 100);
    expect(out.changed).toBe(false);
    expect(out.saved).toEqual([{ surah: 92, ayah: 2 }]);
  });

  test("a pin the bookmark list lacks still shows on the phone", () => {
    const out = applySavedChanges({ bookmarks: null, pins: { "1": [3] } }, { add: [], remove: [] }, 100);
    expect(out.saved).toEqual([{ surah: 1, ayah: 3 }]);
  });
});
