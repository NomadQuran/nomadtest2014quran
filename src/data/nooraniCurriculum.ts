// ============================================================
// NOORANI QA'IDAH CURRICULUM — Complete 17-Lesson Data
// ============================================================

export interface LetterGridItem {
  letter: string;
  transliteration: string;
  audioKey: string;
  harakat: string;
}

export interface TheoryCard {
  id: string;
  title: string;
  titleAr: string;
  content: string;
  example: string;
  exampleAr: string;
  audioKey?: string;
}

export interface PracticeWord {
  arabic: string;
  transliteration: string;
  translation: string;
  audioKey: string;
  tajweedNotes?: string;
}

export interface ExerciseOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface Exercise {
  id: string;
  type: "multiple-choice" | "listen-select" | "recite";
  question: string;
  questionAr?: string;
  audioKey?: string;
  options?: ExerciseOption[];
  correctAnswer?: string;
  hint?: string;
  points: number;
}

export interface NooraniLesson {
  id: number;
  title: string;
  titleAr: string;
  description: string;
  cdTrack: string;
  estimatedMinutes: number;
  prerequisites: number[];
  theory: TheoryCard[];
  letterGrid?: LetterGridItem[][];
  practiceWords: PracticeWord[];
  exercises: Exercise[];
}

export function getPrerequisitesMet(lessonId: number, completedIds: number[]): boolean {
  const lesson = NOORANI_CURRICULUM.find(l => l.id === lessonId);
  if (!lesson) return false;
  return lesson.prerequisites.every(p => completedIds.includes(p));
}

// ============================================================
// LESSON 1: The Arabic Alphabet
// ============================================================
const lesson1: NooraniLesson = {
  id: 1,
  title: "The Arabic Alphabet",
  titleAr: "الحُرُوفُ الهِجَائِيَّة",
  description: "Learn the 28 letters of the Arabic alphabet with their correct pronunciation (makhraj) and articulation points.",
  cdTrack: "Track 01",
  estimatedMinutes: 15,
  prerequisites: [],
  theory: [
    { id: "l1-t1", title: "Arabic has 28 letters", titleAr: "اللغة العربية لها ٢٨ حرفاً", content: "The Arabic alphabet consists of 28 letters. Unlike English, Arabic is written and read from right to left. Each letter has a specific sound and articulation point (makhraj) in the mouth or throat.", example: "alif, baa, taa, thaa...", exampleAr: "أ، ب، ت، ث...", audioKey: "lesson-1/intro" },
    { id: "l1-t2", title: "Makhraj — Articulation Points", titleAr: "مَخَارِجُ الحُرُوفِ", content: "Every Arabic letter is pronounced from a specific place in the mouth or throat. This is called makhraj. Correct makhraj is essential for proper Quranic recitation.", example: "ق is from the back of the throat (qaf)", exampleAr: "ق من أقصى الحلق", audioKey: "lesson-1/makhraj" },
    { id: "l1-t3", title: "Heavy vs Light Letters", titleAr: "الحُرُوفُ المُسْتَعْلِيَةُ وَالمُسْتَفِلَةُ", content: "Some Arabic letters are pronounced with a heavy (mufakkham) sound, others with a light (muraqqaq) sound. The heavy letters include: خ ص ض ط ظ غ ق.", example: "ق is heavy, ك is light", exampleAr: "ق ثقيلة، ك خفيفة", audioKey: "lesson-1/heavy-light" },
    { id: "l1-t4", title: "Letters That Look Alike", titleAr: "الحُرُوفُ المُتَشَابِهَةُ", content: "Many Arabic letters share the same skeleton and differ only in dots. Count the dots and note whether they sit above or below the letter.", example: "ب / ت / ث differ only by dots", exampleAr: "ب ت ث", audioKey: "lesson-1/lookalikes" },
    { id: "l1-t5", title: "Throat, Tongue and Lip Letters", titleAr: "حُرُوفُ الحَلْقِ وَاللِّسَانِ وَالشَّفَتَيْنِ", content: "The 28 letters come from three broad zones: the throat (ء ه ع ح غ خ), the tongue (most letters), and the lips (ب م و ف). Knowing the zone helps you avoid mixing similar sounds.", example: "ح from the middle of the throat, ه from the deepest part", exampleAr: "ح ه", audioKey: "lesson-1/zones" },
  ],
  letterGrid: [
    [
      { letter: "أ", transliteration: "alif", audioKey: "lesson-1/alif", harakat: "none" },
      { letter: "ب", transliteration: "baa", audioKey: "lesson-1/baa", harakat: "none" },
      { letter: "ت", transliteration: "taa", audioKey: "lesson-1/taa", harakat: "none" },
      { letter: "ث", transliteration: "thaa", audioKey: "lesson-1/thaa", harakat: "none" },
      { letter: "ج", transliteration: "jeem", audioKey: "lesson-1/jeem", harakat: "none" },
      { letter: "ح", transliteration: "haa", audioKey: "lesson-1/haa", harakat: "none" },
      { letter: "خ", transliteration: "khaa", audioKey: "lesson-1/khaa", harakat: "none" },
    ],
    [
      { letter: "د", transliteration: "daal", audioKey: "lesson-1/daal", harakat: "none" },
      { letter: "ذ", transliteration: "dhaal", audioKey: "lesson-1/dhaal", harakat: "none" },
      { letter: "ر", transliteration: "raa", audioKey: "lesson-1/raa", harakat: "none" },
      { letter: "ز", transliteration: "zaay", audioKey: "lesson-1/zaay", harakat: "none" },
      { letter: "س", transliteration: "seen", audioKey: "lesson-1/seen", harakat: "none" },
      { letter: "ش", transliteration: "sheen", audioKey: "lesson-1/sheen", harakat: "none" },
      { letter: "ص", transliteration: "saad", audioKey: "lesson-1/saad", harakat: "none" },
    ],
    [
      { letter: "ض", transliteration: "daad", audioKey: "lesson-1/daad", harakat: "none" },
      { letter: "ط", transliteration: "taa-heavy", audioKey: "lesson-1/taa-heavy", harakat: "none" },
      { letter: "ظ", transliteration: "zaa-heavy", audioKey: "lesson-1/zaa-heavy", harakat: "none" },
      { letter: "ع", transliteration: "ain", audioKey: "lesson-1/ain", harakat: "none" },
      { letter: "غ", transliteration: "ghain", audioKey: "lesson-1/ghain", harakat: "none" },
      { letter: "ف", transliteration: "faa", audioKey: "lesson-1/faa", harakat: "none" },
      { letter: "ق", transliteration: "qaf", audioKey: "lesson-1/qaf", harakat: "none" },
    ],
    [
      { letter: "ك", transliteration: "kaf", audioKey: "lesson-1/kaf", harakat: "none" },
      { letter: "ل", transliteration: "laam", audioKey: "lesson-1/laam", harakat: "none" },
      { letter: "م", transliteration: "meem", audioKey: "lesson-1/meem", harakat: "none" },
      { letter: "ن", transliteration: "noon", audioKey: "lesson-1/noon", harakat: "none" },
      { letter: "ه", transliteration: "haa-light", audioKey: "lesson-1/haa-light", harakat: "none" },
      { letter: "و", transliteration: "waaw", audioKey: "lesson-1/waaw", harakat: "none" },
      { letter: "ي", transliteration: "yaa", audioKey: "lesson-1/yaa", harakat: "none" },
    ],
  ],
  practiceWords: [
    { arabic: "أَبَ", transliteration: "aba", translation: "father", audioKey: "lesson-1/aba" },
    { arabic: "بَبَ", transliteration: "baba", translation: "door", audioKey: "lesson-1/baba" },
    { arabic: "تَبَ", transliteration: "taba", translation: "repented", audioKey: "lesson-1/taba" },
    { arabic: "ثَبَ", transliteration: "thaba", translation: "jumped", audioKey: "lesson-1/thaba" },
    { arabic: "جَبَ", transliteration: "jaba", translation: "he cut", audioKey: "lesson-1/jaba" },
    { arabic: "حَجَ", transliteration: "haja", translation: "he intended", audioKey: "lesson-1/haja" },
    { arabic: "خَدَ", transliteration: "khada", translation: "cheek", audioKey: "lesson-1/khada" },
    { arabic: "سَحَ", transliteration: "saha", translation: "it poured", audioKey: "lesson-1/saha" },
    { arabic: "شَدَ", transliteration: "shada", translation: "he tied", audioKey: "lesson-1/shada" },
    { arabic: "قَدَ", transliteration: "qada", translation: "he cut lengthwise", audioKey: "lesson-1/qada", tajweedNotes: "Heavy qaf from the back of the throat" },
  ],
  exercises: [
    { id: "l1-e1", type: "multiple-choice", question: "Which letter is pronounced from the lips?", questionAr: "أي حرف ينطق من الشفتين؟", options: [{ id: "a", text: "ق", isCorrect: false }, { id: "b", text: "ب", isCorrect: true }, { id: "c", text: "خ", isCorrect: false }, { id: "d", text: "ع", isCorrect: false }], hint: "Think of the letter 'b' in English — it's a lip sound.", points: 10 },
    { id: "l1-e2", type: "multiple-choice", question: "How many letters are in the Arabic alphabet?", questionAr: "كم حرفاً في الأبجدية العربية؟", options: [{ id: "a", text: "26", isCorrect: false }, { id: "b", text: "28", isCorrect: true }, { id: "c", text: "30", isCorrect: false }, { id: "d", text: "32", isCorrect: false }], points: 10 },
    { id: "l1-e3", type: "multiple-choice", question: "Which pair differs only by dots?", questionAr: "أي زوج يختلف بالنقاط فقط؟", options: [{ id: "a", text: "ب and ت", isCorrect: true }, { id: "b", text: "ع and م", isCorrect: false }, { id: "c", text: "ل and ق", isCorrect: false }, { id: "d", text: "س and ف", isCorrect: false }], hint: "Look at the skeleton shape, not the dots.", points: 10 },
    { id: "l1-e4", type: "multiple-choice", question: "Which letter comes from the deepest part of the throat?", questionAr: "أي حرف يخرج من أقصى الحلق؟", options: [{ id: "a", text: "ت", isCorrect: false }, { id: "b", text: "ب", isCorrect: false }, { id: "c", text: "ء", isCorrect: true }, { id: "d", text: "س", isCorrect: false }], points: 10 },
    { id: "l1-e5", type: "recite", question: "Recite the letters ب ت ث with clear separation", questionAr: "اقرأ الحروف ب ت ث بوضوح", points: 15 },
  ],
};

// ============================================================
// LESSON 2: Harakat — Short Vowels
// ============================================================
const lesson2: NooraniLesson = {
  id: 2,
  title: "Harakat — Short Vowels",
  titleAr: "الحَرَكَاتُ",
  description: "Master the three short vowels: Fatha (a), Kasra (i), and Damma (u). These are the foundation of Arabic pronunciation.",
  cdTrack: "Track 02",
  estimatedMinutes: 12,
  prerequisites: [1],
  theory: [
    { id: "l2-t1", title: "Fatha — The 'a' sound", titleAr: "الفَتْحَةُ", content: "Fatha is a short vowel pronounced as 'a' (like in 'cat'). It is written as a small diagonal stroke above the letter: ـَ", example: "بَ = ba", exampleAr: "بَ", audioKey: "lesson-2/fatha" },
    { id: "l2-t2", title: "Kasra — The 'i' sound", titleAr: "الكَسْرَةُ", content: "Kasra is a short vowel pronounced as 'i' (like in 'sit'). It is written as a small diagonal stroke below the letter: ـِ", example: "بِ = bi", exampleAr: "بِ", audioKey: "lesson-2/kasra" },
    { id: "l2-t3", title: "Damma — The 'u' sound", titleAr: "الضَّمَّةُ", content: "Damma is a short vowel pronounced as 'u' (like in 'put'). It is written as a small curl above the letter: ـُ", example: "بُ = bu", exampleAr: "بُ", audioKey: "lesson-2/damma" },
    { id: "l2-t4", title: "One Harakah = One Count", titleAr: "الحَرَكَةُ الوَاحِدَةُ", content: "A short vowel is held for exactly one count. Do not stretch it into a madd — that changes the meaning of the word.", example: "بَ = ba (short), بَا = baa (long)", exampleAr: "بَ / بَا", audioKey: "lesson-2/one-count" },
    { id: "l2-t5", title: "Harakat on Heavy Letters", titleAr: "الحَرَكَاتُ عَلَى الحُرُوفِ المُفَخَّمَةِ", content: "Heavy letters (خ ص ض ط ظ غ ق) keep their heaviness with every harakah. The mouth stays full and round even with Kasra.", example: "طِ stays heavy, تِ stays light", exampleAr: "طِ / تِ", audioKey: "lesson-2/heavy-harakat" },
  ],
  letterGrid: [
    [
      { letter: "بَ", transliteration: "ba", audioKey: "lesson-2/ba-fatha", harakat: "fatha" },
      { letter: "بِ", transliteration: "bi", audioKey: "lesson-2/bi-kasra", harakat: "kasra" },
      { letter: "بُ", transliteration: "bu", audioKey: "lesson-2/bu-damma", harakat: "damma" },
      { letter: "تَ", transliteration: "ta", audioKey: "lesson-2/ta-fatha", harakat: "fatha" },
      { letter: "تِ", transliteration: "ti", audioKey: "lesson-2/ti-kasra", harakat: "kasra" },
      { letter: "تُ", transliteration: "tu", audioKey: "lesson-2/tu-damma", harakat: "damma" },
    ],
  ],
  practiceWords: [
    { arabic: "كَتَبَ", transliteration: "kataba", translation: "he wrote", audioKey: "lesson-2/kataba" },
    { arabic: "كِتَابٌ", transliteration: "kitaabun", translation: "book", audioKey: "lesson-2/kitaab" },
    { arabic: "بَيْتٌ", transliteration: "baytun", translation: "house", audioKey: "lesson-2/bayt" },
    { arabic: "نَجَحَ", transliteration: "najaha", translation: "he succeeded", audioKey: "lesson-2/najaha" },
    { arabic: "ذَهَبَ", transliteration: "dhahaba", translation: "he went", audioKey: "lesson-2/dhahaba" },
    { arabic: "شَرِبَ", transliteration: "shariba", translation: "he drank", audioKey: "lesson-2/shariba" },
    { arabic: "سَمِعَ", transliteration: "sami'a", translation: "he heard", audioKey: "lesson-2/samia" },
    { arabic: "عَلِمَ", transliteration: "'alima", translation: "he knew", audioKey: "lesson-2/alima" },
    { arabic: "خُلِقَ", transliteration: "khuliqa", translation: "he was created", audioKey: "lesson-2/khuliqa", tajweedNotes: "Damma then Kasra then Fatha" },
    { arabic: "قَمَرٌ", transliteration: "qamarun", translation: "moon", audioKey: "lesson-2/qamar", tajweedNotes: "Heavy qaf with fatha" },
  ],
  exercises: [
    { id: "l2-e1", type: "multiple-choice", question: "What sound does Fatha make?", questionAr: "ما صوت الفتحة؟", options: [{ id: "a", text: "i", isCorrect: false }, { id: "b", text: "u", isCorrect: false }, { id: "c", text: "a", isCorrect: true }, { id: "d", text: "o", isCorrect: false }], hint: "Fatha is like the 'a' in 'cat'.", points: 10 },
    { id: "l2-e2", type: "multiple-choice", question: "Which mark sits below the letter?", questionAr: "أي علامة توضع تحت الحرف؟", options: [{ id: "a", text: "Fatha", isCorrect: false }, { id: "b", text: "Kasra", isCorrect: true }, { id: "c", text: "Damma", isCorrect: false }, { id: "d", text: "Sukoon", isCorrect: false }], points: 10 },
    { id: "l2-e3", type: "multiple-choice", question: "How is 'بُ' read?", questionAr: "كيف تقرأ 'بُ'؟", options: [{ id: "a", text: "ba", isCorrect: false }, { id: "b", text: "bi", isCorrect: false }, { id: "c", text: "bu", isCorrect: true }, { id: "d", text: "b", isCorrect: false }], points: 10 },
    { id: "l2-e4", type: "multiple-choice", question: "How long is a short vowel held?", questionAr: "كم يُمَدُّ الصوت في الحركة القصيرة؟", options: [{ id: "a", text: "One count", isCorrect: true }, { id: "b", text: "Two counts", isCorrect: false }, { id: "c", text: "Four counts", isCorrect: false }, { id: "d", text: "Six counts", isCorrect: false }], hint: "Short vowels are never stretched.", points: 10 },
    { id: "l2-e5", type: "recite", question: "Recite بَ بِ بُ then تَ تِ تُ", questionAr: "اقرأ بَ بِ بُ ثم تَ تِ تُ", points: 15 },
  ],
};

