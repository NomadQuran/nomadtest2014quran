/**
 * Drill content for the Noorani course — one or more drills per lesson, mapped
 * to the stage of the Qa'idah where the standard method introduces them.
 *
 * Joining forms are built with ZWJ so the font renders the true positional
 * shapes, and the tajweed-colour drill is generated from the app's own
 * `tajweedRules` data so wording and colours match Mushaf view exactly.
 */

import { tajweedRules } from "@/data/tajweedRules";
import type {
  DrillLetter,
  JoiningFormSet,
  MakhrajPoint,
  NooraniDrill,
  TajweedColorItem,
} from "@/data/nooraniDrillTypes";

const ZWJ = "\u200D";

export const ARABIC_LETTERS: DrillLetter[] = [
  { letter: "ا", name: "alif", audioKey: "lesson-1/alif" },
  { letter: "ب", name: "baa", audioKey: "lesson-1/baa" },
  { letter: "ت", name: "taa", audioKey: "lesson-1/taa" },
  { letter: "ث", name: "thaa", audioKey: "lesson-1/thaa" },
  { letter: "ج", name: "jeem", audioKey: "lesson-1/jeem" },
  { letter: "ح", name: "haa", audioKey: "lesson-1/haa" },
  { letter: "خ", name: "khaa", audioKey: "lesson-1/khaa" },
  { letter: "د", name: "daal", audioKey: "lesson-1/daal" },
  { letter: "ذ", name: "dhaal", audioKey: "lesson-1/dhaal" },
  { letter: "ر", name: "raa", audioKey: "lesson-1/raa" },
  { letter: "ز", name: "zaay", audioKey: "lesson-1/zaay" },
  { letter: "س", name: "seen", audioKey: "lesson-1/seen" },
  { letter: "ش", name: "sheen", audioKey: "lesson-1/sheen" },
  { letter: "ص", name: "saad", audioKey: "lesson-1/saad" },
  { letter: "ض", name: "daad", audioKey: "lesson-1/daad" },
  { letter: "ط", name: "taa (heavy)", audioKey: "lesson-1/taa-heavy" },
  { letter: "ظ", name: "zaa (heavy)", audioKey: "lesson-1/zaa-heavy" },
  { letter: "ع", name: "ain", audioKey: "lesson-1/ain" },
  { letter: "غ", name: "ghain", audioKey: "lesson-1/ghain" },
  { letter: "ف", name: "faa", audioKey: "lesson-1/faa" },
  { letter: "ق", name: "qaf", audioKey: "lesson-1/qaf" },
  { letter: "ك", name: "kaf", audioKey: "lesson-1/kaf" },
  { letter: "ل", name: "laam", audioKey: "lesson-1/laam" },
  { letter: "م", name: "meem", audioKey: "lesson-1/meem" },
  { letter: "ن", name: "noon", audioKey: "lesson-1/noon" },
  { letter: "ه", name: "haa (light)", audioKey: "lesson-1/haa-light" },
  { letter: "و", name: "waaw", audioKey: "lesson-1/waaw" },
  { letter: "ي", name: "yaa", audioKey: "lesson-1/yaa" },
];

/** Letters that never join to the letter after them. */
const NON_CONNECTORS = new Set(["ا", "د", "ذ", "ر", "ز", "و"]);

const JOINING_WORDS: Record<string, string> = {
  ب: "كِتَاب",
  ت: "كِتَابَتْ",
  ث: "ثَلَاث",
  ج: "رَجُل",
  ح: "رَحْمَة",
  خ: "أَخْرَجَ",
  س: "بِسْم",
  ش: "بَشِير",
  ص: "نَصِير",
  ض: "أَرْض",
  ط: "بَاطِن",
  ظ: "عَظِيم",
  ع: "نِعْمَة",
  غ: "مَغْفِرَة",
  ف: "غَفُور",
  ق: "قُرْآن",
  ك: "مَكَان",
  ل: "عَالَم",
  م: "رَحْمَن",
  ن: "مَنَازِل",
  ه: "أَهْل",
  ي: "بَيْت",
};

function joiningSet(letter: string, name: string): JoiningFormSet {
  const nonConnector = NON_CONNECTORS.has(letter);
  return {
    letter,
    name,
    isolated: letter,
    initial: nonConnector ? letter : letter + ZWJ,
    medial: nonConnector ? ZWJ + letter : ZWJ + letter + ZWJ,
    final: ZWJ + letter,
    word: JOINING_WORDS[letter] ?? letter,
  };
}

