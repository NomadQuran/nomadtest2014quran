export interface Haraka {
  id: string;
  name: string;
  arabicName: string;
  symbol: string;
  withLetter: string;
  pronunciation: string;
  description: string;
  examples: {
    word: string;
    transliteration: string;
    meaning: string;
  }[];
  tips: string;
  category: 'short-vowel' | 'long-vowel' | 'tanween' | 'sukoon' | 'shadda' | 'special';
}

export const harakat: Haraka[] = [
  // Short Vowels (Harakat)
  {
    id: 'fatha',
    name: 'Fatha',
    arabicName: 'فَتْحَة',
    symbol: 'َ',
    withLetter: 'بَ',
    pronunciation: 'Short "a" sound like in "cat"',
    description: 'A small diagonal line placed above a letter, producing a short "a" sound.',
    examples: [
      { word: 'كَتَبَ', transliteration: 'kataba', meaning: 'he wrote' },
      { word: 'ذَهَبَ', transliteration: 'dhahaba', meaning: 'he went' },
      { word: 'سَمِعَ', transliteration: 'sami\'a', meaning: 'he heard' }
    ],
    tips: 'Think of opening your mouth wide - "fatha" comes from the root meaning "to open".',
    category: 'short-vowel'
  },
  {
    id: 'kasra',
    name: 'Kasra',
    arabicName: 'كَسْرَة',
    symbol: 'ِ',
    withLetter: 'بِ',
    pronunciation: 'Short "i" sound like in "sit"',
    description: 'A small diagonal line placed below a letter, producing a short "i" sound.',
    examples: [
      { word: 'بِسْمِ', transliteration: 'bismi', meaning: 'in the name of' },
      { word: 'مِنْ', transliteration: 'min', meaning: 'from' },
      { word: 'فِي', transliteration: 'fee', meaning: 'in' }
    ],
    tips: 'The line breaks downward - "kasra" means "breaking". Your lips should be slightly spread.',
    category: 'short-vowel'
  },
  {
    id: 'damma',
    name: 'Damma',
    arabicName: 'ضَمَّة',
    symbol: 'ُ',
    withLetter: 'بُ',
    pronunciation: 'Short "u" sound like in "put"',
    description: 'A small و-shaped mark placed above a letter, producing a short "u" sound.',
    examples: [
      { word: 'كُتُبٌ', transliteration: 'kutubun', meaning: 'books' },
      { word: 'هُوَ', transliteration: 'huwa', meaning: 'he' },
      { word: 'قُلْ', transliteration: 'qul', meaning: 'say' }
    ],
    tips: 'Round your lips like saying "oo" - "damma" means "joining" (lips together).',
    category: 'short-vowel'
  },
  
  // Long Vowels (Huroof Al-Madd)
  {
    id: 'alif-madd',
    name: 'Alif Madd',
    arabicName: 'أَلِف مَدّ',
    symbol: 'ا',
    withLetter: 'بَا',
    pronunciation: 'Long "aa" sound like in "father"',
    description: 'Fatha followed by Alif creates a long "aa" sound (2 counts).',
    examples: [
      { word: 'قَالَ', transliteration: 'qaala', meaning: 'he said' },
      { word: 'كِتَابٌ', transliteration: 'kitaab', meaning: 'book' },
      { word: 'بَابٌ', transliteration: 'baab', meaning: 'door' }
    ],
    tips: 'Hold the "a" sound for 2 beats. The Alif acts as an extension of Fatha.',
    category: 'long-vowel'
  },
  {
    id: 'yaa-madd',
    name: 'Yaa Madd',
    arabicName: 'يَاء مَدّ',
    symbol: 'ي',
    withLetter: 'بِي',
    pronunciation: 'Long "ee" sound like in "seen"',
    description: 'Kasra followed by Yaa creates a long "ee" sound (2 counts).',
    examples: [
      { word: 'كَبِيرٌ', transliteration: 'kabeer', meaning: 'big' },
      { word: 'فِيهَا', transliteration: 'feehaa', meaning: 'in it' },
      { word: 'الرَّحِيمِ', transliteration: 'ar-raheem', meaning: 'the Most Merciful' }
    ],
    tips: 'Hold the "ee" sound for 2 beats. Keep your lips spread wide.',
    category: 'long-vowel'
  },
  {
    id: 'waw-madd',
    name: 'Waw Madd',
    arabicName: 'وَاو مَدّ',
    symbol: 'و',
    withLetter: 'بُو',
    pronunciation: 'Long "oo" sound like in "food"',
    description: 'Damma followed by Waw creates a long "oo" sound (2 counts).',
    examples: [
      { word: 'يَقُولُ', transliteration: 'yaqoolu', meaning: 'he says' },
      { word: 'نُورٌ', transliteration: 'noor', meaning: 'light' },
      { word: 'رَسُولٌ', transliteration: 'rasool', meaning: 'messenger' }
    ],
    tips: 'Hold the "oo" sound for 2 beats. Keep your lips rounded throughout.',
    category: 'long-vowel'
  },
  
  // Tanween (Nunation)
  {
    id: 'tanween-fath',
    name: 'Tanween Fath',
    arabicName: 'تَنْوِين فَتْح',
    symbol: 'ً',
    withLetter: 'بًا',
    pronunciation: '"an" sound',
    description: 'Double Fatha, usually written on Alif, producing an "an" sound at the end of words.',
    examples: [
      { word: 'كِتَابًا', transliteration: 'kitaaban', meaning: 'a book (accusative)' },
      { word: 'شُكْرًا', transliteration: 'shukran', meaning: 'thanks' },
      { word: 'أَبَدًا', transliteration: 'abadan', meaning: 'ever/never' }
    ],
    tips: 'Always needs an Alif seat (except on Taa Marbuta or Hamza). Common in Quranic Arabic.',
    category: 'tanween'
  },
  {
    id: 'tanween-kasr',
    name: 'Tanween Kasr',
    arabicName: 'تَنْوِين كَسْر',
    symbol: 'ٍ',
    withLetter: 'بٍ',
    pronunciation: '"in" sound',
    description: 'Double Kasra producing an "in" sound at the end of words.',
    examples: [
      { word: 'كِتَابٍ', transliteration: 'kitaabin', meaning: 'a book (genitive)' },
      { word: 'رَبٍّ', transliteration: 'rabbin', meaning: 'a Lord' },
      { word: 'يَوْمٍ', transliteration: 'yawmin', meaning: 'a day' }
    ],
    tips: 'Indicates genitive case (possession, after prepositions). Very common in Quran.',
    category: 'tanween'
  },
  {
    id: 'tanween-damm',
    name: 'Tanween Damm',
    arabicName: 'تَنْوِين ضَمّ',
    symbol: 'ٌ',
    withLetter: 'بٌ',
    pronunciation: '"un" sound',
    description: 'Double Damma producing an "un" sound at the end of words.',
    examples: [
      { word: 'كِتَابٌ', transliteration: 'kitaabun', meaning: 'a book (nominative)' },
      { word: 'رَسُولٌ', transliteration: 'rasoolun', meaning: 'a messenger' },
      { word: 'عَظِيمٌ', transliteration: '\'azeemun', meaning: 'great' }
    ],
    tips: 'Indicates nominative case (subject). The default case for nouns.',
    category: 'tanween'
  },
  
  // Sukoon
  {
    id: 'sukoon',
    name: 'Sukoon',
    arabicName: 'سُكُون',
    symbol: 'ْ',
    withLetter: 'بْ',
    pronunciation: 'No vowel - consonant only',
    description: 'A small circle above a letter indicating no vowel sound follows it.',
    examples: [
      { word: 'قُلْ', transliteration: 'qul', meaning: 'say' },
      { word: 'مِنْ', transliteration: 'min', meaning: 'from' },
      { word: 'الْحَمْدُ', transliteration: 'al-hamdu', meaning: 'the praise' }
    ],
    tips: 'The letter is "resting" - pronounced without any vowel. Stop abruptly on the consonant.',
    category: 'sukoon'
  },
  
  // Shadda
  {
    id: 'shadda',
    name: 'Shadda',
    arabicName: 'شَدَّة',
    symbol: 'ّ',
    withLetter: 'بّ',
    pronunciation: 'Double/emphasized consonant',
    description: 'A ω-shaped mark indicating the letter is doubled (gemination).',
    examples: [
      { word: 'رَبَّ', transliteration: 'rabba', meaning: 'Lord (accusative)' },
      { word: 'مُحَمَّد', transliteration: 'Muhammad', meaning: 'Muhammad' },
      { word: 'الرَّحْمَن', transliteration: 'ar-Rahman', meaning: 'The Most Gracious' }
    ],
    tips: 'Hold the letter longer - it counts as two letters. First with sukoon, second with the vowel shown.',
    category: 'shadda'
  },
  {
    id: 'shadda-fatha',
    name: 'Shadda with Fatha',
    arabicName: 'شَدَّة مَعَ فَتْحَة',
    symbol: 'َّ',
    withLetter: 'بَّ',
    pronunciation: 'Double consonant + "a"',
    description: 'Shadda combined with Fatha - the letter is doubled and followed by "a" sound.',
    examples: [
      { word: 'رَبَّنَا', transliteration: 'rabbanaa', meaning: 'our Lord' },
      { word: 'إِنَّ', transliteration: 'inna', meaning: 'indeed' },
      { word: 'ثُمَّ', transliteration: 'thumma', meaning: 'then' }
    ],
    tips: 'First stop on the consonant (sukoon), then release with the "a" sound.',
    category: 'shadda'
  },
  {
    id: 'shadda-kasra',
    name: 'Shadda with Kasra',
    arabicName: 'شَدَّة مَعَ كَسْرَة',
    symbol: 'ِّ',
    withLetter: 'بِّ',
    pronunciation: 'Double consonant + "i"',
    description: 'Shadda combined with Kasra - the letter is doubled and followed by "i" sound.',
    examples: [
      { word: 'رَبِّ', transliteration: 'rabbi', meaning: 'my Lord' },
      { word: 'إِنِّي', transliteration: 'innee', meaning: 'indeed I' },
      { word: 'الْجِنِّ', transliteration: 'al-jinni', meaning: 'the jinn' }
    ],
    tips: 'The Kasra is written below the Shadda. Pause then release with "i".',
    category: 'shadda'
  },
  {
    id: 'shadda-damma',
    name: 'Shadda with Damma',
    arabicName: 'شَدَّة مَعَ ضَمَّة',
    symbol: 'ُّ',
    withLetter: 'بُّ',
    pronunciation: 'Double consonant + "u"',
    description: 'Shadda combined with Damma - the letter is doubled and followed by "u" sound.',
    examples: [
      { word: 'رَبُّكَ', transliteration: 'rabbuka', meaning: 'your Lord' },
      { word: 'أُمُّ', transliteration: 'ummu', meaning: 'mother' },
      { word: 'يَمُدُّ', transliteration: 'yamuddu', meaning: 'he extends' }
    ],
    tips: 'The Damma sits on top of the Shadda. Hold the consonant then release with "u".',
    category: 'shadda'
  },
  
  // Special Marks
  {
    id: 'maddah',
    name: 'Maddah',
    arabicName: 'مَدَّة',
    symbol: 'آ',
    withLetter: 'آ',
    pronunciation: 'Extended "aa" sound',
    description: 'A wavy line on Alif indicating an extended "aa" sound (Hamza + Alif Madd).',
    examples: [
      { word: 'آمَنَ', transliteration: 'aamana', meaning: 'he believed' },
      { word: 'قُرْآن', transliteration: 'Qur\'aan', meaning: 'Quran' },
      { word: 'آيَة', transliteration: 'aayah', meaning: 'verse/sign' }
    ],
    tips: 'Replaces أَا (Hamza with Fatha + Alif). Elongate for 2 counts.',
    category: 'special'
  },
  {
    id: 'hamzat-wasl',
    name: 'Hamzat al-Wasl',
    arabicName: 'هَمْزَة الوَصْل',
    symbol: 'ٱ',
    withLetter: 'ٱلْ',
    pronunciation: 'Connecting Hamza (often silent)',
    description: 'A Hamza that is pronounced at the start of speech but dropped when connected to a previous word.',
    examples: [
      { word: 'ٱلْحَمْدُ', transliteration: 'al-hamdu', meaning: 'the praise' },
      { word: 'ٱذْهَبْ', transliteration: 'idh-hab', meaning: 'go!' },
      { word: 'بِٱللَّهِ', transliteration: 'billahi', meaning: 'by Allah' }
    ],
    tips: 'In "al-" (the), only pronounced at the start of a sentence. Otherwise, connect smoothly.',
    category: 'special'
  },
  {
    id: 'alif-khanjariyya',
    name: 'Alif Khanjariyya',
    arabicName: 'أَلِف خَنْجَرِيَّة',
    symbol: 'ٰ',
    withLetter: 'هٰذَا',
    pronunciation: 'Superscript Alif - long "aa"',
    description: 'A small Alif written above a letter, representing a long "aa" sound that is written differently.',
    examples: [
      { word: 'هٰذَا', transliteration: 'haadhaa', meaning: 'this' },
      { word: 'ذٰلِكَ', transliteration: 'dhaalika', meaning: 'that' },
      { word: 'لٰكِنْ', transliteration: 'laakin', meaning: 'but' },
      { word: 'الرَّحْمٰنِ', transliteration: 'ar-Rahmaani', meaning: 'The Most Gracious' }
    ],
    tips: 'Pronounced the same as regular Alif Madd. Common in Quranic spelling.',
    category: 'special'
  },
  {
    id: 'small-yaa',
    name: 'Small Yaa',
    arabicName: 'يَاء صَغِيرَة',
    symbol: 'ۦ',
    withLetter: 'فِۦ',
    pronunciation: 'Long "ee" sound',
    description: 'A superscript Yaa indicating a long "ee" sound in Quranic orthography.',
    examples: [
      { word: 'إِبْرٰهِۦمَ', transliteration: 'Ibraheema', meaning: 'Ibrahim' },
      { word: 'بِأَييْدٍۦ', transliteration: 'bi-aydin', meaning: 'with hands/power' }
    ],
    tips: 'Functions like a regular Yaa Madd. Part of Uthmani script conventions.',
    category: 'special'
  },
  {
    id: 'small-waw',
    name: 'Small Waw',
    arabicName: 'وَاو صَغِيرَة',
    symbol: 'ۥ',
    withLetter: 'لَهۥ',
    pronunciation: 'Long "oo" sound',
    description: 'A superscript Waw indicating a long "oo" sound in Quranic orthography.',
    examples: [
      { word: 'دَاوُۥدَ', transliteration: 'Daawood', meaning: 'Dawud/David' },
      { word: 'طٰلُوتَ', transliteration: 'Taaloot', meaning: 'Talut/Saul' }
    ],
    tips: 'Functions like a regular Waw Madd. Used in specific Quranic words.',
    category: 'special'
  }
];

export const harakatCategories = [
  { id: 'short-vowel', name: 'Short Vowels', arabicName: 'حَرَكَات', description: 'Basic vowel marks' },
  { id: 'long-vowel', name: 'Long Vowels', arabicName: 'حُرُوف المَدّ', description: 'Extended vowel sounds' },
  { id: 'tanween', name: 'Tanween', arabicName: 'تَنْوِين', description: 'Nunation marks' },
  { id: 'sukoon', name: 'Sukoon', arabicName: 'سُكُون', description: 'Vowelless mark' },
  { id: 'shadda', name: 'Shadda', arabicName: 'شَدَّة', description: 'Doubling mark' },
  { id: 'special', name: 'Special Marks', arabicName: 'عَلَامَات خَاصَّة', description: 'Quranic script marks' }
];