// ============================================================
// LESSON 3: Tanween — Nunation
// ============================================================
const lesson3: NooraniLesson = {
  id: 3,
  title: "Tanween — Nunation",
  titleAr: "التَّنْوِينُ",
  description: "Learn Tanween (Nunation): doubling the short vowels at the end of words to create an 'n' sound.",
  cdTrack: "Track 03",
  estimatedMinutes: 10,
  prerequisites: [1, 2],
  theory: [
    { id: "l3-t1", title: "Fathatayn — Double Fatha", titleAr: "التَّنْوِينُ بِالفَتْحَتَيْنِ", content: "Fathatayn (ـً) is two fatha marks at the end of a word, pronounced with an 'an' sound.", example: "كِتَاباً = kitaaban", exampleAr: "كِتَابًا", audioKey: "lesson-3/fathatayn" },
    { id: "l3-t2", title: "Kasratayn — Double Kasra", titleAr: "التَّنْوِينُ بِالكَسْرَتَيْنِ", content: "Kasratayn (ـٍ) is two kasra marks at the end of a word, pronounced with an 'in' sound.", example: "مُدَرِّسٍ = mudarrisin", exampleAr: "مُدَرِّسٍ", audioKey: "lesson-3/kasratayn" },
    { id: "l3-t3", title: "Dammatayn — Double Damma", titleAr: "التَّنْوِينُ بِالضَّمَّتَيْنِ", content: "Dammatayn (ـٌ) is two damma marks at the end of a word, pronounced with an 'un' sound.", example: "بَيْتٌ = baytun", exampleAr: "بَيْتٌ", audioKey: "lesson-3/dammatayn" },
    { id: "l3-t4", title: "The Alif After Fathatayn", titleAr: "الأَلِفُ بَعْدَ الفَتْحَتَيْنِ", content: "Fathatayn is usually written on an added Alif at the end of the word. The Alif is not pronounced when you continue — you only hear the 'an' sound.", example: "كِتَابًا = kitaaban", exampleAr: "كِتَابًا", audioKey: "lesson-3/alif-tanween" },
    { id: "l3-t5", title: "Tanween and Stopping", titleAr: "التَّنْوِينُ وَالوَقْفُ", content: "When you stop on a word ending in Tanween, the nunation disappears. Fathatayn becomes a long 'aa', while Kasratayn and Dammatayn become Sukoon.", example: "بَيْتٌ → بَيْتْ when stopping", exampleAr: "بَيْتْ", audioKey: "lesson-3/tanween-waqf" },
  ],
  practiceWords: [
    { arabic: "قَلَمٌ", transliteration: "qalamun", translation: "pen", audioKey: "lesson-3/qalam" },
    { arabic: "كِتَابٌ", transliteration: "kitaabun", translation: "book", audioKey: "lesson-3/kitaab" },
    { arabic: "مَدْرَسَةٌ", transliteration: "madrasatun", translation: "school", audioKey: "lesson-3/madrasa" },
    { arabic: "بَيْتٌ", transliteration: "baytun", translation: "house", audioKey: "lesson-3/bayt" },
    { arabic: "رَجُلاً", transliteration: "rajulan", translation: "a man", audioKey: "lesson-3/rajulan", tajweedNotes: "Fathatayn — 'an' sound" },
    { arabic: "عَلِيمٌ", transliteration: "'aleemun", translation: "All-Knowing", audioKey: "lesson-3/aleem", tajweedNotes: "Dammatayn — 'un' sound" },
    { arabic: "رَحِيمٍ", transliteration: "raheemin", translation: "Merciful", audioKey: "lesson-3/raheem", tajweedNotes: "Kasratayn — 'in' sound" },
    { arabic: "شَيْئًا", transliteration: "shay'an", translation: "a thing", audioKey: "lesson-3/shayan" },
    { arabic: "هُدًى", transliteration: "hudan", translation: "guidance", audioKey: "lesson-3/hudan", tajweedNotes: "Fathatayn on Alif Maqsura" },
    { arabic: "غَفُورٌ رَحِيمٌ", transliteration: "ghafoorun raheem", translation: "Forgiving, Merciful", audioKey: "lesson-3/ghafoor-raheem", tajweedNotes: "Tanween followed by ر — Idgham" },
  ],
  exercises: [
    { id: "l3-e1", type: "multiple-choice", question: "What sound does Tanween with Fatha make?", questionAr: "ما صوت التنوين بالفتحة؟", options: [{ id: "a", text: "in", isCorrect: false }, { id: "b", text: "un", isCorrect: false }, { id: "c", text: "an", isCorrect: true }, { id: "d", text: "en", isCorrect: false }], points: 10 },
    { id: "l3-e2", type: "multiple-choice", question: "What happens to Tanween when you stop on the word?", questionAr: "ماذا يحدث للتنوين عند الوقف؟", options: [{ id: "a", text: "It stays the same", isCorrect: false }, { id: "b", text: "It becomes Sukoon or a long 'aa'", isCorrect: true }, { id: "c", text: "It becomes a Shaddah", isCorrect: false }, { id: "d", text: "It becomes a Madd of 6 counts", isCorrect: false }], points: 10 },
    { id: "l3-e3", type: "multiple-choice", question: "How is 'عَلِيمٌ' read?", questionAr: "كيف تقرأ 'عليم'؟", options: [{ id: "a", text: "'aleeman", isCorrect: false }, { id: "b", text: "'aleemin", isCorrect: false }, { id: "c", text: "'aleemun", isCorrect: true }, { id: "d", text: "'aleem", isCorrect: false }], points: 10 },
    { id: "l3-e4", type: "multiple-choice", question: "Tanween is essentially:", questionAr: "التنوين في حقيقته:", options: [{ id: "a", text: "An extra Alif", isCorrect: false }, { id: "b", text: "A silent Noon at the end of a word", isCorrect: true }, { id: "c", text: "A doubled letter", isCorrect: false }, { id: "d", text: "A stop sign", isCorrect: false }], hint: "You hear an 'n' sound but no Noon is written.", points: 10 },
    { id: "l3-e5", type: "recite", question: "Recite قَلَمٌ قَلَمًا قَلَمٍ", questionAr: "اقرأ قَلَمٌ قَلَمًا قَلَمٍ", points: 15 },
  ],
};

// ============================================================
// LESSON 4: Madd — Lengthening
// ============================================================
const lesson4: NooraniLesson = {
  id: 4,
  title: "Madd — Lengthening",
  titleAr: "الْمَدُّ",
  description: "Learn Madd (lengthening) — extending the sound of a vowel for 2 counts (harakat).",
  cdTrack: "Track 04",
  estimatedMinutes: 12,
  prerequisites: [2, 3],
  theory: [
    { id: "l4-t1", title: "Alif Madd", titleAr: "مَدُّ الأَلِفِ", content: "When a letter with Fatha is followed by Alif (ا), the sound is lengthened for 2 counts.", example: "بَا = baa (2 counts)", exampleAr: "بَا", audioKey: "lesson-4/alif-madd" },
    { id: "l4-t2", title: "Waaw Madd", titleAr: "مَدُّ الوَاوِ", content: "When a letter with Damma is followed by Waaw (و), the sound is lengthened for 2 counts.", example: "بُو = buu", exampleAr: "بُو", audioKey: "lesson-4/waaw-madd" },
    { id: "l4-t3", title: "Yaa Madd", titleAr: "مَدُّ اليَاءِ", content: "When a letter with Kasra is followed by Yaa (ي), the sound is lengthened for 2 counts.", example: "بِي = bii", exampleAr: "بِي", audioKey: "lesson-4/yaa-madd" },
    { id: "l4-t4", title: "Madd Letters Carry No Harakah", titleAr: "حُرُوفُ المَدِّ لَا حَرَكَةَ لَهَا", content: "The three madd letters (ا و ي) never carry a harakah. If Waaw or Yaa has a vowel, it is a normal letter, not a madd.", example: "نُورٌ (madd) vs نَوْمٌ (leen, not madd)", exampleAr: "نُورٌ / نَوْمٌ", audioKey: "lesson-4/no-harakah" },
    { id: "l4-t5", title: "The Dagger Alif", titleAr: "الأَلِفُ الخَنْجَرِيَّةُ", content: "A small vertical stroke above a letter (ٰ) is a hidden Alif. It is read as a full 2-count madd even though no Alif is written.", example: "الرَّحْمَٰنِ = ar-rahmaan", exampleAr: "الرَّحْمَٰنِ", audioKey: "lesson-4/dagger-alif" },
  ],
  practiceWords: [
    { arabic: "قَالَ", transliteration: "qaala", translation: "he said", audioKey: "lesson-4/qaala" },
    { arabic: "نُورٌ", transliteration: "noorun", translation: "light", audioKey: "lesson-4/noor" },
    { arabic: "كَبِيرٌ", transliteration: "kabeerun", translation: "big", audioKey: "lesson-4/kabeer" },
    { arabic: "قُولُوا", transliteration: "qooloo", translation: "say (plural)", audioKey: "lesson-4/qooloo", tajweedNotes: "Waaw madd — 2 counts" },
    { arabic: "سَمِيعٌ", transliteration: "samee'un", translation: "All-Hearing", audioKey: "lesson-4/samee", tajweedNotes: "Yaa madd — 2 counts" },
    { arabic: "مَالِكِ", transliteration: "maaliki", translation: "master of", audioKey: "lesson-4/maaliki", tajweedNotes: "Alif madd — 2 counts" },
    { arabic: "يُوسُفُ", transliteration: "yoosufu", translation: "Yusuf", audioKey: "lesson-4/yoosuf" },
    { arabic: "الرَّحْمَٰنِ", transliteration: "ar-rahmaan", translation: "the Most Gracious", audioKey: "lesson-4/rahmaan", tajweedNotes: "Dagger Alif — read as 2-count madd" },
    { arabic: "نَصِيرًا", transliteration: "naseeran", translation: "helper", audioKey: "lesson-4/naseeran", tajweedNotes: "Yaa madd then Fathatayn" },
  ],
  exercises: [
    { id: "l4-e1", type: "multiple-choice", question: "Which letter is used for Madd after Fatha?", questionAr: "أي حرف يُستخدم للمد بعد الفتحة؟", options: [{ id: "a", text: "و", isCorrect: false }, { id: "b", text: "ي", isCorrect: false }, { id: "c", text: "ا", isCorrect: true }, { id: "d", text: "ن", isCorrect: false }], points: 10 },
    { id: "l4-e2", type: "multiple-choice", question: "Which word contains a Waaw madd?", questionAr: "أي كلمة تحتوي على مد الواو؟", options: [{ id: "a", text: "نَوْمٌ", isCorrect: false }, { id: "b", text: "نُورٌ", isCorrect: true }, { id: "c", text: "وَلَدٌ", isCorrect: false }, { id: "d", text: "يَوْمٌ", isCorrect: false }], hint: "A madd Waaw follows a Damma and has no vowel of its own.", points: 10 },
    { id: "l4-e3", type: "multiple-choice", question: "How long is a natural madd held?", questionAr: "كم مقدار المد الطبيعي؟", options: [{ id: "a", text: "1 count", isCorrect: false }, { id: "b", text: "2 counts", isCorrect: true }, { id: "c", text: "4 counts", isCorrect: false }, { id: "d", text: "6 counts", isCorrect: false }], points: 10 },
    { id: "l4-e4", type: "multiple-choice", question: "The small vertical stroke (ٰ) means:", questionAr: "ماذا تعني الألف الصغيرة (ٰ)؟", options: [{ id: "a", text: "Sukoon", isCorrect: false }, { id: "b", text: "A hidden Alif read as madd", isCorrect: true }, { id: "c", text: "A doubled letter", isCorrect: false }, { id: "d", text: "A stop", isCorrect: false }], points: 10 },
    { id: "l4-e5", type: "recite", question: "Recite بَا بُو بِي with an even 2-count madd", questionAr: "اقرأ بَا بُو بِي بمد حركتين", points: 15 },
  ],
};