export const MAKHRAJ_POINTS: MakhrajPoint[] = [
  { id: "jawf", label: "Jawf — empty space in mouth/throat", letters: ["ا", "و", "ي"], x: 52, y: 48 },
  { id: "aqsa-halq", label: "Deepest throat", letters: ["ء", "ه"], x: 20, y: 62 },
  { id: "wasat-halq", label: "Middle of the throat", letters: ["ع", "ح"], x: 26, y: 58 },
  { id: "adna-halq", label: "Nearest part of the throat", letters: ["غ", "خ"], x: 32, y: 54 },
  { id: "aqsa-lisan", label: "Back of tongue with soft palate", letters: ["ق", "ك"], x: 40, y: 50 },
  { id: "wasat-lisan", label: "Middle of tongue with palate", letters: ["ج", "ش", "ي"], x: 50, y: 44 },
  { id: "hafat-lisan", label: "Side edge of the tongue", letters: ["ض"], x: 56, y: 52 },
  { id: "taraf-lisan", label: "Tip of tongue with gum", letters: ["ل", "ن", "ر"], x: 66, y: 42 },
  { id: "nita", label: "Tip of tongue with upper gum ridge", letters: ["ط", "د", "ت"], x: 70, y: 40 },
  { id: "lisan-thanaya", label: "Tip of tongue with front teeth", letters: ["ظ", "ذ", "ث"], x: 76, y: 44 },
  { id: "safeer", label: "Tip of tongue with whistling", letters: ["ص", "س", "ز"], x: 74, y: 50 },
  { id: "shafatan", label: "The two lips", letters: ["ب", "م", "و"], x: 84, y: 46 },
  { id: "shafa-thanaya", label: "Inner lower lip with upper teeth", letters: ["ف"], x: 86, y: 52 },
  { id: "khaishum", label: "Khaishum — nasal passage (ghunnah)", letters: ["نّ", "مّ"], x: 40, y: 24 },
];

const RULE_OPTION_POOL = [
  "Izhar",
  "Idgham",
  "Iqlab",
  "Ikhfa",
  "Qalqalah",
  "Madd",
  "Ghunnah",
  "Laam Shamsiyyah",
];

function tajweedColorItems(categories: string[], limit = 4): TajweedColorItem[] {
  const items: TajweedColorItem[] = [];
  for (const rule of tajweedRules) {
    if (!categories.includes(rule.category)) continue;
    const example = rule.examples[0];
    if (!example) continue;
    const distractors = RULE_OPTION_POOL.filter((o) => !rule.name.includes(o)).slice(0, 3);
    items.push({
      arabic: example.arabic,
      ruleId: rule.id,
      ruleName: rule.name,
      options: [rule.name, ...distractors].sort(() => 0.5 - Math.random()),
      reference: example.surah ? `${example.surah} ${example.ayah ?? ""}`.trim() : undefined,
    });
    if (items.length >= limit) break;
  }
  return items;
}

const letters = (...names: string[]) =>
  ARABIC_LETTERS.filter((l) => names.includes(l.letter));

