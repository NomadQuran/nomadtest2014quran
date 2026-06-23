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
  ],
  exercises: [
    { id: "l1-e1", type: "multiple-choice", question: "Which letter is pronounced from the lips?", questionAr: "أي حرف ينطق من الشفتين؟", options: [{ id: "a", text: "ق", isCorrect: false }, { id: "b", text: "ب", isCorrect: true }, { id: "c", text: "خ", isCorrect: false }, { id: "d", text: "ع", isCorrect: false }], hint: "Think of the letter 'b' in English — it's a lip sound.", points: 10 },
    { id: "l1-e2", type: "multiple-choice", question: "How many letters are in the Arabic alphabet?", questionAr: "كم حرفاً في الأبجدية العربية؟", options: [{ id: "a", text: "26", isCorrect: false }, { id: "b", text: "28", isCorrect: true }, { id: "c", text: "30", isCorrect: false }, { id: "d", text: "32", isCorrect: false }], points: 10 },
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
  ],
  exercises: [
    { id: "l2-e1", type: "multiple-choice", question: "What sound does Fatha make?", questionAr: "ما صوت الفتحة؟", options: [{ id: "a", text: "i", isCorrect: false }, { id: "b", text: "u", isCorrect: false }, { id: "c", text: "a", isCorrect: true }, { id: "d", text: "o", isCorrect: false }], hint: "Fatha is like the 'a' in 'cat'.", points: 10 },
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
  ],
  practiceWords: [
    { arabic: "قَلَمٌ", transliteration: "qalamun", translation: "pen", audioKey: "lesson-3/qalam" },
    { arabic: "كِتَابٌ", transliteration: "kitaabun", translation: "book", audioKey: "lesson-3/kitaab" },
    { arabic: "مَدْرَسَةٌ", transliteration: "madrasatun", translation: "school", audioKey: "lesson-3/madrasa" },
    { arabic: "بَيْتٌ", transliteration: "baytun", translation: "house", audioKey: "lesson-3/bayt" },
  ],
  exercises: [
    { id: "l3-e1", type: "multiple-choice", question: "What sound does Tanween with Fatha make?", questionAr: "ما صوت التنوين بالفتحة؟", options: [{ id: "a", text: "in", isCorrect: false }, { id: "b", text: "un", isCorrect: false }, { id: "c", text: "an", isCorrect: true }, { id: "d", text: "en", isCorrect: false }], points: 10 },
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
  ],
  practiceWords: [
    { arabic: "قَالَ", transliteration: "qaala", translation: "he said", audioKey: "lesson-4/qaala" },
    { arabic: "نُورٌ", transliteration: "noorun", translation: "light", audioKey: "lesson-4/noor" },
    { arabic: "كَبِيرٌ", transliteration: "kabeerun", translation: "big", audioKey: "lesson-4/kabeer" },
  ],
  exercises: [
    { id: "l4-e1", type: "multiple-choice", question: "Which letter is used for Madd after Fatha?", questionAr: "أي حرف يُستخدم للمد بعد الفتحة؟", options: [{ id: "a", text: "و", isCorrect: false }, { id: "b", text: "ي", isCorrect: false }, { id: "c", text: "ا", isCorrect: true }, { id: "d", text: "ن", isCorrect: false }], points: 10 },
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
  ],
  practiceWords: [
    { arabic: "قُلْ", transliteration: "qul", translation: "say", audioKey: "lesson-5/qul" },
    { arabic: "رَبَّ", transliteration: "rabba", translation: "Lord", audioKey: "lesson-5/rabba" },
    { arabic: "الْحَمْدُ", transliteration: "alhamdu", translation: "praise", audioKey: "lesson-5/alhamdu" },
  ],
  exercises: [
    { id: "l5-e1", type: "multiple-choice", question: "What does Sukoon indicate?", questionAr: "ماذا يُشير إليه السكون؟", options: [{ id: "a", text: "Long vowel", isCorrect: false }, { id: "b", text: "No vowel", isCorrect: true }, { id: "c", text: "Double letter", isCorrect: false }, { id: "d", text: "Nasal sound", isCorrect: false }], points: 10 },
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
    { id: "l6-t1", title: "4 Positional Forms", titleAr: "أَشْكَالُ الحُرُوفِ الأَرْبَعَةُ", content: "Arabic letters have 4 forms: Isolated, Initial, Medial, and Final.", example: "ب = بـ / ـبـ / ـب", exampleAr: "ب = بـ / ـبـ / ـب", audioKey: "lesson-6/forms" },
    { id: "l6-t2", title: "Non-connecting Letters", titleAr: "الحُرُوفُ غَيْرُ المُتَصِّلَةِ", content: "Six Arabic letters do not connect to the letter that follows them: ا د ذ ر ز و.", example: "دَارٌ = daarun", exampleAr: "دَارٌ", audioKey: "lesson-6/non-connecting" },
  ],
  practiceWords: [
    { arabic: "مَكْتَبٌ", transliteration: "maktabun", translation: "desk", audioKey: "lesson-6/maktab" },
    { arabic: "دَارٌ", transliteration: "daarun", translation: "house", audioKey: "lesson-6/daar" },
    { arabic: "بَابٌ", transliteration: "baabun", translation: "door", audioKey: "lesson-6/baab" },
  ],
  exercises: [
    { id: "l6-e1", type: "multiple-choice", question: "Which of these is a non-connecting letter?", questionAr: "أي من هذه حرف غير متصل؟", options: [{ id: "a", text: "ب", isCorrect: false }, { id: "b", text: "د", isCorrect: true }, { id: "c", text: "ك", isCorrect: false }, { id: "d", text: "س", isCorrect: false }], points: 10 },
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
    { id: "l7-t1", title: "What is Shaddah?", titleAr: "مَا هُوَ التَّشْدِيدُ؟", content: "Shaddah (ـّ) means the letter is pronounced twice: first with Sukoon, then with the vowel.", example: "بَّ = bba", exampleAr: "بَّ", audioKey: "lesson-7/shaddah-intro" },
  ],
  practiceWords: [
    { arabic: "بَرَّ", transliteration: "barra", translation: "righteous", audioKey: "lesson-7/barra" },
    { arabic: "صَدَّقَ", transliteration: "saddaqa", translation: "believed", audioKey: "lesson-7/saddaqa" },
    { arabic: "عَلَّمَ", transliteration: "allama", translation: "taught", audioKey: "lesson-7/allama" },
  ],
  exercises: [
    { id: "l7-e1", type: "multiple-choice", question: "What does Shaddah mean?", questionAr: "ماذا يعني التشديد؟", options: [{ id: "a", text: "Lengthen the vowel", isCorrect: false }, { id: "b", text: "Double the letter", isCorrect: true }, { id: "c", text: "Add a nasal sound", isCorrect: false }, { id: "d", text: "Skip the letter", isCorrect: false }], points: 10 },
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
    { id: "l8-t1", title: "Practice Makes Perfect", titleAr: "التَّدْرِيبُ", content: "Read each word carefully, pronouncing the doubled letter clearly.", example: "يُصَلُّونَ = yusalloona", exampleAr: "يُصَلُّونَ", audioKey: "lesson-8/practice-intro" },
  ],
  practiceWords: [
    { arabic: "يُصَلُّونَ", transliteration: "yusalloona", translation: "they pray", audioKey: "lesson-8/yusalloona" },
    { arabic: "كَبَّرَ", transliteration: "kabbara", translation: "magnified", audioKey: "lesson-8/kabbara" },
    { arabic: "قَرَّبَ", transliteration: "qarraba", translation: "brought near", audioKey: "lesson-8/qarraba" },
  ],
  exercises: [
    { id: "l8-e1", type: "multiple-choice", question: "Identify the word with Shaddah", questionAr: "حدد الكلمة التي تحتوي على تشديد", options: [{ id: "a", text: "كَتَبَ", isCorrect: false }, { id: "b", text: "كَتَّبَ", isCorrect: true }, { id: "c", text: "كُتِبَ", isCorrect: false }, { id: "d", text: "يَكْتُبُ", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 9: Laam Shamsiyyah & Qamariyyah
// ============================================================
const lesson9: NooraniLesson = {
  id: 9,
  title: "Laam Shamsiyyah & Qamariyyah",
  titleAr: "اللَّامُ الشَّمْسِيَّةُ وَالقَمَرِيَّةُ",
  description: "Learn the two types of Laam in 'Al-' (the): Qamariyyah (moon — pronounced) and Shamsiyyah (sun — silent/merged).",
  cdTrack: "Track 09",
  estimatedMinutes: 15,
  prerequisites: [7],
  theory: [
    { id: "l9-t1", title: "Laam Qamariyyah — The Moon Letters", titleAr: "اللَّامُ القَمَرِيَّةُ", content: "When 'Al-' comes before one of the 14 Moon Letters, the Laam is pronounced clearly. Moon Letters: ا ب ج ح خ ع غ ف ق ك م هـ و ي.", example: "القمر = al-qamar", exampleAr: "القمر", audioKey: "lesson-9/qamariyyah" },
    { id: "l9-t2", title: "Laam Shamsiyyah — The Sun Letters", titleAr: "اللَّامُ الشَّمْسِيَّةُ", content: "When 'Al-' comes before one of the 14 Sun Letters, the Laam is silent and merges into the following letter. Sun Letters: ت ث د ذ ر ز س ش ص ض ط ظ ل ن.", example: "الشمس = ash-shams", exampleAr: "الشمس", audioKey: "lesson-9/shamsiyyah" },
  ],
  practiceWords: [
    { arabic: "القُرْآنُ", transliteration: "al-qur'aan", translation: "the Quran", audioKey: "lesson-9/quran", tajweedNotes: "Qamariyyah — Laam is pronounced" },
    { arabic: "الشَّمْسُ", transliteration: "ash-shams", translation: "the sun", audioKey: "lesson-9/shams", tajweedNotes: "Shamsiyyah — Laam is silent" },
    { arabic: "الرَّحْمَنُ", transliteration: "ar-rahman", translation: "the Merciful", audioKey: "lesson-9/rahman", tajweedNotes: "Shamsiyyah — merged into r" },
    { arabic: "الْمَلَكُ", transliteration: "al-malak", translation: "the angel", audioKey: "lesson-9/malak", tajweedNotes: "Qamariyyah — Laam is pronounced" },
  ],
  exercises: [
    { id: "l9-e1", type: "multiple-choice", question: "Which type is 'الشمس' (ash-shams)?", options: [{ id: "a", text: "Qamariyyah (pronounced)", isCorrect: false }, { id: "b", text: "Shamsiyyah (silent/merged)", isCorrect: true }, { id: "c", text: "Both", isCorrect: false }, { id: "d", text: "Neither", isCorrect: false }], points: 10 },
    { id: "l9-e2", type: "multiple-choice", question: "Which type is 'القمر' (al-qamar)?", options: [{ id: "a", text: "Qamariyyah (pronounced)", isCorrect: true }, { id: "b", text: "Shamsiyyah (silent/merged)", isCorrect: false }, { id: "c", text: "Both", isCorrect: false }, { id: "d", text: "Neither", isCorrect: false }], points: 10 },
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
    { id: "l10-t1", title: "Izhar — Clear Pronunciation", titleAr: "الإِظْهَارُ", content: "When Noon Sakinah/Tanween is followed by throat letters (ء هـ ع ح غ خ), pronounce clearly.", example: "مِنْ أَمْرٍ = min amrin", exampleAr: "مِنْ أَمْرٍ", audioKey: "lesson-10/izhar" },
    { id: "l10-t2", title: "Idgham — Merging", titleAr: "الإِدْغَامُ", content: "When followed by ي ن م و ل ر, the Noon merges into the following letter.", example: "مِنْ رَبِّهِمْ = mir rabbihim", exampleAr: "مِنْ رَبِّهِمْ", audioKey: "lesson-10/idgham" },
    { id: "l10-t3", title: "Iqlab — Changing to Meem", titleAr: "الإِقْلَابُ", content: "When followed by ب, the Noon changes to a Meem sound.", example: "مِنْ بَعْدِ = mim ba'di", exampleAr: "مِنْ بَعْدِ", audioKey: "lesson-10/iqlab" },
    { id: "l10-t4", title: "Ikhfa — Hiding", titleAr: "الإِخْفَاءُ", content: "When followed by any of the remaining 15 letters, the Noon is pronounced with a hidden nasal sound (ghunnah).", example: "مِنْ قَبْلُ = min qabl", exampleAr: "مِنْ قَبْلُ", audioKey: "lesson-10/ikhfa" },
  ],
  practiceWords: [
    { arabic: "مِنْ أَمْرٍ", transliteration: "min amrin", translation: "from a command", audioKey: "lesson-10/min-amr", tajweedNotes: "Izhar — clear" },
    { arabic: "مِنْ رَبِّهِمْ", transliteration: "mir rabbihim", translation: "from their Lord", audioKey: "lesson-10/min-rabb", tajweedNotes: "Idgham" },
    { arabic: "مِنْ بَعْدِ", transliteration: "mim ba'di", translation: "from after", audioKey: "lesson-10/min-baad", tajweedNotes: "Iqlab" },
    { arabic: "مِنْ قَبْلُ", transliteration: "min qabl", translation: "from before", audioKey: "lesson-10/min-qabl", tajweedNotes: "Ikhfa" },
  ],
  exercises: [
    { id: "l10-e1", type: "multiple-choice", question: "What happens when Noon Sakinah is followed by ب?", options: [{ id: "a", text: "Izhar", isCorrect: false }, { id: "b", text: "Idgham", isCorrect: false }, { id: "c", text: "Iqlab", isCorrect: true }, { id: "d", text: "Ikhfa", isCorrect: false }], points: 10 },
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
    { id: "l11-t1", title: "Izhar Shafawi", titleAr: "الإِظْهَارُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by any letter except Meem or Baa, it is pronounced clearly.", example: "أَمْثَالُهُمْ = amthaaluhum", exampleAr: "أَمْثَالُهُمْ", audioKey: "lesson-11/izhar-shafawi" },
    { id: "l11-t2", title: "Idgham Shafawi", titleAr: "الإِدْغَامُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by another Meem, they merge with ghunnah.", example: "لَكُمْ مَا = lakum maa", exampleAr: "لَكُمْ مَا", audioKey: "lesson-11/idgham-shafawi" },
    { id: "l11-t3", title: "Ikhfa Shafawi", titleAr: "الإِخْفَاءُ الشَّفَوِيُّ", content: "When Meem Sakinah is followed by Baa, it is pronounced with a hidden nasal sound.", example: "تَرْمِيهِمْ بِ", exampleAr: "تَرْمِيهِمْ بِ", audioKey: "lesson-11/ikhfa-shafawi" },
  ],
  practiceWords: [
    { arabic: "أَمْثَالُهُمْ", transliteration: "amthaaluhum", translation: "their examples", audioKey: "lesson-11/amthaaluhum", tajweedNotes: "Izhar Shafawi" },
    { arabic: "لَكُمْ مَا", transliteration: "lakum maa", translation: "for you is what", audioKey: "lesson-11/lakum-maa", tajweedNotes: "Idgham Shafawi" },
    { arabic: "تَرْمِيهِمْ بِ", transliteration: "tarmeehim bi", translation: "throw them with", audioKey: "lesson-11/tarmeehim-bi", tajweedNotes: "Ikhfa Shafawi" },
  ],
  exercises: [
    { id: "l11-e1", type: "multiple-choice", question: "What happens when Meem Sakinah is followed by another Meem?", options: [{ id: "a", text: "Izhar", isCorrect: false }, { id: "b", text: "Idgham with ghunnah", isCorrect: true }, { id: "c", text: "Ikhfa", isCorrect: false }, { id: "d", text: "Iqlab", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 12: Madd Rules — Extended
// ============================================================
const lesson12: NooraniLesson = {
  id: 12,
  title: "Madd Rules — Extended",
  titleAr: "أَحْكَامُ الْمَدِّ",
  description: "Learn extended Madd rules: Muttasil, Munfasil, Lazim, and Aarid.",
  cdTrack: "Track 12",
  estimatedMinutes: 18,
  prerequisites: [4, 10],
  theory: [
    { id: "l12-t1", title: "Madd Muttasil", titleAr: "الْمَدُّ الْمُتَّصِلُ", content: "When a Madd letter is followed by Hamzah in the same word, lengthen 4-5 counts.", example: "جَاءَ = jaaa'a", exampleAr: "جَاءَ", audioKey: "lesson-12/muttasil" },
    { id: "l12-t2", title: "Madd Munfasil", titleAr: "الْمَدُّ الْمُنْفَصِلُ", content: "When Madd letter ends one word and next starts with Hamzah, lengthen 4-5 counts.", example: "قَالَ أَمْرٌ", exampleAr: "قَالَ أَمْرٌ", audioKey: "lesson-12/munfasil" },
    { id: "l12-t3", title: "Madd Lazim", titleAr: "الْمَدُّ اللَّازِمُ", content: "When followed by Sukoon in same word, lengthen 6 counts. Obligatory.", example: "الْحَاقَّةُ", exampleAr: "الْحَاقَّةُ", audioKey: "lesson-12/lazim" },
    { id: "l12-t4", title: "Madd Aarid", titleAr: "الْمَدُّ الْعَارِضُ", content: "When pausing on a Madd at end of word, lengthen 2, 4, or 6 counts.", example: "الرَّحْمَٰنِ", exampleAr: "الرَّحْمَٰنِ", audioKey: "lesson-12/aarid" },
  ],
  practiceWords: [
    { arabic: "جَاءَ", transliteration: "jaaa'a", translation: "he came", audioKey: "lesson-12/jaaa", tajweedNotes: "Muttasil" },
    { arabic: "الْحَاقَّةُ", transliteration: "al-haaqqatu", translation: "the inevitable", audioKey: "lesson-12/haaqqa", tajweedNotes: "Lazim — 6 counts" },
  ],
  exercises: [
    { id: "l12-e1", type: "multiple-choice", question: "Madd Lazim is held for how many counts?", options: [{ id: "a", text: "2", isCorrect: false }, { id: "b", text: "4", isCorrect: false }, { id: "c", text: "6", isCorrect: true }, { id: "d", text: "8", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 13: Shaddah with Sukoon
// ============================================================
const lesson13: NooraniLesson = {
  id: 13,
  title: "Shaddah with Sukoon",
  titleAr: "الشَّدَّةُ مَعَ السُّكُونِ",
  description: "Practice words where Shaddah meets Sukoon — sharp doubled letters before a resting letter.",
  cdTrack: "Track 13",
  estimatedMinutes: 12,
  prerequisites: [7, 5],
  theory: [
    { id: "l13-t1", title: "Shaddah meets Sukoon", titleAr: "اِلْتِقَاءُ الشَّدَّةِ وَالسُّكُونِ", content: "When a letter with Shaddah is followed by a Sukoon letter, pronounce the doubled letter sharply then move directly to the next.", example: "رَبِّكَ", exampleAr: "رَبِّكَ", audioKey: "lesson-13/intro" },
  ],
  practiceWords: [
    { arabic: "رَبِّكَ", transliteration: "rabbika", translation: "your Lord", audioKey: "lesson-13/rabbika" },
    { arabic: "إِنَّكَ", transliteration: "innaka", translation: "indeed you", audioKey: "lesson-13/innaka" },
  ],
  exercises: [
    { id: "l13-e1", type: "multiple-choice", question: "How do you pronounce a Shaddah letter?", options: [{ id: "a", text: "Once", isCorrect: false }, { id: "b", text: "Twice — crisp then with vowel", isCorrect: true }, { id: "c", text: "Skipped", isCorrect: false }, { id: "d", text: "Whispered", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 14: Shaddah with Shaddah
// ============================================================
const lesson14: NooraniLesson = {
  id: 14,
  title: "Shaddah with Shaddah",
  titleAr: "الشَّدَّةُ مَعَ الشَّدَّةِ",
  description: "Practice consecutive Shaddah letters in longer words.",
  cdTrack: "Track 14",
  estimatedMinutes: 12,
  prerequisites: [13],
  theory: [
    { id: "l14-t1", title: "Two Shaddahs in a row", titleAr: "شَدَّتَانِ مُتَتَالِيَتَانِ", content: "Some words feature consecutive doubled letters. Pronounce each one clearly without rushing.", example: "ثُمَّ رَدَدْنَا", exampleAr: "ثُمَّ رَدَدْنَا", audioKey: "lesson-14/intro" },
  ],
  practiceWords: [
    { arabic: "حَتَّى يَحُجَّ", transliteration: "hattaa yahujja", translation: "until he performs Hajj", audioKey: "lesson-14/hatta-yahujja" },
  ],
  exercises: [
    { id: "l14-e1", type: "multiple-choice", question: "When two Shaddahs appear consecutively, you should:", options: [{ id: "a", text: "Skip the second", isCorrect: false }, { id: "b", text: "Pronounce each one clearly", isCorrect: true }, { id: "c", text: "Merge them into one", isCorrect: false }, { id: "d", text: "Whisper them", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 15: Shaddah with Madd
// ============================================================
const lesson15: NooraniLesson = {
  id: 15,
  title: "Shaddah with Madd",
  titleAr: "الشَّدَّةُ مَعَ الْمَدِّ",
  description: "Practice combining Shaddah with Madd lengthening.",
  cdTrack: "Track 15",
  estimatedMinutes: 12,
  prerequisites: [12, 14],
  theory: [
    { id: "l15-t1", title: "Doubling + Lengthening", titleAr: "التَّشْدِيدُ مَعَ الْمَدِّ", content: "When Shaddah is followed by a Madd letter, double the letter and then lengthen its vowel for 2 counts.", example: "إِيَّاكَ", exampleAr: "إِيَّاكَ", audioKey: "lesson-15/intro" },
  ],
  practiceWords: [
    { arabic: "إِيَّاكَ", transliteration: "iyyaaka", translation: "You alone", audioKey: "lesson-15/iyyaaka" },
    { arabic: "الضَّالِّينَ", transliteration: "ad-daalleen", translation: "the astray", audioKey: "lesson-15/daalleen" },
  ],
  exercises: [
    { id: "l15-e1", type: "multiple-choice", question: "In 'إِيَّاكَ', the Yaa is:", options: [{ id: "a", text: "Doubled and lengthened", isCorrect: true }, { id: "b", text: "Silent", isCorrect: false }, { id: "c", text: "Skipped", isCorrect: false }, { id: "d", text: "Whispered", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 16: Compound Letters & Special Symbols
// ============================================================
const lesson16: NooraniLesson = {
  id: 16,
  title: "Compound Letters & Special Symbols",
  titleAr: "الْحُرُوفُ الْمُرَكَّبَةُ وَالرُّمُوزُ",
  description: "Learn Hamzatul Wasl, small letters, and the Sajdah symbol.",
  cdTrack: "Track 16",
  estimatedMinutes: 15,
  prerequisites: [11],
  theory: [
    { id: "l16-t1", title: "Hamzatul Wasl", titleAr: "هَمْزَةُ الْوَصْلِ", content: "Hamzatul Wasl is pronounced only at the start of recitation; it is silent when connected to the previous word.", example: "اِقْرَأْ → وَاقْرَأْ", exampleAr: "اِقْرَأْ", audioKey: "lesson-16/hamzatul-wasl" },
    { id: "l16-t2", title: "Small Letters", titleAr: "الْحُرُوفُ الصَّغِيرَةُ", content: "Small alif, waaw, and yaa above or below a letter indicate a Madd that is not written in the line of script.", example: "هَٰذَا = haadhaa", exampleAr: "هَٰذَا", audioKey: "lesson-16/small-letters" },
    { id: "l16-t3", title: "Sajdah Symbol", titleAr: "رَمْزُ السَّجْدَةِ", content: "The Sajdah symbol indicates a verse where Muslims perform a prostration of recitation.", example: "۩", exampleAr: "۩", audioKey: "lesson-16/sajdah" },
  ],
  practiceWords: [
    { arabic: "اِقْرَأْ", transliteration: "iqra'", translation: "read", audioKey: "lesson-16/iqra" },
    { arabic: "هَٰذَا", transliteration: "haadhaa", translation: "this", audioKey: "lesson-16/haadha" },
  ],
  exercises: [
    { id: "l16-e1", type: "multiple-choice", question: "Hamzatul Wasl is pronounced when:", options: [{ id: "a", text: "Always", isCorrect: false }, { id: "b", text: "Only at the start of recitation", isCorrect: true }, { id: "c", text: "Never", isCorrect: false }, { id: "d", text: "Only at the end", isCorrect: false }], points: 10 },
  ],
};

// ============================================================
// LESSON 17: Final Revision
// ============================================================
const lesson17: NooraniLesson = {
  id: 17,
  title: "Final Revision",
  titleAr: "الْمُرَاجَعَةُ النِّهَائِيَّةُ",
  description: "Comprehensive revision of all Tajweed rules covered in the Noorani Qa'idah.",
  cdTrack: "Track 17",
  estimatedMinutes: 25,
  prerequisites: [12, 15, 16],
  theory: [
    { id: "l17-t1", title: "You did it!", titleAr: "مَبْرُوكٌ!", content: "You have completed the Noorani Qa'idah. Continue practicing daily and apply these rules when reading the Quran.", example: "Recite Surah Al-Fatihah aloud.", exampleAr: "اِقْرَأْ سُورَةَ الْفَاتِحَةِ", audioKey: "lesson-17/conclusion" },
  ],
  practiceWords: [
    { arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", transliteration: "bismillaahi ar-rahmaani ar-raheem", translation: "In the name of Allah, the Most Merciful, the Especially Merciful", audioKey: "lesson-17/bismillah" },
    { arabic: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", transliteration: "al-hamdu lillaahi rabbil 'aalameen", translation: "All praise is for Allah, Lord of all worlds", audioKey: "lesson-17/alhamdu" },
  ],
  exercises: [
    { id: "l17-e1", type: "multiple-choice", question: "What is the goal of Tajweed?", options: [{ id: "a", text: "Recite the Quran beautifully", isCorrect: false }, { id: "b", text: "Recite the Quran correctly as revealed", isCorrect: true }, { id: "c", text: "Memorize faster", isCorrect: false }, { id: "d", text: "Learn Arabic grammar", isCorrect: false }], points: 10 },
    { id: "l17-e2", type: "recite", question: "Recite Surah Al-Fatihah from memory", questionAr: "اقرأ سورة الفاتحة من حفظك", points: 50 },
  ],
};

// ============================================================
// FINAL EXPORT — All 17 Lessons
// ============================================================
export const NOORANI_CURRICULUM: NooraniLesson[] = [
  lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8,
  lesson9, lesson10, lesson11, lesson12, lesson13, lesson14, lesson15, lesson16, lesson17,
];