// ============================================================
// LESSON 5: Sukoon — Resting
// ============================================================
const lesson5: NooraniLesson = {
  id: 5,
  title: "Sukoon — Resting",
  titleAr: "السُّكُونُ",
  description: "Learn Sukoon — the absence of a vowel. The letter is pronounced crisply without any extension.",
  cdTrack: "Track 05",
  estimatedMinutes: 10,
  prerequisites: [2, 3, 4],
  theory: [
    { id: "l5-t1", title: "What is Sukoon?", titleAr: "مَا هُوَ السُّكُونُ؟", content: "Sukoon (ـْ) is a small circle placed above a letter to indicate that the letter has no vowel.", example: "بْ = b (crisp, no vowel)", exampleAr: "بْ", audioKey: "lesson-5/sukoon-intro" },
    { id: "l5-t2", title: "Closed vs Open Syllables", titleAr: "المَقْطَعُ المُغْلَقُ وَالمَفْتُوحُ", content: "A letter with a harakah followed by a letter with Sukoon forms a closed syllable. Read the two letters together in one push of breath — never break between them.", example: "أَبْ = ab (one syllable, not a-ba)", exampleAr: "أَبْ", audioKey: "lesson-5/syllables" },
    { id: "l5-t3", title: "Qalqalah Letters", titleAr: "حُرُوفُ القَلْقَلَةِ", content: "Five letters gathered in قُطْبُ جَدٍّ (ق ط ب ج د) produce a slight echo or bounce when they carry Sukoon. Do not add a vowel to the echo.", example: "يَجْعَلُ = yaj'alu (light bounce on ج)", exampleAr: "يَجْعَلُ", audioKey: "lesson-5/qalqalah" },
    { id: "l5-t4", title: "Sukoon at the End of a Word", titleAr: "السُّكُونُ فِي آخِرِ الكَلِمَةِ", content: "When you stop (waqf) on a word, the final letter is read with Sukoon even if it is written with a harakah. This is why stopping changes the sound of the last letter.", example: "نَعْبُدُ → نَعْبُدْ when pausing", exampleAr: "نَعْبُدْ", audioKey: "lesson-5/waqf-sukoon" },
  ],
  practiceWords: [
    { arabic: "قُلْ", transliteration: "qul", translation: "say", audioKey: "lesson-5/qul", tajweedNotes: "Qalqalah on the final ل? No — ل is not a Qalqalah letter, read it crisply" },
    { arabic: "الْحَمْدُ", transliteration: "alhamdu", translation: "praise", audioKey: "lesson-5/alhamdu", tajweedNotes: "Two sukoons: ل and م" },
    { arabic: "يَجْعَلُ", transliteration: "yaj'alu", translation: "he makes", audioKey: "lesson-5/yajalu", tajweedNotes: "Qalqalah on ج" },
    { arabic: "أَقْرَبُ", transliteration: "aqrabu", translation: "nearer", audioKey: "lesson-5/aqrabu", tajweedNotes: "Qalqalah on ق" },
    { arabic: "مَرْيَمَ", transliteration: "maryama", translation: "Maryam", audioKey: "lesson-5/maryam", tajweedNotes: "Sukoon on ر — no rolling" },
    { arabic: "أَنْعَمْتَ", transliteration: "an'amta", translation: "You bestowed", audioKey: "lesson-5/anamta" },
    { arabic: "اقْرَأْ", transliteration: "iqra'", translation: "read", audioKey: "lesson-5/iqra", tajweedNotes: "Qalqalah on ق, hamzah with sukoon at the end" },
    { arabic: "أَحَدْ", transliteration: "ahad", translation: "One (when stopping)", audioKey: "lesson-5/ahad", tajweedNotes: "Final sukoon when pausing" },
    { arabic: "الصَّمَدْ", transliteration: "as-samad", translation: "the Eternal", audioKey: "lesson-5/samad" },
  ],
  exercises: [
    { id: "l5-e1", type: "multiple-choice", question: "What does Sukoon indicate?", questionAr: "ماذا يُشير إليه السكون؟", options: [{ id: "a", text: "Long vowel", isCorrect: false }, { id: "b", text: "No vowel", isCorrect: true }, { id: "c", text: "Double letter", isCorrect: false }, { id: "d", text: "Nasal sound", isCorrect: false }], points: 10 },
    { id: "l5-e2", type: "multiple-choice", question: "Which set contains the Qalqalah letters?", questionAr: "أي مجموعة تحتوي على حروف القلقلة؟", options: [{ id: "a", text: "ق ط ب ج د", isCorrect: true }, { id: "b", text: "ا و ي", isCorrect: false }, { id: "c", text: "ص ض ط ظ", isCorrect: false }, { id: "d", text: "ي ن م و", isCorrect: false }], points: 10, hint: "Remember the phrase قُطْبُ جَدٍّ" },
    { id: "l5-e3", type: "multiple-choice", question: "In 'أَقْرَبُ', which letter carries Sukoon?", questionAr: "في 'أقرب'، أي حرف يحمل السكون؟", options: [{ id: "a", text: "أ", isCorrect: false }, { id: "b", text: "ق", isCorrect: true }, { id: "c", text: "ر", isCorrect: false }, { id: "d", text: "ب", isCorrect: false }], points: 10 },
    { id: "l5-e4", type: "recite", question: "Recite 'الْحَمْدُ' with both sukoons clearly", questionAr: "اقرأ 'الحمد' بإظهار السكونين", points: 15 },
    { id: "l5-e5", type: "multiple-choice", question: "Which letter has Qalqalah?", questionAr: "أي حرف من حروف القلقلة؟", options: [{ id: "a", text: "س", isCorrect: false }, { id: "b", text: "ط", isCorrect: true }, { id: "c", text: "ن", isCorrect: false }, { id: "d", text: "ف", isCorrect: false }], hint: "Remember قُطْبُ جَدٍّ.", points: 10 },
    { id: "l5-e6", type: "recite", question: "Recite أَقْرَبُ with a light bounce on ق", questionAr: "اقرأ 'أقرب' بقلقلة خفيفة على القاف", points: 15 },
  ],
};

