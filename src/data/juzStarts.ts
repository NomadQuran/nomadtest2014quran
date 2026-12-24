/**
 * Juz (Para) start boundaries — the first ayah of each of the 30 juz.
 * Used by the Range Player's "End of Juz" preset.
 */
import { surahMap } from './surahs';

export interface JuzStart {
  juz: number;      // 1..30
  surah: number;    // 1..114
  ayah: number;     // 1-indexed
}

export const JUZ_STARTS: JuzStart[] = [
  { juz: 1,  surah: 1,   ayah: 1   },
  { juz: 2,  surah: 2,   ayah: 142 },
  { juz: 3,  surah: 2,   ayah: 253 },
  { juz: 4,  surah: 3,   ayah: 93  },
  { juz: 5,  surah: 4,   ayah: 24  },
  { juz: 6,  surah: 4,   ayah: 148 },
  { juz: 7,  surah: 5,   ayah: 82  },
  { juz: 8,  surah: 6,   ayah: 111 },
  { juz: 9,  surah: 7,   ayah: 88  },
  { juz: 10, surah: 8,   ayah: 41  },
  { juz: 11, surah: 9,   ayah: 93  },
  { juz: 12, surah: 11,  ayah: 6   },
  { juz: 13, surah: 12,  ayah: 53  },
  { juz: 14, surah: 15,  ayah: 1   },
  { juz: 15, surah: 17,  ayah: 1   },
  { juz: 16, surah: 18,  ayah: 75  },
  { juz: 17, surah: 21,  ayah: 1   },
  { juz: 18, surah: 23,  ayah: 1   },
  { juz: 19, surah: 25,  ayah: 21  },
  { juz: 20, surah: 27,  ayah: 56  },
  { juz: 21, surah: 29,  ayah: 46  },
  { juz: 22, surah: 33,  ayah: 31  },
  { juz: 23, surah: 36,  ayah: 28  },
  { juz: 24, surah: 39,  ayah: 32  },
  { juz: 25, surah: 41,  ayah: 47  },
  { juz: 26, surah: 46,  ayah: 1   },
  { juz: 27, surah: 51,  ayah: 31  },
  { juz: 28, surah: 58,  ayah: 1   },
  { juz: 29, surah: 67,  ayah: 1   },
  { juz: 30, surah: 78,  ayah: 1   },
];

/** Returns the 1..30 juz number containing the given ayah. */
export function juzForAyah(surah: number, ayah: number): number {
  for (let i = JUZ_STARTS.length - 1; i >= 0; i--) {
    const s = JUZ_STARTS[i];
    if (surah > s!.surah || (surah === s!.surah && ayah >= s!.ayah)) return s!.juz;
  }
  return 1;
}

/**
 * Given a starting ayah, returns the (surah, ayah) that ends the juz
 * containing that starting ayah. If the juz is the last (30), returns 114:6.
 */
export function findJuzEnd(surah: number, ayah: number): { surah: number; ayah: number } {
  const j = juzForAyah(surah, ayah);
  if (j >= 30) return { surah: 114, ayah: surahMap.get(114)?.numberOfAyahs ?? 6 };
  const next = JUZ_STARTS[j]; // JUZ_STARTS is 0-indexed, so j-th index is start of juz j+1
  // Step back one ayah from next juz's start.
  if (next!.ayah > 1) return { surah: next!.surah, ayah: next!.ayah - 1 };
  // Previous surah's last ayah.
  const prevSurah = next!.surah - 1;
  return { surah: prevSurah, ayah: surahMap.get(prevSurah)?.numberOfAyahs ?? 1 };
}