/** Drills keyed by lesson id. */
export const NOORANI_DRILLS: Record<number, NooraniDrill[]> = {
  1: [
    { kind: "letter-recognition", letters: ARABIC_LETTERS },
    { kind: "makhraj-map", points: MAKHRAJ_POINTS },
  ],
  2: [
    {
      kind: "harakat-matrix",
      letters: letters("ب", "ت", "ث", "ج", "د", "ر", "س", "ص", "ك", "ل", "م", "ن"),
      harakat: ["fatha", "kasra", "damma"],
    },
    { kind: "letter-recognition", letters: letters("ب", "ت", "ث", "ن", "ي") },
  ],
  3: [
    {
      kind: "mark-sound",
      items: [
        { arabic: "بًا", answer: "ban", options: ["ban", "bin", "bun", "b"], note: "Tanween fath — 'an'" },
        { arabic: "بٍ", answer: "bin", options: ["ban", "bin", "bun", "b"], note: "Tanween kasr — 'in'" },
        { arabic: "بٌ", answer: "bun", options: ["ban", "bin", "bun", "b"], note: "Tanween damm — 'un'" },
        { arabic: "كِتَابًا", answer: "kitaaban", options: ["kitaaban", "kitaabin", "kitaabun", "kitaab"] },
      ],
    },
  ],
  4: [
    {
      kind: "madd-duration",
      items: [
        { arabic: "قَالَ", counts: 2, label: "Madd Tabi'i — 2 counts", audioKey: "lesson-4/qaala" },
        { arabic: "قِيلَ", counts: 2, label: "Madd Tabi'i with yaa — 2 counts" },
        { arabic: "يَقُولُ", counts: 2, label: "Madd Tabi'i with waaw — 2 counts" },
      ],
    },
  ],
  5: [
    {
      kind: "mark-sound",
      items: [
        { arabic: "أَبْ", answer: "ab (stopped)", options: ["ab (stopped)", "aba", "abi", "abu"], note: "Sukoon — no vowel" },
        { arabic: "مِنْ", answer: "min (stopped)", options: ["min (stopped)", "mina", "minu", "mini"] },
        { arabic: "قُلْ", answer: "qul (stopped)", options: ["qul (stopped)", "qula", "quli", "qulu"] },
      ],
    },
  ],
  6: [
    { kind: "joining-forms", sets: ARABIC_LETTERS.map((l) => joiningSet(l.letter, l.name)) },
  ],
  7: [
    {
      kind: "mark-sound",
      items: [
        { arabic: "بَّ", answer: "bba (doubled)", options: ["bba (doubled)", "ba", "bin", "b"], note: "Shaddah doubles the letter" },
        { arabic: "رَبَّ", answer: "rabba", options: ["rabba", "raba", "rabbi", "rab"] },
        { arabic: "إِنَّ", answer: "inna", options: ["inna", "ina", "annа", "in"] },
      ],
    },
  ],
  8: [
    {
      kind: "mistake-spotting",
      prompt: "One word is recited without its shaddah. Tap it.",
      segments: [
        { text: "رَبِّ", wrong: false },
        { text: "العَالَمِينَ", wrong: false },
        { text: "الرَحْمَٰنِ", wrong: true, note: "Missing shaddah on the laam — should be الرَّحْمَٰنِ" },
        { text: "الرَّحِيمِ", wrong: false },
      ],
    },
  ],
  9: [
    { kind: "tajweed-color", items: tajweedColorItems(["lam"], 4) },
  ],
  10: [
    { kind: "tajweed-color", items: tajweedColorItems(["noon-sakinah"], 5) },
    {
      kind: "mistake-spotting",
      prompt: "One phrase applies the wrong Noon Sakinah rule. Tap it.",
      segments: [
        { text: "مِنْ أَمْرِهِ", wrong: false, note: "Izhar — clear noon before hamza" },
        { text: "مِنْ بَعْدِ", wrong: true, note: "Before ب the noon becomes meem (Iqlab), not a clear noon" },
        { text: "مِن مَّاءٍ", wrong: false, note: "Idgham with ghunnah" },
      ],
    },
  ],
  11: [
    { kind: "tajweed-color", items: tajweedColorItems(["meem-sakinah"], 3) },
  ],
  12: [
    {
      kind: "madd-duration",
      items: [
        { arabic: "جَاءَ", counts: 4, label: "Madd Muttasil — 4 to 5 counts" },
        { arabic: "بِمَا أُنْزِلَ", counts: 4, label: "Madd Munfasil — 4 to 5 counts" },
        { arabic: "الضَّالِّينَ", counts: 6, label: "Madd Lazim — 6 counts" },
        { arabic: "نَسْتَعِينُ", counts: 2, label: "Madd Tabi'i — 2 counts" },
      ],
    },
    { kind: "tajweed-color", items: tajweedColorItems(["madd"], 5) },
  ],
  13: [
    {
      kind: "mark-sound",
      items: [
        { arabic: "أَحَطْتُ", answer: "ahat-tu", options: ["ahat-tu", "ahatu", "ahatti", "ahtu"], note: "Shaddah meeting sukoon — hold, then release" },
        { arabic: "رَبِّهِمْ", answer: "rabbihim", options: ["rabbihim", "rabihim", "rabbahum", "rabihum"] },
      ],
    },
  ],
  14: [
    {
      kind: "mistake-spotting",
      prompt: "One reading merges two shaddahs incorrectly. Tap it.",
      segments: [
        { text: "إِنَّا كُلَّ", wrong: false },
        { text: "عَمَّ", wrong: false },
        { text: "الحَقَ", wrong: true, note: "Should be الحَقَّ — the shaddah is dropped" },
      ],
    },
  ],
  15: [
    {
      kind: "madd-duration",
      items: [
        { arabic: "الصَّاخَّةُ", counts: 6, label: "Madd with shaddah — 6 counts" },
        { arabic: "دَابَّةٍ", counts: 6, label: "Madd Lazim Muthaqqal — 6 counts" },
      ],
    },
  ],
  16: [
    {
      kind: "waqf",
      reference: "Al-Baqarah 2:2",
      tokens: [
        { text: "ذَٰلِكَ", stop: false },
        { text: "الْكِتَابُ", stop: false },
        { text: "لَا رَيْبَ", stop: true, sign: "ۛ" },
        { text: "فِيهِ", stop: true, sign: "ۛ" },
        { text: "هُدًى لِلْمُتَّقِينَ", stop: true, sign: "ۚ" },
      ],
    },
  ],
  17: [
    { kind: "tajweed-color", items: tajweedColorItems(["noon-sakinah", "madd", "qalqalah", "lam"], 6) },
    {
      kind: "waqf",
      reference: "Al-Fatihah 1:1-2",
      tokens: [
        { text: "بِسْمِ", stop: false },
        { text: "اللَّهِ", stop: false },
        { text: "الرَّحْمَٰنِ", stop: false },
        { text: "الرَّحِيمِ", stop: true, sign: "end of ayah" },
      ],
    },
    { kind: "makhraj-map", points: MAKHRAJ_POINTS },
  ],
};