// ============================================================
// LESSON 6: Joining Letters
// ============================================================
const lesson6: NooraniLesson = {
  id: 6,
  title: "Joining Letters",
  titleAr: "تَعَلُّقُ الحُرُوفِ",
  description: "Learn how Arabic letters connect in 4 positional forms.",
  cdTrack: "Track 06",
  estimatedMinutes: 15,
  prerequisites: [1, 2],
  theory: [
    { id: "l6-t1", title: "4 Positional Forms", titleAr: "أَشْكَالُ الحُرُوفِ الأَرْبَعَةُ", content: "Arabic letters have 4 forms: Isolated, Initial, Medial, and Final. The skeleton of the letter stays the same — only the connectors change.", example: "ب = بـ / ـبـ / ـب", exampleAr: "ب = بـ / ـبـ / ـب", audioKey: "lesson-6/forms" },
    { id: "l6-t2", title: "Non-connecting Letters", titleAr: "الحُرُوفُ غَيْرُ المُتَصِّلَةِ", content: "Six Arabic letters do not connect to the letter that follows them: ا د ذ ر ز و. They still connect to the letter before them.", example: "دَارٌ = daarun", exampleAr: "دَارٌ", audioKey: "lesson-6/non-connecting" },
    { id: "l6-t3", title: "Letters That Change Shape Most", titleAr: "الحُرُوفُ الأَكْثَرُ تَغَيُّرًا", content: "Letters such as ه، ك، م، ي change noticeably between positions. Recognise the dots and the base shape rather than the whole outline.", example: "هـ / ـهـ / ـه / ه", exampleAr: "هـ ـهـ ـه ه", audioKey: "lesson-6/changing-shapes" },
    { id: "l6-t4", title: "Reading Without Guessing", titleAr: "القِرَاءَةُ بِلَا تَخْمِينٍ", content: "Read letter by letter from right to left, sounding each letter with its harakah before joining them. Speed comes after accuracy.", example: "مَـ + كْـ + تَـ + بٌ = مَكْتَبٌ", exampleAr: "مَكْتَبٌ", audioKey: "lesson-6/no-guessing" },
    { id: "l6-t5", title: "Taa Marbutah", titleAr: "التَّاءُ المَرْبُوطَةُ", content: "The round Taa (ة) is read as a Taa when you continue, and as a Haa when you stop on it.", example: "رَحْمَةٌ → رَحْمَهْ when stopping", exampleAr: "رَحْمَةٌ", audioKey: "lesson-6/taa-marbutah" },
  ],
  practiceWords: [
    { arabic: "مَكْتَبٌ", transliteration: "maktabun", translation: "desk", audioKey: "lesson-6/maktab" },
    { arabic: "دَارٌ", transliteration: "daarun", translation: "house", audioKey: "lesson-6/daar", tajweedNotes: "د does not connect forward" },
    { arabic: "بَابٌ", transliteration: "baabun", translation: "door", audioKey: "lesson-6/baab" },
    { arabic: "رَزَقَ", transliteration: "razaqa", translation: "he provided", audioKey: "lesson-6/razaqa", tajweedNotes: "ر and ز both break the join" },
    { arabic: "وَرَدَ", transliteration: "warada", translation: "it came", audioKey: "lesson-6/warada", tajweedNotes: "Three non-connecting letters in a row" },
    { arabic: "يَذْهَبُ", transliteration: "yadhhabu", translation: "he goes", audioKey: "lesson-6/yadhhabu" },
    { arabic: "مَكْتَبٌ", transliteration: "maktabun", translation: "desk, office", audioKey: "lesson-6/maktab" },
    { arabic: "دَارٌ", transliteration: "daarun", translation: "house", audioKey: "lesson-6/daar", tajweedNotes: "د does not connect forward" },
    { arabic: "زَوْجٌ", transliteration: "zawjun", translation: "spouse", audioKey: "lesson-6/zawj", tajweedNotes: "ز does not connect forward" },
    { arabic: "مَدِينَةٌ", transliteration: "madeenatun", translation: "city", audioKey: "lesson-6/madeena", tajweedNotes: "Taa Marbutah at the end" },
    { arabic: "رَسُولٌ", transliteration: "rasoolun", translation: "messenger", audioKey: "lesson-6/rasool" },
  ],
  exercises: [
    { id: "l6-e1", type: "multiple-choice", question: "Which of these is a non-connecting letter?", questionAr: "أي من هذه حرف غير متصل؟", options: [{ id: "a", text: "ب", isCorrect: false }, { id: "b", text: "د", isCorrect: true }, { id: "c", text: "ك", isCorrect: false }, { id: "d", text: "س", isCorrect: false }], points: 10 },
    { id: "l6-e2", type: "multiple-choice", question: "How many positional forms does a connecting letter have?", questionAr: "كم شكلاً للحرف المتصل؟", options: [{ id: "a", text: "2", isCorrect: false }, { id: "b", text: "3", isCorrect: false }, { id: "c", text: "4", isCorrect: true }, { id: "d", text: "5", isCorrect: false }], points: 10 },
    { id: "l6-e3", type: "multiple-choice", question: "In 'وَرَدَ', how many letters refuse to join the next letter?", questionAr: "في 'ورد'، كم حرفاً لا يتصل بما بعده؟", options: [{ id: "a", text: "1", isCorrect: false }, { id: "b", text: "2", isCorrect: false }, { id: "c", text: "3", isCorrect: true }, { id: "d", text: "0", isCorrect: false }], points: 10, hint: "و، ر، and د are all in the group ا د ذ ر ز و" },
    { id: "l6-e4", type: "recite", question: "Read 'يَذْهَبُ' letter by letter, then joined", questionAr: "اقرأ 'يذهب' حرفاً حرفاً ثم موصولة", points: 15 },
    { id: "l6-e3", type: "multiple-choice", question: "How many letters never connect to the following letter?", questionAr: "كم عدد الحروف التي لا تتصل بما بعدها؟", options: [{ id: "a", text: "Four", isCorrect: false }, { id: "b", text: "Five", isCorrect: false }, { id: "c", text: "Six", isCorrect: true }, { id: "d", text: "Eight", isCorrect: false }], hint: "ا د ذ ر ز و", points: 10 },
    { id: "l6-e4", type: "multiple-choice", question: "How is ة read when you stop on it?", questionAr: "كيف تُقرأ التاء المربوطة عند الوقف؟", options: [{ id: "a", text: "As Taa", isCorrect: false }, { id: "b", text: "As Haa", isCorrect: true }, { id: "c", text: "As Alif", isCorrect: false }, { id: "d", text: "It is silent entirely", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 7: Tashdeed — Doubling (Shaddah)
// ============================================================
const lesson7: NooraniLesson = {
  id: 7,
  title: "Tashdeed — Doubling",
  titleAr: "التَّشْدِيدُ",
  description: "Master Shaddah (ـّ) — doubling a letter by pronouncing it twice.",
  cdTrack: "Track 07",
  estimatedMinutes: 20,
  prerequisites: [2, 5],
  theory: [
    { id: "l7-t1", title: "What is Shaddah?", titleAr: "مَا هُوَ التَّشْدِيدُ؟", content: "Shaddah (ـّ) means the letter is pronounced twice: first with Sukoon, then with the vowel. It is one letter written once but read as two.", example: "بَّ = b + ba", exampleAr: "بَّ", audioKey: "lesson-7/shaddah-intro" },
    { id: "l7-t2", title: "How to Read a Shaddah", titleAr: "كَيْفَ نَقْرَأُ الشَّدَّةَ؟", content: "Press on the letter and hold it for a moment before releasing it with its harakah. Never separate the two halves with a pause.", example: "رَبَّنَا = rab-banaa", exampleAr: "رَبَّنَا", audioKey: "lesson-7/how-to-read" },
    { id: "l7-t3", title: "Ghunnah on Noon and Meem", titleAr: "الغُنَّةُ فِي النُّونِ وَالمِيمِ", content: "When Noon or Meem carries Shaddah, hold a nasal sound (ghunnah) for about two counts through the nose.", example: "إِنَّ = inna (2-count ghunnah)", exampleAr: "إِنَّ", audioKey: "lesson-7/ghunnah" },
    { id: "l7-t4", title: "Shaddah with Tanween", titleAr: "الشَّدَّةُ مَعَ التَّنْوِينِ", content: "A letter can carry Shaddah and Tanween together. Read the doubled letter, then the nunation sound.", example: "حَقٌّ = haqqun", exampleAr: "حَقٌّ", audioKey: "lesson-7/shaddah-tanween" },
  ],
  practiceWords: [
    { arabic: "بَرَّ", transliteration: "barra", translation: "righteous", audioKey: "lesson-7/barra" },
    { arabic: "صَدَّقَ", transliteration: "saddaqa", translation: "believed", audioKey: "lesson-7/saddaqa" },
    { arabic: "عَلَّمَ", transliteration: "allama", translation: "taught", audioKey: "lesson-7/allama" },
    { arabic: "إِنَّ", transliteration: "inna", translation: "indeed", audioKey: "lesson-7/inna", tajweedNotes: "Ghunnah — 2 counts through the nose" },
    { arabic: "ثُمَّ", transliteration: "thumma", translation: "then", audioKey: "lesson-7/thumma", tajweedNotes: "Ghunnah on doubled Meem" },
    { arabic: "حَقٌّ", transliteration: "haqqun", translation: "truth", audioKey: "lesson-7/haqq", tajweedNotes: "Shaddah + Dammatayn" },
    { arabic: "النَّاسِ", transliteration: "an-naas", translation: "mankind", audioKey: "lesson-7/annaas", tajweedNotes: "Doubled Noon — 2-count ghunnah" },
    { arabic: "أُمَّةٌ", transliteration: "ummatun", translation: "nation", audioKey: "lesson-7/umma", tajweedNotes: "Doubled Meem — ghunnah" },
    { arabic: "الجَنَّةُ", transliteration: "al-jannatu", translation: "the Garden", audioKey: "lesson-7/janna" },
  ],
  exercises: [
    { id: "l7-e1", type: "multiple-choice", question: "What does Shaddah mean?", questionAr: "ماذا يعني التشديد؟", options: [{ id: "a", text: "Lengthen the vowel", isCorrect: false }, { id: "b", text: "Double the letter", isCorrect: true }, { id: "c", text: "Add a nasal sound", isCorrect: false }, { id: "d", text: "Skip the letter", isCorrect: false }], points: 10 },
    { id: "l7-e2", type: "multiple-choice", question: "Which letters require a 2-count ghunnah when doubled?", questionAr: "أي حرفين يجب فيهما الغنة عند التشديد؟", options: [{ id: "a", text: "ب and ت", isCorrect: false }, { id: "b", text: "ن and م", isCorrect: true }, { id: "c", text: "ل and ر", isCorrect: false }, { id: "d", text: "س and ش", isCorrect: false }], points: 10 },
    { id: "l7-e3", type: "multiple-choice", question: "How is 'رَبَّنَا' read correctly?", questionAr: "كيف تقرأ 'ربنا' بشكل صحيح؟", options: [{ id: "a", text: "ra-ba-naa", isCorrect: false }, { id: "b", text: "rab-banaa", isCorrect: true }, { id: "c", text: "raa-banaa", isCorrect: false }, { id: "d", text: "rab-naa", isCorrect: false }], points: 10 },
    { id: "l7-e4", type: "recite", question: "Recite 'إِنَّ' holding the ghunnah for two counts", questionAr: "اقرأ 'إنّ' بغنة مقدار حركتين", points: 15 },
    { id: "l7-e3", type: "multiple-choice", question: "A Shaddah means the letter is read:", questionAr: "الشدة تعني أن الحرف يُقرأ:", options: [{ id: "a", text: "Once, quickly", isCorrect: false }, { id: "b", text: "Twice: sukoon then vowel", isCorrect: true }, { id: "c", text: "With a madd", isCorrect: false }, { id: "d", text: "Silently", isCorrect: false }], points: 10 },
    { id: "l7-e4", type: "recite", question: "Recite إِنَّ with a full two-count ghunnah", questionAr: "اقرأ 'إنّ' بغنة كاملة", points: 15 },
  ],
};

// ============================================================
// LESSON 8: Shaddah Exercise
// ============================================================
const lesson8: NooraniLesson = {
  id: 8,
  title: "Shaddah Exercise",
  titleAr: "تَدْرِيبَاتُ الشَّدَّةِ",
  description: "Practice words with Shaddah to build fluency.",
  cdTrack: "Track 08",
  estimatedMinutes: 15,
  prerequisites: [7],
  theory: [
    { id: "l8-t1", title: "Practice Makes Perfect", titleAr: "التَّدْرِيبُ", content: "Read each word carefully, pronouncing the doubled letter clearly without rushing.", example: "يُصَلُّونَ = yusalloona", exampleAr: "يُصَلُّونَ", audioKey: "lesson-8/practice-intro" },
    { id: "l8-t2", title: "Shaddah in the Middle vs End", titleAr: "الشَّدَّةُ فِي الوَسَطِ وَالآخِرِ", content: "A Shaddah in the middle of a word is always released with a harakah. A Shaddah at the end of a word is read fully when you continue, but held firmly when you stop.", example: "الحَقّ → al-haqq (when pausing)", exampleAr: "الحَقّ", audioKey: "lesson-8/middle-end" },
    { id: "l8-t3", title: "Common Mistakes", titleAr: "أَخْطَاءٌ شَائِعَةٌ", content: "Two frequent errors: (1) reading the doubled letter only once, and (2) inserting a vowel between the two halves. Both change the meaning of the word.", example: "كَتَبَ (he wrote) vs كَتَّبَ (he made write)", exampleAr: "كَتَبَ / كَتَّبَ", audioKey: "lesson-8/mistakes" },
  ],
  practiceWords: [
    { arabic: "يُصَلُّونَ", transliteration: "yusalloona", translation: "they pray", audioKey: "lesson-8/yusalloona" },
    { arabic: "كَبَّرَ", transliteration: "kabbara", translation: "magnified", audioKey: "lesson-8/kabbara" },
    { arabic: "قَرَّبَ", transliteration: "qarraba", translation: "brought near", audioKey: "lesson-8/qarraba" },
    { arabic: "الحَقُّ", transliteration: "al-haqqu", translation: "the truth", audioKey: "lesson-8/alhaqq" },
    { arabic: "يُسَبِّحُ", transliteration: "yusabbihu", translation: "he glorifies", audioKey: "lesson-8/yusabbihu" },
    { arabic: "طَيِّبٌ", transliteration: "tayyibun", translation: "good, pure", audioKey: "lesson-8/tayyib", tajweedNotes: "Doubled Yaa" },
  ],
  exercises: [
    { id: "l8-e1", type: "multiple-choice", question: "Identify the word with Shaddah", questionAr: "حدد الكلمة التي تحتوي على تشديد", options: [{ id: "a", text: "كَتَبَ", isCorrect: false }, { id: "b", text: "كَتَّبَ", isCorrect: true }, { id: "c", text: "كُتِبَ", isCorrect: false }, { id: "d", text: "يَكْتُبُ", isCorrect: false }], points: 10 },
    { id: "l8-e2", type: "multiple-choice", question: "Which reading of 'قَرَّبَ' is correct?", questionAr: "أي قراءة لـ 'قرّب' صحيحة؟", options: [{ id: "a", text: "qa-ra-ba", isCorrect: false }, { id: "b", text: "qar-raba", isCorrect: true }, { id: "c", text: "qaa-raba", isCorrect: false }, { id: "d", text: "qar-ba", isCorrect: false }], points: 10 },
    { id: "l8-e3", type: "recite", question: "Recite 'يُسَبِّحُ' with a clear doubled Baa", questionAr: "اقرأ 'يسبّح' بإظهار الباء المشددة", points: 15 },
  ],
};

// ============================================================
// LESSON 9: Laam Shamsiyyah & Qamariyyah
// ============================================================
const lesson9: NooraniLesson = {
  id: 9,
  title: "Laam Shamsiyyah & Qamariyyah",
  titleAr: "اللَّامُ الشَّمْسِيَّةُ وَالقَمَرِيَّةُ",
  description: "Learn the two types of Laam in 'Al-' (the): Qamariyyah (moon letters — pronounced) and Shamsiyyah (sun letters — silent/merged).",
  cdTrack: "Track 09",
  estimatedMinutes: 15,
  prerequisites: [7],
  theory: [
    { id: "l9-t1", title: "Laam Qamariyyah — The Moon Letters", titleAr: "اللَّامُ القَمَرِيَّةُ", content: "When 'Al-' (the) comes before one of the 14 Moon Letters, the Laam is pronounced clearly. The Moon Letters are: ا ب ج ح خ ع غ ف ق ك م هـ و ي.", example: "القمر = al-qamar (the moon)", exampleAr: "القمر", audioKey: "lesson-9/qamariyyah" },
    { id: "l9-t2", title: "Laam Shamsiyyah — The Sun Letters", titleAr: "اللَّامُ الشَّمْسِيَّةُ", content: "When 'Al-' comes before one of the 14 Sun Letters, the Laam is silent and merges into the following letter (Idgham). The Sun Letters are: ت ث د ذ ر ز س ش ص ض ط ظ ل ن.", example: "الشمس = ash-shams (the sun)", exampleAr: "الشمس", audioKey: "lesson-9/shamsiyyah" },
    { id: "l9-t3", title: "How to remember", titleAr: "كَيْفَ نَتَذَكَّرُ؟", content: "A simple mnemonic: 'Sun letters' are pronounced with the tip of the tongue (t, d, r, z, s, sh, etc.), while 'Moon letters' use other parts of the mouth.", example: "الرحمن = ar-rahman (Shamsiyyah)", exampleAr: "الرحمن", audioKey: "lesson-9/mnemonic" },
    { id: "l9-t4", title: "Sukoon on the Laam", titleAr: "السُّكُونُ عَلَى اللَّامِ", content: "In Laam Qamariyyah the Laam carries a Sukoon (الْ). In Laam Shamsiyyah the Laam has no Sukoon and the next letter carries a Shaddah.", example: "الْقَمَرُ vs الشَّمْسُ", exampleAr: "الْقَمَرُ / الشَّمْسُ", audioKey: "lesson-9/laam-marks" },
    { id: "l9-t5", title: "Spotting It Instantly", titleAr: "التَّمْيِيزُ السَّرِيعُ", content: "You never need to memorise the lists: if the letter after Laam has a Shaddah, it is Shamsiyyah. If the Laam has a Sukoon, it is Qamariyyah.", example: "الرَّحِيمُ (Shaddah → Shamsiyyah)", exampleAr: "الرَّحِيمُ", audioKey: "lesson-9/spotting" },
  ],
  practiceWords: [
    { arabic: "القُرْآنُ", transliteration: "al-qur'aan", translation: "the Quran", audioKey: "lesson-9/quran", tajweedNotes: "Qamariyyah — Laam is pronounced" },
    { arabic: "الشَّمْسُ", transliteration: "ash-shams", translation: "the sun", audioKey: "lesson-9/shams", tajweedNotes: "Shamsiyyah — Laam is silent, merged into sh" },
    { arabic: "الرَّحْمَنُ", transliteration: "ar-rahman", translation: "the Merciful", audioKey: "lesson-9/rahman", tajweedNotes: "Shamsiyyah — Laam is silent, merged into r" },
    { arabic: "الْمَلَكُ", transliteration: "al-malak", translation: "the angel", audioKey: "lesson-9/malak", tajweedNotes: "Qamariyyah — Laam is pronounced" },
    { arabic: "الْكِتَابُ", transliteration: "al-kitaab", translation: "the book", audioKey: "lesson-9/kitaab", tajweedNotes: "Qamariyyah" },
    { arabic: "النَّاسُ", transliteration: "an-naas", translation: "the people", audioKey: "lesson-9/naas", tajweedNotes: "Shamsiyyah — merged into ن" },
    { arabic: "الدِّينُ", transliteration: "ad-deen", translation: "the religion", audioKey: "lesson-9/deen", tajweedNotes: "Shamsiyyah — merged into د" },
    { arabic: "الْعَالَمِينَ", transliteration: "al-'aalameen", translation: "the worlds", audioKey: "lesson-9/aalameen", tajweedNotes: "Qamariyyah" },
    { arabic: "الصَّلَاةُ", transliteration: "as-salaah", translation: "the prayer", audioKey: "lesson-9/salaah", tajweedNotes: "Shamsiyyah — merged into ص" },
    { arabic: "الْيَوْمُ", transliteration: "al-yawm", translation: "the day", audioKey: "lesson-9/yawm", tajweedNotes: "Qamariyyah" },
  ],
  exercises: [
    { id: "l9-e1", type: "multiple-choice", question: "Which type is 'الشمس' (ash-shams)?", questionAr: "ما نوع اللام في 'الشمس'؟", options: [{ id: "a", text: "Qamariyyah (pronounced)", isCorrect: false }, { id: "b", text: "Shamsiyyah (silent/merged)", isCorrect: true }, { id: "c", text: "Both", isCorrect: false }, { id: "d", text: "Neither", isCorrect: false }], points: 10 },
    { id: "l9-e2", type: "multiple-choice", question: "Which type is 'القمر' (al-qamar)?", questionAr: "ما نوع اللام في 'القمر'؟", options: [{ id: "a", text: "Qamariyyah (pronounced)", isCorrect: true }, { id: "b", text: "Shamsiyyah (silent/merged)", isCorrect: false }, { id: "c", text: "Both", isCorrect: false }, { id: "d", text: "Neither", isCorrect: false }], points: 10 },
    { id: "l9-e3", type: "multiple-choice", question: "If the letter after Laam carries a Shaddah, the Laam is:", questionAr: "إذا كان الحرف بعد اللام مشدداً فاللام:", options: [{ id: "a", text: "Qamariyyah", isCorrect: false }, { id: "b", text: "Shamsiyyah", isCorrect: true }, { id: "c", text: "Always silent", isCorrect: false }, { id: "d", text: "Doubled", isCorrect: false }], points: 10 },
    { id: "l9-e4", type: "multiple-choice", question: "Which word has Laam Qamariyyah?", questionAr: "أي كلمة فيها لام قمرية؟", options: [{ id: "a", text: "الرَّحْمَنُ", isCorrect: false }, { id: "b", text: "الشَّمْسُ", isCorrect: false }, { id: "c", text: "الْقَمَرُ", isCorrect: true }, { id: "d", text: "الدِّينُ", isCorrect: false }], points: 10 },
    { id: "l9-e5", type: "recite", question: "Recite الْقَمَرُ and الشَّمْسُ back to back", questionAr: "اقرأ 'القمر' و'الشمس' متتاليتين", points: 15 },
  ],
};

// ============================================================
// LESSON 10: Noon Sakinah & Tanween Rules
// ============================================================
const lesson10: NooraniLesson = {
  id: 10,
  title: "Noon Sakinah & Tanween Rules",
  titleAr: "أَحْكَامُ النُّونِ السَّاكِنَةِ",
  description: "Master the 4 rules of Noon Sakinah (نْ) and Tanween: Izhar, Idgham, Iqlab, and Ikhfa.",
  cdTrack: "Track 10",
  estimatedMinutes: 20,
  prerequisites: [3, 5, 7],
  theory: [
    { id: "l10-t1", title: "Izhar — Clear Pronunciation", titleAr: "الإِظْهَارُ", content: "When Noon Sakinah or Tanween is followed by one of the throat letters (ء هـ ع ح غ خ), it is pronounced clearly without merging. Letters: ا ح خ ع غ هـ.", example: "مِنْ أَمْرٍ = min amrin", exampleAr: "مِنْ أَمْرٍ", audioKey: "lesson-10/izhar" },
    { id: "l10-t2", title: "Idgham — Merging", titleAr: "الإِدْغَامُ", content: "When Noon Sakinah or Tanween is followed by one of these 6 letters (ي ن م و ل ر), it merges into the following letter. The Noon sound disappears and the next letter is pronounced with a nasal sound (ghunnah) for some letters.", example: "مِنْ رَبِّهِمْ = mir rabbihim", exampleAr: "مِنْ رَبِّهِمْ", audioKey: "lesson-10/idgham" },
    { id: "l10-t3", title: "Iqlab — Changing to Meem", titleAr: "الإِقْلَابُ", content: "When Noon Sakinah or Tanween is followed by ب, the Noon changes to a Meem sound (م). This is called Iqlab.", example: "مِنْ بَعْدِ = mim ba'di", exampleAr: "مِنْ بَعْدِ", audioKey: "lesson-10/iqlab" },
    { id: "l10-t4", title: "Ikhfa — Hiding", titleAr: "الإِخْفَاءُ", content: "When Noon Sakinah or Tanween is followed by any of the remaining 15 letters, the Noon is pronounced with a hidden, nasal sound (ghunnah).", example: "مِنْ قَبْلُ = min qabl (with nasal sound)", exampleAr: "مِنْ قَبْلُ", audioKey: "lesson-10/ikhfa" },
    { id: "l10-t5", title: "Idgham With and Without Ghunnah", titleAr: "الإِدْغَامُ بِغُنَّةٍ وَبِغَيْرِ غُنَّةٍ", content: "The six Idgham letters split in two: ي ن م و merge with a nasal ghunnah, while ل ر merge with no ghunnah at all.", example: "مَنْ يَعْمَلْ (ghunnah) vs مِنْ لَدُنْهُ (no ghunnah)", exampleAr: "مَنْ يَعْمَلْ / مِنْ لَدُنْهُ", audioKey: "lesson-10/idgham-types" },
    { id: "l10-t6", title: "How Ikhfa Feels", titleAr: "كَيْفَ نُؤَدِّي الإِخْفَاءَ", content: "In Ikhfa the tongue does not touch the roof of the mouth for the Noon. You hum for two counts while your mouth is already shaping the next letter.", example: "أَنْتُمْ = antum (hidden noon)", exampleAr: "أَنْتُمْ", audioKey: "lesson-10/ikhfa-feel" },
  ],
  practiceWords: [
    { arabic: "مِنْ أَمْرٍ", transliteration: "min amrin", translation: "from a command", audioKey: "lesson-10/min-amr", tajweedNotes: "Izhar — clear pronunciation" },
    { arabic: "مِنْ رَبِّهِمْ", transliteration: "mir rabbihim", translation: "from their Lord", audioKey: "lesson-10/min-rabb", tajweedNotes: "Idgham — merged into raa" },
    { arabic: "مِنْ بَعْدِ", transliteration: "mim ba'di", translation: "from after", audioKey: "lesson-10/min-baad", tajweedNotes: "Iqlab — noon changes to meem" },
    { arabic: "مِنْ قَبْلُ", transliteration: "min qabl", translation: "from before", audioKey: "lesson-10/min-qabl", tajweedNotes: "Ikhfa — hidden nasal sound" },
    { arabic: "مَنْ يَعْمَلْ", transliteration: "man ya'mal", translation: "whoever does", audioKey: "lesson-10/man-yamal", tajweedNotes: "Idgham with ghunnah" },
    { arabic: "مِنْ لَدُنْهُ", transliteration: "min ladunhu", translation: "from Him", audioKey: "lesson-10/min-ladun", tajweedNotes: "Idgham without ghunnah" },
    { arabic: "أَنْتُمْ", transliteration: "antum", translation: "you (plural)", audioKey: "lesson-10/antum", tajweedNotes: "Ikhfa before ت" },
    { arabic: "سَمِيعٌ بَصِيرٌ", transliteration: "samee'um baseer", translation: "All-Hearing, All-Seeing", audioKey: "lesson-10/samee-baseer", tajweedNotes: "Iqlab — tanween before ب" },
    { arabic: "كُفُوًا أَحَدٌ", transliteration: "kufuwan ahad", translation: "any equivalent", audioKey: "lesson-10/kufuwan-ahad", tajweedNotes: "Izhar — tanween before أ" },
    { arabic: "عَنْ صَلَاتِهِمْ", transliteration: "'an salaatihim", translation: "about their prayer", audioKey: "lesson-10/an-salaatihim", tajweedNotes: "Ikhfa before ص" },
  ],
  exercises: [
    { id: "l10-e1", type: "multiple-choice", question: "What happens when Noon Sakinah is followed by ب?", questionAr: "ماذا يحدث عندما تكون النون الساكنة متبوعة بـ ب؟", options: [{ id: "a", text: "Izhar (clear)", isCorrect: false }, { id: "b", text: "Idgham (merge)", isCorrect: false }, { id: "c", text: "Iqlab (change to meem)", isCorrect: true }, { id: "d", text: "Ikhfa (hide)", isCorrect: false }], points: 10 },
    { id: "l10-e2", type: "multiple-choice", question: "Which rule applies to 'مِنْ رَبِّهِمْ'?", questionAr: "أي حكم ينطبق على 'من ربهم'؟", options: [{ id: "a", text: "Izhar", isCorrect: false }, { id: "b", text: "Idgham", isCorrect: true }, { id: "c", text: "Iqlab", isCorrect: false }, { id: "d", text: "Ikhfa", isCorrect: false }], points: 10 },
    { id: "l10-e3", type: "multiple-choice", question: "Which two letters give Idgham without ghunnah?", questionAr: "أي حرفين يُدغمان بغير غنة؟", options: [{ id: "a", text: "ي and ن", isCorrect: false }, { id: "b", text: "ل and ر", isCorrect: true }, { id: "c", text: "م and و", isCorrect: false }, { id: "d", text: "ب and م", isCorrect: false }], points: 10 },
    { id: "l10-e4", type: "multiple-choice", question: "How many letters cause Ikhfa?", questionAr: "كم عدد حروف الإخفاء؟", options: [{ id: "a", text: "6", isCorrect: false }, { id: "b", text: "10", isCorrect: false }, { id: "c", text: "15", isCorrect: true }, { id: "d", text: "4", isCorrect: false }], points: 10 },
    { id: "l10-e5", type: "multiple-choice", question: "Which rule applies in 'سَمِيعٌ بَصِيرٌ'?", questionAr: "أي حكم في 'سميع بصير'؟", options: [{ id: "a", text: "Izhar", isCorrect: false }, { id: "b", text: "Idgham", isCorrect: false }, { id: "c", text: "Iqlab", isCorrect: true }, { id: "d", text: "Ikhfa", isCorrect: false }], hint: "A Tanween followed by ب.", points: 10 },
    { id: "l10-e6", type: "recite", question: "Recite أَنْتُمْ with a hidden nasal Noon", questionAr: "اقرأ 'أنتم' بإخفاء النون", points: 15 },
  ],
};

// ============================================================
// LESSON 11: Meem Sakinah Rules
// ============================================================
const lesson11: NooraniLesson = {
  id: 11,
  title: "Meem Sakinah Rules",
  titleAr: "أَحْكَامُ المِيمِ السَّاكِنَةِ",
  description: "Learn the 3 rules of Meem Sakinah (مْ): Izhar Shafawi, Idgham Shafawi, and Ikhfa Shafawi.",
  cdTrack: "Track 11",
  estimatedMinutes: 15,
  prerequisites: [10],
  theory: [
    { id: "l11-t1", title: "Izhar Shafawi — Clear Pronunciation", titleAr: "الإِظْهَارُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by any letter except Meem or Baa, it is pronounced clearly.", example: "أَمْثَالُهُمْ = amthaaluhum", exampleAr: "أَمْثَالُهُمْ", audioKey: "lesson-11/izhar-shafawi" },
    { id: "l11-t2", title: "Idgham Shafawi — Merging with Meem", titleAr: "الإِدْغَامُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by another Meem, they merge into one prolonged Meem with ghunnah (nasal sound).", example: "لَكُمْ مَا = lakum maa (merged)", exampleAr: "لَكُمْ مَا", audioKey: "lesson-11/idgham-shafawi" },
    { id: "l11-t3", title: "Ikhfa Shafawi — Hiding before Baa", titleAr: "الإِخْفَاءُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by Baa, the Meem is pronounced with a hidden, nasal sound (ghunnah) and the lips close slightly.", example: "تَرْمِيهِمْ بِ = tarmeehim bi", exampleAr: "تَرْمِيهِمْ بِ", audioKey: "lesson-11/ikhfa-shafawi" },
    { id: "l11-t4", title: "Ikhfa Shafawi — Hiding at the Lips", titleAr: "الإِخْفَاءُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by ب, hide the Meem with a light ghunnah while keeping the lips gently together — do not press them shut.", example: "تَرْمِيهِمْ بِحِجَارَةٍ = tarmeehim bihijaarah", exampleAr: "تَرْمِيهِمْ بِحِجَارَةٍ", audioKey: "lesson-11/ikhfa-shafawi" },
    { id: "l11-t5", title: "Watch the Waaw and Faa", titleAr: "الحَذَرُ مَعَ الوَاوِ وَالفَاءِ", content: "Meem Sakinah before و or ف must be pronounced clearly (Izhar). Beginners often hide it because these letters are also made near the lips.", example: "عَلَيْهِمْ وَلَا = 'alayhim walaa", exampleAr: "عَلَيْهِمْ وَلَا", audioKey: "lesson-11/meem-waaw-faa" },
  ],
  practiceWords: [
    { arabic: "أَمْثَالُهُمْ", transliteration: "amthaaluhum", translation: "their examples", audioKey: "lesson-11/amthaaluhum", tajweedNotes: "Izhar Shafawi — clear meem" },
    { arabic: "لَكُمْ مَا", transliteration: "lakum maa", translation: "for you is what", audioKey: "lesson-11/lakum-maa", tajweedNotes: "Idgham Shafawi — merged meems" },
    { arabic: "تَرْمِيهِمْ بِ", transliteration: "tarmeehim bi", translation: "throw them with", audioKey: "lesson-11/tarmeehim-bi", tajweedNotes: "Ikhfa Shafawi — hidden meem" },
    { arabic: "لَهُمْ فِيهَا", transliteration: "lahum feehaa", translation: "for them therein", audioKey: "lesson-11/lahum-feehaa", tajweedNotes: "Izhar Shafawi before ف" },
    { arabic: "عَلَيْهِمْ وَلَا", transliteration: "'alayhim walaa", translation: "upon them and not", audioKey: "lesson-11/alayhim-walaa", tajweedNotes: "Izhar Shafawi before و" },
    { arabic: "كَمْ مِنْ", transliteration: "kam min", translation: "how many", audioKey: "lesson-11/kam-min", tajweedNotes: "Idgham Shafawi — merged Meem" },
    { arabic: "تَرْمِيهِمْ بِحِجَارَةٍ", transliteration: "tarmeehim bihijaarah", translation: "pelting them with stones", audioKey: "lesson-11/tarmeehim", tajweedNotes: "Ikhfa Shafawi before ب" },
    { arabic: "أَمْ لَمْ", transliteration: "am lam", translation: "or did not", audioKey: "lesson-11/am-lam", tajweedNotes: "Izhar Shafawi before ل" },
  ],
  exercises: [
    { id: "l11-e1", type: "multiple-choice", question: "What happens when Meem Sakinah is followed by another Meem?", questionAr: "ماذا يحدث عندما تكون الميم الساكنة متبوعة بميم أخرى؟", options: [{ id: "a", text: "Izhar (clear)", isCorrect: false }, { id: "b", text: "Idgham (merge with ghunnah)", isCorrect: true }, { id: "c", text: "Ikhfa (hide)", isCorrect: false }, { id: "d", text: "Iqlab (change to noon)", isCorrect: false }], points: 10 },
    { id: "l11-e2", type: "multiple-choice", question: "Which rule applies to Meem Sakinah before ب?", questionAr: "ما الحكم في الميم الساكنة قبل الباء؟", options: [{ id: "a", text: "Izhar Shafawi", isCorrect: false }, { id: "b", text: "Idgham Shafawi", isCorrect: false }, { id: "c", text: "Ikhfa Shafawi", isCorrect: true }, { id: "d", text: "Iqlab", isCorrect: false }], points: 10 },
    { id: "l11-e3", type: "multiple-choice", question: "How many rules does Meem Sakinah have?", questionAr: "كم حكماً للميم الساكنة؟", options: [{ id: "a", text: "2", isCorrect: false }, { id: "b", text: "3", isCorrect: true }, { id: "c", text: "4", isCorrect: false }, { id: "d", text: "5", isCorrect: false }], points: 10 },
    { id: "l11-e3", type: "multiple-choice", question: "Meem Sakinah before ب gives:", questionAr: "الميم الساكنة قبل الباء تعطي:", options: [{ id: "a", text: "Izhar Shafawi", isCorrect: false }, { id: "b", text: "Idgham Shafawi", isCorrect: false }, { id: "c", text: "Ikhfa Shafawi", isCorrect: true }, { id: "d", text: "Iqlab", isCorrect: false }], points: 10 },
    { id: "l11-e4", type: "multiple-choice", question: "How many rules does Meem Sakinah have?", questionAr: "كم حكماً للميم الساكنة؟", options: [{ id: "a", text: "Two", isCorrect: false }, { id: "b", text: "Three", isCorrect: true }, { id: "c", text: "Four", isCorrect: false }, { id: "d", text: "Five", isCorrect: false }], points: 10 },
    { id: "l11-e5", type: "recite", question: "Recite لَهُمْ فِيهَا with a clear Meem", questionAr: "اقرأ 'لهم فيها' بإظهار الميم", points: 15 },
  ],
};

// ============================================================
// LESSON 12: Madd Rules — Extended
// ============================================================
const lesson12: NooraniLesson = {
  id: 12,
  title: "Madd Rules — Extended",
  titleAr: "أَحْكَامُ الْمَدِّ",
  description: "Learn the extended Madd rules: Madd Muttasil, Madd Munfasil, Madd Lazim, and Madd Aarid.",
  cdTrack: "Track 12",
  estimatedMinutes: 18,
  prerequisites: [4, 10],
  theory: [
    { id: "l12-t1", title: "Madd Muttasil — Connected Madd", titleAr: "الْمَدُّ الْمُتَّصِلُ", content: "When a Madd letter (ا و ي) is followed by a Hamzah in the same word, the Madd is lengthened to 4-5 counts.", example: "جَاءَ = jaaa'a (4-5 counts)", exampleAr: "جَاءَ", audioKey: "lesson-12/muttasil" },
    { id: "l12-t2", title: "Madd Munfasil — Disconnected Madd", titleAr: "الْمَدُّ الْمُنْفَصِلُ", content: "When a Madd letter is at the end of a word and the next word starts with Hamzah, the Madd is lengthened to 4-5 counts.", example: "قَالَ أَمْرٌ = qaala amrun (4-5 counts)", exampleAr: "قَالَ أَمْرٌ", audioKey: "lesson-12/munfasil" },
    { id: "l12-t3", title: "Madd Lazim — Necessary Madd", titleAr: "الْمَدُّ اللَّازِمُ", content: "When a Madd letter is followed by a Sukoon letter in a single word, the Madd is lengthened to 6 counts. This is obligatory.", example: "الْحَاقَّةُ = al-haaqqatu (6 counts)", exampleAr: "الْحَاقَّةُ", audioKey: "lesson-12/lazim" },
    { id: "l12-t4", title: "Madd Aarid — Temporary Madd", titleAr: "الْمَدُّ الْعَارِضُ", content: "When a Madd letter is at the end of a word and you pause (waqf) on it, the Madd is lengthened to 2, 4, or 6 counts.", example: "الرَّحْمَٰنِ = ar-rahmaaan (when pausing)", exampleAr: "الرَّحْمَٰنِ", audioKey: "lesson-12/aarid" },
  ],
  practiceWords: [
    { arabic: "جَاءَ", transliteration: "jaaa'a", translation: "he came", audioKey: "lesson-12/jaaa", tajweedNotes: "Madd Muttasil — 4-5 counts" },
    { arabic: "سُؤَالُ", transliteration: "su'aalu", translation: "question", audioKey: "lesson-12/suaal", tajweedNotes: "Madd Muttasil — 4-5 counts" },
    { arabic: "الْحَاقَّةُ", transliteration: "al-haaqqatu", translation: "the inevitable", audioKey: "lesson-12/haaqqa", tajweedNotes: "Madd Lazim — 6 counts" },
    { arabic: "قَالُوا آمَنَّا", transliteration: "qaaloo aamannaa", translation: "they said: we believe", audioKey: "lesson-12/qaaloo-aamanna", tajweedNotes: "Madd Munfasil — 4-5 counts" },
    { arabic: "السَّمَاءِ", transliteration: "as-samaa'", translation: "the sky", audioKey: "lesson-12/samaa", tajweedNotes: "Madd Muttasil — 4-5 counts" },
    { arabic: "الرَّحِيمِ", transliteration: "ar-raheem", translation: "the Merciful", audioKey: "lesson-12/raheem", tajweedNotes: "Madd Aarid when pausing — 2, 4 or 6 counts" },
    { arabic: "الٓمٓ", transliteration: "alif-laam-meem", translation: "Alif Laam Meem", audioKey: "lesson-12/alif-laam-meem", tajweedNotes: "Madd Lazim Harfi — 6 counts" },
    { arabic: "وَلَا الضَّالِّينَ", transliteration: "wa lad-daalleen", translation: "nor of those astray", audioKey: "lesson-12/daalleen", tajweedNotes: "Madd Lazim Kalimi — 6 counts" },
  ],
  exercises: [
    { id: "l12-e1", type: "multiple-choice", question: "How many counts for Madd Muttasil?", questionAr: "كم عدد الحركات للمد المتصل؟", options: [{ id: "a", text: "2 counts", isCorrect: false }, { id: "b", text: "4-5 counts", isCorrect: true }, { id: "c", text: "6 counts", isCorrect: false }, { id: "d", text: "1 count", isCorrect: false }], points: 10 },
    { id: "l12-e2", type: "multiple-choice", question: "Which Madd is obligatory with 6 counts?", questionAr: "أي مد هو واجب بست حركات؟", options: [{ id: "a", text: "Madd Muttasil", isCorrect: false }, { id: "b", text: "Madd Munfasil", isCorrect: false }, { id: "c", text: "Madd Lazim", isCorrect: true }, { id: "d", text: "Madd Aarid", isCorrect: false }], points: 10 },
    { id: "l12-e3", type: "multiple-choice", question: "Madd Munfasil happens when:", questionAr: "المد المنفصل يحدث عندما:", options: [{ id: "a", text: "A madd letter meets a hamzah in the same word", isCorrect: false }, { id: "b", text: "A madd letter ends a word and the next word starts with hamzah", isCorrect: true }, { id: "c", text: "A madd letter meets a shaddah", isCorrect: false }, { id: "d", text: "You stop on a madd letter", isCorrect: false }], points: 10 },
    { id: "l12-e4", type: "multiple-choice", question: "When pausing on الرَّحِيمِ the madd is:", questionAr: "عند الوقف على 'الرحيم' يكون المد:", options: [{ id: "a", text: "Madd Lazim", isCorrect: false }, { id: "b", text: "Madd Muttasil", isCorrect: false }, { id: "c", text: "Madd Aarid lis-Sukoon", isCorrect: true }, { id: "d", text: "No madd", isCorrect: false }], points: 10 },
    { id: "l12-e5", type: "recite", question: "Recite جَاءَ holding the madd for 4 counts", questionAr: "اقرأ 'جاء' بمد أربع حركات", points: 15 },
  ],
};

// ============================================================
// LESSON 13: Shaddah with Sukoon
// ============================================================
const lesson13: NooraniLesson = {
  id: 13,
  title: "Shaddah with Sukoon",
  titleAr: "التَّشْدِيدُ مَعَ السُّكُونِ",
  description: "Practice words where Shaddah is combined with Sukoon on the same or adjacent letters.",
  cdTrack: "Track 13",
  estimatedMinutes: 12,
  prerequisites: [7, 8],
  theory: [
    { id: "l13-t1", title: "Shaddah + Sukoon Combination", titleAr: "التَّشْدِيدُ مَعَ السُّكُونِ", content: "When a letter with Shaddah is followed by a Sukoon letter, pronounce the doubled letter crisply, then move to the next letter without vowel.", example: "قَدَّرَ = qaddara (crisp dd, then r with sukoon)", exampleAr: "قَدَّرَ", audioKey: "lesson-13/shaddah-sukoon" },
    { id: "l13-t2", title: "Sukoon Before Shaddah", titleAr: "السُّكُونُ قَبْلَ الشَّدَّةِ", content: "A Sukoon letter can also come immediately before a doubled letter. Close the first letter fully, then press into the doubled letter without a pause.", example: "يَسْتَّهْزِئُ style: أَمْدَّ", exampleAr: "وَٱلْحَقُّ", audioKey: "lesson-13/sukoon-before" },
    { id: "l13-t3", title: "Keep the Rhythm Even", titleAr: "المُحَافَظَةُ عَلَى الإِيقَاعِ", content: "Do not lengthen a Sukoon letter to \"make room\" for the Shaddah. Each letter keeps its own weight — only the doubled letter is held.", example: "شَكَّرَ, not شَاكَّرَ", exampleAr: "شَكَّرَ", audioKey: "lesson-13/rhythm" },
  ],
  practiceWords: [
    { arabic: "قَدَّرَ", transliteration: "qaddara", translation: "he decreed", audioKey: "lesson-13/qaddara" },
    { arabic: "شَكَّرَ", transliteration: "shakkara", translation: "he thanked", audioKey: "lesson-13/shakkara" },
    { arabic: "عَزَّزَ", transliteration: "azzaza", translation: "he strengthened", audioKey: "lesson-13/azzaza" },
    { arabic: "بَكَّرَ", transliteration: "bakkara", translation: "he came early", audioKey: "lesson-13/bakkara" },
    { arabic: "وَٱلْحَقُّ", transliteration: "wal-haqqu", translation: "and the truth", audioKey: "lesson-13/walhaqq", tajweedNotes: "Sukoon on ل, Shaddah on ق" },
    { arabic: "مُسْتَّقِرٌّ", transliteration: "mustaqirrun", translation: "settled", audioKey: "lesson-13/mustaqirr", tajweedNotes: "Sukoon then Shaddah at the end" },
    { arabic: "وَٱسْتَغْفِرْ", transliteration: "wastaghfir", translation: "and seek forgiveness", audioKey: "lesson-13/wastaghfir", tajweedNotes: "Chain of sukoons" },
    { arabic: "مُطْمَئِنَّةٌ", transliteration: "mutma'innatun", translation: "at peace", audioKey: "lesson-13/mutmainna", tajweedNotes: "Sukoon then doubled Noon" },
  ],
  exercises: [
    { id: "l13-e1", type: "multiple-choice", question: "In 'قَدَّرَ', how is the second letter pronounced?", questionAr: "في 'قدر'، كيف ينطق الحرف الثاني؟", options: [{ id: "a", text: "Once with fatha", isCorrect: false }, { id: "b", text: "Twice: crisp then with fatha", isCorrect: true }, { id: "c", text: "Once with sukoon", isCorrect: false }, { id: "d", text: "Skipped", isCorrect: false }], points: 10 },
    { id: "l13-e2", type: "multiple-choice", question: "Should a Sukoon letter be lengthened before a Shaddah?", questionAr: "هل يُمَدُّ الحرف الساكن قبل المشدد؟", options: [{ id: "a", text: "Yes, always", isCorrect: false }, { id: "b", text: "No, keep its normal weight", isCorrect: true }, { id: "c", text: "Only for Noon", isCorrect: false }, { id: "d", text: "Only when stopping", isCorrect: false }], points: 10 },
    { id: "l13-e3", type: "recite", question: "Recite 'وَٱلْحَقُّ' with a clean sukoon and firm shaddah", questionAr: "اقرأ 'والحقّ' بسكون واضح وشدة قوية", points: 15 },
    { id: "l13-e4", type: "multiple-choice", question: "A doubled letter is held for:", questionAr: "الحرف المشدد يُحبس:", options: [{ id: "a", text: "No extra time", isCorrect: false }, { id: "b", text: "A brief press before release", isCorrect: true }, { id: "c", text: "Two full counts always", isCorrect: false }, { id: "d", text: "Six counts", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 14: Shaddah with Shaddah
// ============================================================
const lesson14: NooraniLesson = {
  id: 14,
  title: "Shaddah with Shaddah",
  titleAr: "التَّشْدِيدُ مَعَ التَّشْدِيدِ",
  description: "Master consecutive Shaddah letters — two doubled letters in a row.",
  cdTrack: "Track 14",
  estimatedMinutes: 12,
  prerequisites: [13],
  theory: [
    { id: "l14-t1", title: "Two Consecutive Shaddahs", titleAr: "تَشْدِيدَانِ مُتَتَالِيَانِ", content: "When two consecutive letters both have Shaddah, pronounce each one clearly: first doubled letter crisp+vowel, then second doubled letter crisp+vowel.", example: "يَتَبَدَّلُ = yatabaddalu", exampleAr: "يَتَبَدَّلُ", audioKey: "lesson-14/consecutive" },
    { id: "l14-t2", title: "Breath Control", titleAr: "التَّحَكُّمُ فِي النَّفَسِ", content: "Consecutive doubled letters need steady airflow. Take a full breath before the word so you do not weaken the second Shaddah.", example: "إِنَّا كُلَّ", exampleAr: "إِنَّا كُلَّ", audioKey: "lesson-14/breath" },
    { id: "l14-t3", title: "Doubled Noon and Meem Together", titleAr: "النُّونُ وَالمِيمُ المُشَدَّدَتَانِ", content: "When both doubled letters are Noon or Meem, each one gets its own two-count ghunnah. Do not merge them into a single long hum.", example: "إِنَّ مَّا style: عَمَّ / إِنَّ", exampleAr: "عَمَّ إِنَّ", audioKey: "lesson-14/double-ghunnah" },
  ],
  practiceWords: [
    { arabic: "يَتَبَدَّلُ", transliteration: "yatabaddalu", translation: "it changes", audioKey: "lesson-14/yatabaddalu" },
    { arabic: "يَتَكَرَّرُ", transliteration: "yatakarraru", translation: "it repeats", audioKey: "lesson-14/yatakarraru" },
    { arabic: "يَتَسَرَّعُ", transliteration: "yatasarra'u", translation: "it hastens", audioKey: "lesson-14/yatasarra" },
    { arabic: "يَتَقَدَّمُ", transliteration: "yataqaddamu", translation: "it advances", audioKey: "lesson-14/yataqaddamu" },
    { arabic: "إِنَّا كُلَّ", transliteration: "innaa kulla", translation: "indeed We, every", audioKey: "lesson-14/innaa-kulla", tajweedNotes: "Ghunnah then doubled Laam" },
    { arabic: "عَمَّ يَتَسَاءَلُونَ", transliteration: "'amma yatasaa'aloon", translation: "about what do they ask", audioKey: "lesson-14/amma", tajweedNotes: "Doubled Meem with ghunnah" },
    { arabic: "الْحَقُّ الْمُبِينُ", transliteration: "al-haqqul-mubeen", translation: "the manifest truth", audioKey: "lesson-14/haqq-mubeen" },
  ],
  exercises: [
    { id: "l14-e1", type: "multiple-choice", question: "In 'يَتَبَدَّلُ', how many letters have Shaddah?", questionAr: "في 'يتبدل'، كم حرفاً مشدداً؟", options: [{ id: "a", text: "1", isCorrect: false }, { id: "b", text: "2", isCorrect: true }, { id: "c", text: "3", isCorrect: false }, { id: "d", text: "0", isCorrect: false }], points: 10 },
    { id: "l14-e2", type: "multiple-choice", question: "Two doubled Noons in a row require:", questionAr: "النونان المشددتان المتتاليتان تتطلبان:", options: [{ id: "a", text: "One long ghunnah for both", isCorrect: false }, { id: "b", text: "A separate 2-count ghunnah for each", isCorrect: true }, { id: "c", text: "No ghunnah", isCorrect: false }, { id: "d", text: "A pause between them", isCorrect: false }], points: 10 },
    { id: "l14-e3", type: "recite", question: "Recite 'عَمَّ يَتَسَاءَلُونَ' with a full ghunnah", questionAr: "اقرأ 'عمّ يتساءلون' بغنة كاملة", points: 15 },
    { id: "l14-e4", type: "multiple-choice", question: "Consecutive doubled letters need:", questionAr: "الحروف المشددة المتتالية تحتاج:", options: [{ id: "a", text: "A pause between them", isCorrect: false }, { id: "b", text: "Steady breath and equal weight", isCorrect: true }, { id: "c", text: "A madd between them", isCorrect: false }, { id: "d", text: "One merged sound", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 15: Shaddah with Madd
// ============================================================
const lesson15: NooraniLesson = {
  id: 15,
  title: "Shaddah with Madd",
  titleAr: "التَّشْدِيدُ مَعَ حُرُوفِ الْمَدِّ",
  description: "Practice combining Shaddah with Madd letters (Alif, Waaw, Yaa) for extended pronunciation.",
  cdTrack: "Track 15",
  estimatedMinutes: 12,
  prerequisites: [4, 7],
  theory: [
    { id: "l15-t1", title: "Shaddah + Madd Letter", titleAr: "التَّشْدِيدُ مَعَ حُرُوفِ الْمَدِّ", content: "When a letter with Shaddah is followed by a Madd letter, pronounce the doubled letter, then extend the Madd for 2 counts.", example: "قَالَّ = qaalla (crisp ll + extended aa)", exampleAr: "قَالَّ", audioKey: "lesson-15/shaddah-madd" },
    { id: "l15-t2", title: "Madd Before a Shaddah", titleAr: "الْمَدُّ قَبْلَ الشَّدَّةِ", content: "When a Madd letter is followed by a doubled letter, the Madd becomes Madd Lazim and is held for 6 counts.", example: "الضَّالِّينَ = ad-daalleen (6 counts)", exampleAr: "الضَّالِّينَ", audioKey: "lesson-15/madd-lazim" },
    { id: "l15-t3", title: "Counting Consistently", titleAr: "ثَبَاتُ الْمِقْدَارِ", content: "Choose one counting speed and keep it for the whole recitation. Inconsistent madd lengths are the most common beginner error.", example: "2 counts everywhere for natural madd", exampleAr: "حَرَكَتَانِ", audioKey: "lesson-15/consistency" },
  ],
  practiceWords: [
    { arabic: "قَالَّ", transliteration: "qaalla", translation: "he said", audioKey: "lesson-15/qaalla" },
    { arabic: "صَامَّ", transliteration: "saamma", translation: "fasting", audioKey: "lesson-15/saamma" },
    { arabic: "كَرُومٌ", transliteration: "karoomun", translation: "generous", audioKey: "lesson-15/karoom" },
    { arabic: "قَدِيرٌ", transliteration: "qadeerun", translation: "powerful", audioKey: "lesson-15/qadeer" },
    { arabic: "الضَّالِّينَ", transliteration: "ad-daalleen", translation: "the astray", audioKey: "lesson-15/daalleen", tajweedNotes: "Madd Lazim — 6 counts" },
    { arabic: "الْحَاقَّةُ", transliteration: "al-haaqqatu", translation: "the inevitable", audioKey: "lesson-15/haaqqa", tajweedNotes: "Madd Lazim — 6 counts" },
    { arabic: "دَابَّةٍ", transliteration: "daabbatin", translation: "a creature", audioKey: "lesson-15/daabba", tajweedNotes: "Madd Lazim — 6 counts" },
    { arabic: "الطَّامَّةُ", transliteration: "at-taammatu", translation: "the overwhelming calamity", audioKey: "lesson-15/taamma", tajweedNotes: "Madd Lazim — 6 counts" },
  ],
  exercises: [
    { id: "l15-e1", type: "multiple-choice", question: "In 'قَالَّ', how many counts for the Madd?", questionAr: "في 'قال'، كم عدد حركات المد؟", options: [{ id: "a", text: "1 count", isCorrect: false }, { id: "b", text: "2 counts", isCorrect: true }, { id: "c", text: "4 counts", isCorrect: false }, { id: "d", text: "6 counts", isCorrect: false }], points: 10 },
    { id: "l15-e2", type: "multiple-choice", question: "How long is the Madd in 'الضَّالِّينَ'?", questionAr: "كم مقدار المد في 'الضالّين'؟", options: [{ id: "a", text: "2 counts", isCorrect: false }, { id: "b", text: "4 counts", isCorrect: false }, { id: "c", text: "6 counts", isCorrect: true }, { id: "d", text: "No madd", isCorrect: false }], points: 10, hint: "A Madd letter followed by a Shaddah is Madd Lazim" },
    { id: "l15-e3", type: "recite", question: "Recite 'الضَّالِّينَ' holding the madd for six counts", questionAr: "اقرأ 'الضالّين' بمد ست حركات", points: 15 },
    { id: "l15-e4", type: "multiple-choice", question: "A madd letter followed by a Shaddah is:", questionAr: "حرف المد المتبوع بشدة هو:", options: [{ id: "a", text: "Madd Aarid", isCorrect: false }, { id: "b", text: "Madd Munfasil", isCorrect: false }, { id: "c", text: "Madd Lazim (6 counts)", isCorrect: true }, { id: "d", text: "Natural madd (2 counts)", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 16: Compound Letters & Symbols
// ============================================================
const lesson16: NooraniLesson = {
  id: 16,
  title: "Compound Letters & Symbols",
  titleAr: "الحُرُوفُ المُرَكَّبَةُ",
  description: "Learn special compound letters and symbols in the Quran: Hamzatul Wasl, small letters, and the Sajdah symbol.",
  cdTrack: "Track 16",
  estimatedMinutes: 15,
  prerequisites: [9, 10, 11],
  theory: [
    { id: "l16-t1", title: "Hamzatul Wasl", titleAr: "هَمْزَةُ الوَصْلِ", content: "Hamzatul Wasl (ٱ) is a silent Hamzah at the beginning of some words. It is pronounced when starting the word, but silent when continuing from the previous word.", example: "ٱلرَّحْمَٰنِ = ar-rahman (silent when continuing)", exampleAr: "ٱلرَّحْمَٰنِ", audioKey: "lesson-16/hamzatul-wasl" },
    { id: "l16-t2", title: "Small Letters", titleAr: "الحُرُوفُ الصَّغِيرَةُ", content: "The Quran contains small letters (superscript) above certain words: س (seen), م (meem), ل (laam). These indicate special rulings for recitation.", example: "س = stop, م = mandatory stop, ل = do not stop", exampleAr: "س = قف، م = وقف لازم، ل = لا تقف", audioKey: "lesson-16/small-letters" },
    { id: "l16-t3", title: "Sajdah Symbol", titleAr: "عَلَامَةُ السُّجُودِ", content: "The Sajdah symbol (۩) indicates a verse of prostration. When reciting this verse, the reader should perform a prostration (sujud).", example: "۩ = perform sujud", exampleAr: "۩ = اسجد", audioKey: "lesson-16/sajdah" },
    { id: "l16-t4", title: "Stopping Signs (Waqf)", titleAr: "عَلَامَاتُ الوَقْفِ", content: "The Mushaf marks where to stop: مـ obligatory stop, لا do not stop, ج permissible stop, صلى better to continue, قلى better to stop, and ∴ ∴ stop at one of the two.", example: "لا = continue reading", exampleAr: "مـ / لا / ج / صلى / قلى", audioKey: "lesson-16/waqf-signs" },
    { id: "l16-t5", title: "Silent Letters", titleAr: "الحُرُوفُ المَحْذُوفَةُ", content: "Some letters are written but not pronounced, marked with a small circle above them (like the Alif in أَنَا when continuing).", example: "أَنَا۠ = ana (Alif not read when continuing)", exampleAr: "أَنَا۠", audioKey: "lesson-16/silent-letters" },
    { id: "l16-t6", title: "Starting on Hamzatul Wasl", titleAr: "الاِبْتِدَاءُ بِهَمْزَةِ الوَصْلِ", content: "When you begin reading at a Hamzatul Wasl, read it with Kasra for most words, with Fatha in the definite article الْ, and with Damma when the third letter of the verb carries a Damma.", example: "ٱهْدِنَا = ihdinaa, ٱلْحَمْدُ = alhamdu, ٱدْعُوا = ud'oo", exampleAr: "ٱهْدِنَا / ٱلْحَمْدُ / ٱدْعُوا", audioKey: "lesson-16/starting-wasl" },
    { id: "l16-t7", title: "The Small Seen and Small Saad", titleAr: "السِّينُ وَالصَّادُ الصَّغِيرَتَانِ", content: "A small س above a ص means read it as a Seen; a small ص above a س means read it as a Saad. The written letter stays, the small letter tells you the sound.", example: "بَصْۣطَةً read with Seen", exampleAr: "بَصْۣطَةً", audioKey: "lesson-16/small-seen-saad" },
  ],
  practiceWords: [
    { arabic: "ٱلْحَمْدُ", transliteration: "alhamdu", translation: "praise", audioKey: "lesson-16/alhamdu", tajweedNotes: "Hamzatul Wasl — silent when continuing" },
    { arabic: "ٱلرَّحْمَٰنِ", transliteration: "ar-rahman", translation: "the Merciful", audioKey: "lesson-16/rahman", tajweedNotes: "Hamzatul Wasl + Madd" },
    { arabic: "أَنَا۠", transliteration: "ana", translation: "I", audioKey: "lesson-16/ana", tajweedNotes: "Silent Alif when continuing" },
    { arabic: "ٱهْدِنَا", transliteration: "ihdinaa", translation: "guide us", audioKey: "lesson-16/ihdinaa", tajweedNotes: "Hamzatul Wasl read with Kasra when starting" },
    { arabic: "وَٱعْبُدُوا", transliteration: "wa'buduu", translation: "and worship", audioKey: "lesson-16/wabudu", tajweedNotes: "Hamzatul Wasl silent when continuing" },
    { arabic: "ٱدْعُوا", transliteration: "ud'oo", translation: "call upon", audioKey: "lesson-16/udoo", tajweedNotes: "Start with Damma" },
    { arabic: "لَٰكِنَّا", transliteration: "laakinnaa", translation: "but we", audioKey: "lesson-16/laakinna", tajweedNotes: "Dagger Alif + Shaddah" },
    { arabic: "أُو۟لَٰٓئِكَ", transliteration: "ulaa'ika", translation: "those", audioKey: "lesson-16/ulaaika", tajweedNotes: "Silent Waaw with small circle, Madd Muttasil" },
    { arabic: "ٱلصَّلَاةَ", transliteration: "as-salaah", translation: "the prayer", audioKey: "lesson-16/salaah", tajweedNotes: "Hamzatul Wasl + Laam Shamsiyyah" },
  ],
  exercises: [
    { id: "l16-e1", type: "multiple-choice", question: "What is Hamzatul Wasl?", questionAr: "ما هي همزة الوصل؟", options: [{ id: "a", text: "A loud Hamzah always pronounced", isCorrect: false }, { id: "b", text: "A silent Hamzah at word start", isCorrect: true }, { id: "c", text: "A letter for emphasis", isCorrect: false }, { id: "d", text: "A stop symbol", isCorrect: false }], points: 10 },
    { id: "l16-e2", type: "multiple-choice", question: "What does the sign 'لا' mean in the Mushaf?", questionAr: "ماذا تعني علامة 'لا' في المصحف؟", options: [{ id: "a", text: "Obligatory stop", isCorrect: false }, { id: "b", text: "Do not stop", isCorrect: true }, { id: "c", text: "Prostrate here", isCorrect: false }, { id: "d", text: "Repeat the verse", isCorrect: false }], points: 10 },
    { id: "l16-e3", type: "multiple-choice", question: "What does a small circle above a letter mean?", questionAr: "ماذا تعني الدائرة الصغيرة فوق الحرف؟", options: [{ id: "a", text: "Lengthen the letter", isCorrect: false }, { id: "b", text: "The letter is not pronounced", isCorrect: true }, { id: "c", text: "Double the letter", isCorrect: false }, { id: "d", text: "Prostrate here", isCorrect: false }], points: 10 },
    { id: "l16-e3", type: "multiple-choice", question: "The small circle (۠) above a letter means:", questionAr: "ماذا تعني الدائرة الصغيرة فوق الحرف؟", options: [{ id: "a", text: "Read it with sukoon", isCorrect: false }, { id: "b", text: "The letter is not pronounced", isCorrect: true }, { id: "c", text: "Prostrate here", isCorrect: false }, { id: "d", text: "Double the letter", isCorrect: false }], points: 10 },
    { id: "l16-e4", type: "multiple-choice", question: "What does the ۩ symbol indicate?", questionAr: "ماذا ترمز علامة ۩؟", options: [{ id: "a", text: "A mandatory stop", isCorrect: false }, { id: "b", text: "A verse of prostration", isCorrect: true }, { id: "c", text: "A madd of 6 counts", isCorrect: false }, { id: "d", text: "The end of a juz", isCorrect: false }], points: 10 },
    { id: "l16-e5", type: "multiple-choice", question: "Which waqf sign means 'do not stop'?", questionAr: "أي علامة وقف تعني 'لا تقف'؟", options: [{ id: "a", text: "مـ", isCorrect: false }, { id: "b", text: "ج", isCorrect: false }, { id: "c", text: "لا", isCorrect: true }, { id: "d", text: "قلى", isCorrect: false }], points: 10 },
    { id: "l16-e6", type: "multiple-choice", question: "How is Hamzatul Wasl read at the start of ٱلْحَمْدُ?", questionAr: "كيف تُقرأ همزة الوصل في بداية 'الحمد'؟", options: [{ id: "a", text: "With Kasra", isCorrect: false }, { id: "b", text: "With Fatha", isCorrect: true }, { id: "c", text: "With Damma", isCorrect: false }, { id: "d", text: "It is silent", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 17: Final Revision & Exam
// ============================================================
const lesson17: NooraniLesson = {
  id: 17,
  title: "Final Revision & Exam",
  titleAr: "الْمُرَاجَعَةُ النِّهَائِيَّةُ",
  description: "Comprehensive revision of all 16 lessons. Practice the Basmala and prepare for your final exam.",
  cdTrack: "Track 17",
  estimatedMinutes: 25,
  prerequisites: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
  theory: [
    { id: "l17-t1", title: "Basmala — The Opening", titleAr: "البَسْمَلَةُ", content: "The Basmala (بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ) combines many rules: Hamzatul Wasl, Laam Shamsiyyah, Madd, and proper articulation.", example: "بِسْمِ اللَّهِ = bismillaahi", exampleAr: "بِسْمِ اللَّهِ", audioKey: "lesson-17/basmala" },
    { id: "l17-t2", title: "Review All Rules", titleAr: "مُرَاجَعَةُ جَمِيعِ الأَحْكَامِ", content: "This lesson reviews: Harakat, Tanween, Madd, Sukoon, Shaddah, Laam rules, Noon Sakinah, Meem Sakinah, and special symbols.", example: "Practice reading any word with correct tajweed", exampleAr: "تدرب على قراءة أي كلمة بأحكام التجويد", audioKey: "lesson-17/review" },
    { id: "l17-t3", title: "Reading Fluently", titleAr: "القِرَاءَةُ بِطَلَاقَةٍ", content: "Fluency is accuracy repeated. Read slowly enough that every rule is applied, then increase speed only while the rules stay intact.", example: "Tarteel: slow, measured recitation", exampleAr: "وَرَتِّلِ القُرْآنَ تَرْتِيلًا", audioKey: "lesson-17/fluency" },
    { id: "l17-t4", title: "Common Beginner Mistakes", titleAr: "أَخْطَاءُ المُبْتَدِئِينَ", content: "The four most frequent errors: adding a vowel to a Sukoon letter, shortening a 6-count madd, dropping ghunnah, and mixing heavy and light letters.", example: "قُلْ not قُلُ", exampleAr: "قُلْ", audioKey: "lesson-17/common-mistakes" },
    { id: "l17-t5", title: "How to Keep Practising", titleAr: "كَيْفَ تُوَاصِلُ التَّدْرِيبَ", content: "Recite one short surah daily out loud, record yourself, and compare with a trusted reciter. Ten focused minutes beat one long session a week.", example: "Start with Surah Al-Ikhlas", exampleAr: "قُلْ هُوَ اللَّهُ أَحَدٌ", audioKey: "lesson-17/keep-practising" },
  ],
  practiceWords: [
    { arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", transliteration: "bismillaahi ar-rahmaani ar-raheem", translation: "In the name of Allah, the Most Gracious, the Most Merciful", audioKey: "lesson-17/bismillah", tajweedNotes: "Complete Basmala with all rules" },
    { arabic: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", transliteration: "alhamdu lillaahi rabbi al-'aalameen", translation: "Praise be to Allah, Lord of the Worlds", audioKey: "lesson-17/alhamdu", tajweedNotes: "Hamzatul Wasl + Laam Qamariyyah" },
    { arabic: "مَالِكِ يَوْمِ الدِّينِ", transliteration: "maaliki yawmi ad-deen", translation: "Master of the Day of Judgment", audioKey: "lesson-17/maaliki", tajweedNotes: "Idgham Shamsiyyah (ad-deen)" },
    { arabic: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", transliteration: "iyyaaka na'budu wa iyyaaka nasta'een", translation: "You alone we worship, and You alone we ask for help", audioKey: "lesson-17/iyyaaka", tajweedNotes: "Izhar + proper makhraj" },
    { arabic: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", transliteration: "ihdinas-siraatal-mustaqeem", translation: "Guide us to the straight path", audioKey: "lesson-17/ihdinaa", tajweedNotes: "Hamzatul Wasl + Shamsiyyah + Qamariyyah" },
    { arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ", transliteration: "qul huwa Allaahu ahad", translation: "Say: He is Allah, the One", audioKey: "lesson-17/ikhlas1", tajweedNotes: "Heavy Laam in the name of Allah" },
    { arabic: "اللَّهُ الصَّمَدُ", transliteration: "Allaahus-samad", translation: "Allah, the Eternal Refuge", audioKey: "lesson-17/ikhlas2", tajweedNotes: "Laam Shamsiyyah" },
    { arabic: "لَمْ يَلِدْ وَلَمْ يُولَدْ", transliteration: "lam yalid wa lam yoolad", translation: "He neither begets nor is born", audioKey: "lesson-17/ikhlas3", tajweedNotes: "Qalqalah on د when stopping" },
    { arabic: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ", transliteration: "wa lam yakul-lahu kufuwan ahad", translation: "and there is none comparable to Him", audioKey: "lesson-17/ikhlas4", tajweedNotes: "Idgham of Noon into Laam" },
  ],
  exercises: [
    { id: "l17-e1", type: "multiple-choice", question: "In 'الرَّحْمَٰنِ', what rule applies to the Laam?", questionAr: "في 'الرحمن'، ما الحكم المطبق على اللام؟", options: [{ id: "a", text: "Laam Qamariyyah — pronounced", isCorrect: false }, { id: "b", text: "Laam Shamsiyyah — silent/merged", isCorrect: true }, { id: "c", text: "Iqlab", isCorrect: false }, { id: "d", text: "Ikhfa", isCorrect: false }], points: 10 },
    { id: "l17-e2", type: "multiple-choice", question: "How many counts for Madd in 'الرَّحْمَٰنِ' when pausing?", questionAr: "كم عدد حركات المد في 'الرحمن' عند الوقوف؟", options: [{ id: "a", text: "2 counts", isCorrect: false }, { id: "b", text: "4-5 counts", isCorrect: false }, { id: "c", text: "2, 4, or 6 counts (Madd Aarid)", isCorrect: true }, { id: "d", text: "1 count", isCorrect: false }], points: 10 },
    { id: "l17-e3", type: "recite", question: "Recite the complete Basmala", questionAr: "اقرأ البسملة كاملة", points: 30 },
    { id: "l17-e4", type: "multiple-choice", question: "Which rule applies to Noon Sakinah before ب?", questionAr: "ما الحكم المطبق على النون الساكنة قبل الباء؟", options: [{ id: "a", text: "Izhar", isCorrect: false }, { id: "b", text: "Idgham", isCorrect: false }, { id: "c", text: "Iqlab", isCorrect: true }, { id: "d", text: "Ikhfa", isCorrect: false }], points: 10 },
    { id: "l17-e5", type: "multiple-choice", question: "What is the purpose of Shaddah?", questionAr: "ما هو الغرض من التشديد؟", options: [{ id: "a", text: "To lengthen the vowel", isCorrect: false }, { id: "b", text: "To double the letter", isCorrect: true }, { id: "c", text: "To add a nasal sound", isCorrect: false }, { id: "d", text: "To skip the letter", isCorrect: false }], points: 10 },
    { id: "l17-e3", type: "multiple-choice", question: "In 'قُلْ', how is the final Laam read?", questionAr: "في 'قل'، كيف تُقرأ اللام الأخيرة؟", options: [{ id: "a", text: "With a light vowel", isCorrect: false }, { id: "b", text: "Crisply with Sukoon", isCorrect: true }, { id: "c", text: "With a 2-count madd", isCorrect: false }, { id: "d", text: "With ghunnah", isCorrect: false }], points: 10 },
    { id: "l17-e4", type: "multiple-choice", question: "In 'وَلَمْ يَكُن لَّهُ', the Noon is:", questionAr: "في 'ولم يكن له'، النون:", options: [{ id: "a", text: "Pronounced clearly", isCorrect: false }, { id: "b", text: "Merged into the Laam", isCorrect: true }, { id: "c", text: "Changed to a Meem", isCorrect: false }, { id: "d", text: "Hidden with ghunnah", isCorrect: false }], points: 10 },
    { id: "l17-e5", type: "multiple-choice", question: "Which is the best daily practice habit?", questionAr: "ما أفضل عادة تدريب يومية؟", options: [{ id: "a", text: "One long weekly session", isCorrect: false }, { id: "b", text: "Ten focused minutes daily", isCorrect: true }, { id: "c", text: "Reading silently", isCorrect: false }, { id: "d", text: "Only listening", isCorrect: false }], points: 10 },
    { id: "l17-e6", type: "recite", question: "Recite Surah Al-Ikhlas applying every rule you have learned", questionAr: "اقرأ سورة الإخلاص مطبقاً كل الأحكام", points: 25 },
  ],
};

// ============================================================
// FINAL EXPORT — All 17 Lessons
// ============================================================
export const NOORANI_CURRICULUM: NooraniLesson[] = [
  lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8,
  lesson9, lesson10, lesson11, lesson12, lesson13, lesson14, lesson15, lesson16, lesson17,
];
