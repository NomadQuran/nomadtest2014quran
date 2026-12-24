export interface TajweedExample {
  arabic: string;
  surah?: string | undefined;
  ayah?: number | undefined;
  explanation: string;
}

export interface TajweedRule {
  id: string;
  name: string;
  arabicName: string;
  category: 'noon-sakinah' | 'meem-sakinah' | 'qalqalah' | 'madd' | 'lam' | 'raa' | 'other';
  definition: string;
  letters?: string[] | undefined;
  howTo: string;
  examples: TajweedExample[];
  tips: string;
  color?: string | undefined;
}

export const tajweedRules: TajweedRule[] = [
  // Noon Sakinah & Tanween Rules
  {
    id: 'izhar-halqi',
    name: 'Izhar Halqi',
    arabicName: 'إِظْهَار حَلْقِي',
    category: 'noon-sakinah',
    definition: 'Clear pronunciation of Noon Sakinah or Tanween when followed by one of the six throat letters.',
    letters: ['ء', 'هـ', 'ع', 'ح', 'غ', 'خ'],
    howTo: 'Pronounce the Noon or Tanween clearly without any merging, hiding, or nasalization. The sound should be distinct and separate from the following letter.',
    examples: [
      { arabic: 'مِنْ أَمْرِهِ', surah: 'Ar-Rum', ayah: 25, explanation: 'Noon Sakinah followed by Hamza (ء) - pronounced clearly' },
      { arabic: 'مَنْ هَاجَرَ', surah: 'An-Nisa', ayah: 100, explanation: 'Noon Sakinah followed by Ha (هـ) - pronounced clearly' },
      { arabic: 'أَنْعَمْتَ', surah: 'Al-Fatiha', ayah: 7, explanation: 'Noon Sakinah followed by Ayn (ع) - pronounced clearly' },
      { arabic: 'عَلِيمٌ حَكِيمٌ', surah: 'Al-Baqarah', ayah: 32, explanation: 'Tanween followed by Ha (ح) - pronounced clearly' }
    ],
    tips: 'Remember the throat letters with the phrase: أخي هاك علماً حازه غير خاسر (My brother, take knowledge that a non-loser has acquired). The first letter of each word is a throat letter.',
    color: '#4CAF50'
  },
  {
    id: 'idgham-bi-ghunnah',
    name: 'Idgham with Ghunnah',
    arabicName: 'إِدْغَام بِغُنَّة',
    category: 'noon-sakinah',
    definition: 'Merging of Noon Sakinah or Tanween into the following letter with nasalization (ghunnah), when followed by ي، ن، م، و.',
    letters: ['ي', 'ن', 'م', 'و'],
    howTo: 'Merge the Noon or Tanween completely into the following letter while maintaining a nasal sound (ghunnah) for 2 counts. The Noon disappears but the humming sound remains.',
    examples: [
      { arabic: 'مَن يَقُولُ', surah: 'Al-Baqarah', ayah: 8, explanation: 'Noon Sakinah merges into Ya with ghunnah' },
      { arabic: 'مِن نِّعْمَةٍ', surah: 'An-Nahl', ayah: 53, explanation: 'Noon Sakinah merges into Noon with ghunnah' },
      { arabic: 'مِن مَّاءٍ', surah: 'Al-Anbiya', ayah: 30, explanation: 'Noon Sakinah merges into Meem with ghunnah' },
      { arabic: 'مِن وَلِيٍّ', surah: 'Al-Baqarah', ayah: 107, explanation: 'Noon Sakinah merges into Waw with ghunnah' }
    ],
    tips: 'Remember the letters with the word يَنْمُو (yanmoo - "it grows"). Ghunnah is a nasal sound produced from the nose, lasting about 2 counts.',
    color: '#2196F3'
  },
  {
    id: 'idgham-bila-ghunnah',
    name: 'Idgham without Ghunnah',
    arabicName: 'إِدْغَام بِلَا غُنَّة',
    category: 'noon-sakinah',
    definition: 'Complete merging of Noon Sakinah or Tanween into Lam or Ra without any nasalization.',
    letters: ['ل', 'ر'],
    howTo: 'Merge the Noon or Tanween completely into the Lam or Ra. There should be no nasal sound - the transition is complete and immediate.',
    examples: [
      { arabic: 'مِن لَّدُنْهُ', surah: 'An-Nisa', ayah: 40, explanation: 'Noon Sakinah completely merges into Lam' },
      { arabic: 'مِن رَّبِّهِمْ', surah: 'Al-Baqarah', ayah: 5, explanation: 'Noon Sakinah completely merges into Ra' },
      { arabic: 'غَفُورٌ رَّحِيمٌ', surah: 'Al-Baqarah', ayah: 173, explanation: 'Tanween merges into Ra without ghunnah' }
    ],
    tips: 'Think of it as the Noon completely disappearing - no trace of it remains. The following letter is pronounced with shaddah (emphasis).',
    color: '#2196F3'
  },
  {
    id: 'iqlab',
    name: 'Iqlab',
    arabicName: 'إِقْلَاب',
    category: 'noon-sakinah',
    definition: 'Changing Noon Sakinah or Tanween into a Meem sound when followed by the letter Ba.',
    letters: ['ب'],
    howTo: 'Convert the Noon or Tanween into a Meem sound, then hide it with ghunnah for 2 counts before pronouncing the Ba. Your lips should come together for the hidden Meem.',
    examples: [
      { arabic: 'مِنۢ بَعْدِ', surah: 'Al-Baqarah', ayah: 27, explanation: 'Noon Sakinah changes to hidden Meem before Ba' },
      { arabic: 'أَنۢبِئْهُمْ', surah: 'Al-Baqarah', ayah: 33, explanation: 'Noon Sakinah within a word changes to Meem' },
      { arabic: 'سَمِيعٌۢ بَصِيرٌ', surah: 'Al-Isra', ayah: 1, explanation: 'Tanween changes to hidden Meem before Ba' }
    ],
    tips: 'In the Mushaf, Iqlab is often marked with a small Meem (ۢ) above the Noon or Tanween. Close your lips gently as if saying "m" before the Ba.',
    color: '#9C27B0'
  },
  {
    id: 'ikhfa-haqiqi',
    name: 'Ikhfa Haqiqi',
    arabicName: 'إِخْفَاء حَقِيقِي',
    category: 'noon-sakinah',
    definition: 'Hiding the Noon Sakinah or Tanween with ghunnah when followed by one of 15 letters.',
    letters: ['ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك'],
    howTo: 'The Noon is not fully pronounced nor fully merged. Produce a nasal sound (ghunnah) for 2 counts while preparing your tongue for the next letter. The degree of hiding varies based on the letter.',
    examples: [
      { arabic: 'مِنْ تَحْتِهَا', surah: 'Al-Baqarah', ayah: 25, explanation: 'Noon hidden before Ta' },
      { arabic: 'أَنْثَىٰ', surah: 'Aal-Imran', ayah: 36, explanation: 'Noon hidden before Tha' },
      { arabic: 'مِنْ جُوعٍ', surah: 'Quraysh', ayah: 4, explanation: 'Noon hidden before Jeem' },
      { arabic: 'عِنْدَ', surah: 'Al-Baqarah', ayah: 54, explanation: 'Noon hidden before Dal' },
      { arabic: 'مُنْذِرٌ', surah: 'Ar-Ra\'d', ayah: 7, explanation: 'Noon hidden before Dhal' }
    ],
    tips: 'Remember these 15 letters using: صِفْ ذَا ثَنَا كَمْ جَادَ شَخْصٌ قَدْ سَمَا دُمْ طَيِّبًا زِدْ فِي تُقًى ضَعْ ظَالِمًا. The first letter of each word is an Ikhfa letter.',
    color: '#FF9800'
  },

  // Meem Sakinah Rules
  {
    id: 'ikhfa-shafawi',
    name: 'Ikhfa Shafawi',
    arabicName: 'إِخْفَاء شَفَوِي',
    category: 'meem-sakinah',
    definition: 'Hiding the Meem Sakinah with ghunnah when followed by the letter Ba.',
    letters: ['ب'],
    howTo: 'Keep your lips slightly apart (not fully closed as for regular Meem). Produce ghunnah for 2 counts while transitioning to Ba. This is called "lip hiding" (shafawi).',
    examples: [
      { arabic: 'تَرْمِيهِمْ بِحِجَارَةٍ', surah: 'Al-Fil', ayah: 4, explanation: 'Meem Sakinah hidden before Ba with ghunnah' },
      { arabic: 'هُمْ بِهِ', surah: 'Hud', ayah: 17, explanation: 'Meem Sakinah hidden before Ba' },
      { arabic: 'أَنْتُمْ بِهِ', surah: 'Al-Mulk', ayah: 28, explanation: 'Meem hidden with lip hiding' }
    ],
    tips: 'Unlike Idgham, your lips should not fully close on the Meem. Keep a small gap while producing the nasal ghunnah sound.',
    color: '#FF9800'
  },
  {
    id: 'idgham-shafawi',
    name: 'Idgham Shafawi',
    arabicName: 'إِدْغَام شَفَوِي',
    category: 'meem-sakinah',
    definition: 'Merging Meem Sakinah into a following Meem with ghunnah.',
    letters: ['م'],
    howTo: 'The two Meems merge into one emphasized Meem with ghunnah for 2 counts. It becomes like a Meem with shaddah.',
    examples: [
      { arabic: 'لَهُمْ مَا', surah: 'Al-Baqarah', ayah: 25, explanation: 'Two Meems merge into one with ghunnah' },
      { arabic: 'كُنْتُمْ مُؤْمِنِينَ', surah: 'Al-Baqarah', ayah: 91, explanation: 'Meem Sakinah merges into following Meem' },
      { arabic: 'أَمْ مَنْ', surah: 'An-Naml', ayah: 61, explanation: 'Idgham of Meem into Meem' }
    ],
    tips: 'Close your lips completely for this merged Meem. The ghunnah should be clear and last for 2 counts.',
    color: '#2196F3'
  },
  {
    id: 'izhar-shafawi',
    name: 'Izhar Shafawi',
    arabicName: 'إِظْهَار شَفَوِي',
    category: 'meem-sakinah',
    definition: 'Clear pronunciation of Meem Sakinah when followed by any letter except Ba or Meem.',
    letters: [],
    howTo: 'Pronounce the Meem clearly with closed lips, then move directly to the next letter. No ghunnah extension - just clear Meem.',
    examples: [
      { arabic: 'أَمْ حَسِبْتَ', surah: 'Al-Kahf', ayah: 9, explanation: 'Meem pronounced clearly before Ha' },
      { arabic: 'وَهُمْ فِيهَا', surah: 'Al-Baqarah', ayah: 39, explanation: 'Meem pronounced clearly before Fa' },
      { arabic: 'عَلَيْهِمْ وَلَا', surah: 'Al-Fatiha', ayah: 7, explanation: 'Meem pronounced clearly before Waw' }
    ],
    tips: 'This is the default for Meem Sakinah - be careful not to add extra ghunnah. Close lips briefly for Meem, then continue.',
    color: '#4CAF50'
  },

  // Qalqalah
  {
    id: 'qalqalah-sughra',
    name: 'Qalqalah Sughra',
    arabicName: 'قَلْقَلَة صُغْرَى',
    category: 'qalqalah',
    definition: 'Light bouncing/echoing sound on the Qalqalah letters when they have sukoon in the middle of a word.',
    letters: ['ق', 'ط', 'ب', 'ج', 'د'],
    howTo: 'When any of the 5 Qalqalah letters has sukoon within a word, give it a slight bouncing echo. The echo should be light - don\'t overdo it.',
    examples: [
      { arabic: 'يَقْطَعُونَ', surah: 'Al-Baqarah', ayah: 27, explanation: 'Qaf with sukoon - light bounce' },
      { arabic: 'مَطْلَعِ', surah: 'Al-Qadr', ayah: 5, explanation: 'Ta with sukoon - light bounce' },
      { arabic: 'يَبْخَلُونَ', surah: 'An-Nisa', ayah: 37, explanation: 'Ba with sukoon - light bounce' },
      { arabic: 'يَجْعَلُونَ', surah: 'Al-An\'am', ayah: 136, explanation: 'Jeem with sukoon - light bounce' },
      { arabic: 'يَدْعُو', surah: 'Al-Hajj', ayah: 12, explanation: 'Dal with sukoon - light bounce' }
    ],
    tips: 'Remember the letters with قُطْبُ جَدٍّ (qutbu jadd - "the axis of a grandfather"). The bounce is subtle - like a small hiccup.',
    color: '#E91E63'
  },
  {
    id: 'qalqalah-kubra',
    name: 'Qalqalah Kubra',
    arabicName: 'قَلْقَلَة كُبْرَى',
    category: 'qalqalah',
    definition: 'Strong bouncing/echoing sound on the Qalqalah letters when stopping on them at the end of a word.',
    letters: ['ق', 'ط', 'ب', 'ج', 'د'],
    howTo: 'When stopping on any of the 5 Qalqalah letters at the end of a word or ayah, give it a strong, clear bounce. This is more pronounced than Qalqalah Sughra.',
    examples: [
      { arabic: 'الْفَلَقْ', surah: 'Al-Falaq', ayah: 1, explanation: 'Strong bounce when stopping on Qaf' },
      { arabic: 'مُحِيطْ', surah: 'Al-Buruj', ayah: 20, explanation: 'Strong bounce when stopping on Ta' },
      { arabic: 'لَهَبْ', surah: 'Al-Masad', ayah: 1, explanation: 'Strong bounce when stopping on Ba' },
      { arabic: 'الْبُرُوجْ', surah: 'Al-Buruj', ayah: 1, explanation: 'Strong bounce when stopping on Jeem' },
      { arabic: 'أَحَدْ', surah: 'Al-Ikhlas', ayah: 1, explanation: 'Strong bounce when stopping on Dal' }
    ],
    tips: 'The bounce should be clear and strong but not exaggerated. Think of it as a gentle "pop" sound after the letter.',
    color: '#E91E63'
  },

  // Madd Rules
  {
    id: 'madd-tabii',
    name: 'Madd Tabii',
    arabicName: 'مَدّ طَبِيعِي',
    category: 'madd',
    definition: 'Natural elongation of 2 counts on the long vowels (Alif after Fatha, Ya after Kasra, Waw after Damma).',
    letters: ['ا', 'ي', 'و'],
    howTo: 'Stretch the vowel sound for exactly 2 counts (about 1 second). This is the foundation of all Madd rules.',
    examples: [
      { arabic: 'قَالَ', surah: 'Al-Baqarah', ayah: 30, explanation: 'Alif Madd - stretch "aa" for 2 counts' },
      { arabic: 'قِيلَ', surah: 'Al-Baqarah', ayah: 11, explanation: 'Ya Madd - stretch "ee" for 2 counts' },
      { arabic: 'يَقُولُ', surah: 'Al-Baqarah', ayah: 8, explanation: 'Waw Madd - stretch "oo" for 2 counts' }
    ],
    tips: 'This is the basic Madd that must be maintained. All other Madd rules build upon this. Never shorten it below 2 counts.',
    color: '#00BCD4'
  },
  {
    id: 'madd-muttasil',
    name: 'Madd Muttasil',
    arabicName: 'مَدّ مُتَّصِل',
    category: 'madd',
    definition: 'Obligatory extended elongation (4-5 counts) when a Madd letter is followed by Hamza in the same word.',
    letters: ['ء'],
    howTo: 'Stretch the vowel for 4-5 counts before the Hamza. This is obligatory - you must extend it beyond the natural Madd.',
    examples: [
      { arabic: 'جَاءَ', surah: 'An-Nasr', ayah: 1, explanation: 'Alif followed by Hamza in same word - extend 4-5 counts' },
      { arabic: 'سُوءَ', surah: 'Yusuf', ayah: 24, explanation: 'Waw followed by Hamza in same word - extend 4-5 counts' },
      { arabic: 'جِيءَ', surah: 'Az-Zumar', ayah: 69, explanation: 'Ya followed by Hamza in same word - extend 4-5 counts' },
      { arabic: 'السَّمَاءِ', surah: 'Al-Baqarah', ayah: 19, explanation: 'Must extend before the Hamza' }
    ],
    tips: 'Muttasil means "connected" - the Madd letter and Hamza are connected in one word. This Madd is obligatory (wajib).',
    color: '#00BCD4'
  },
  {
    id: 'madd-munfasil',
    name: 'Madd Munfasil',
    arabicName: 'مَدّ مُنْفَصِل',
    category: 'madd',
    definition: 'Permissible extended elongation (2-5 counts) when a Madd letter at the end of one word is followed by Hamza at the start of the next word.',
    letters: ['ء'],
    howTo: 'Stretch the vowel for 2-5 counts depending on the recitation style. This Madd is permissible, meaning there is flexibility.',
    examples: [
      { arabic: 'بِمَا أُنْزِلَ', surah: 'Al-Baqarah', ayah: 4, explanation: 'Alif at end of word, Hamza starts next word' },
      { arabic: 'قَالُوا آمَنَّا', surah: 'Al-Baqarah', ayah: 14, explanation: 'Waw at end of word, Alif-Hamza starts next' },
      { arabic: 'فِي أَنْفُسِهِمْ', surah: 'Al-Baqarah', ayah: 235, explanation: 'Ya at end of word, Hamza starts next word' }
    ],
    tips: 'Munfasil means "separated" - the Madd and Hamza are in different words. Hafs \'an Asim typically reads this as 4-5 counts.',
    color: '#00BCD4'
  },
  {
    id: 'madd-arid',
    name: 'Madd \'Arid lil-Sukoon',
    arabicName: 'مَدّ عَارِض لِلسُّكُون',
    category: 'madd',
    definition: 'Extended elongation (2, 4, or 6 counts) when stopping on a word that has a Madd letter before the last letter.',
    letters: [],
    howTo: 'When you stop on a word and the letter before last has a Madd, you may extend for 2, 4, or 6 counts. All three lengths are acceptable.',
    examples: [
      { arabic: 'الْعَالَمِينْ', surah: 'Al-Fatiha', ayah: 2, explanation: 'When stopping, Ya becomes Madd - extend 2, 4, or 6' },
      { arabic: 'نَسْتَعِينْ', surah: 'Al-Fatiha', ayah: 5, explanation: 'When stopping, Ya becomes Madd' },
      { arabic: 'الرَّحِيمْ', surah: 'Al-Fatiha', ayah: 3, explanation: 'When stopping, Ya becomes Madd' }
    ],
    tips: '\'Arid means "temporary" - the sukoon only appears when stopping. Be consistent with your chosen length throughout recitation.',
    color: '#00BCD4'
  },
  {
    id: 'madd-lazim',
    name: 'Madd Lazim',
    arabicName: 'مَدّ لَازِم',
    category: 'madd',
    definition: 'Obligatory elongation of 6 counts when a Madd letter is followed by a sukoon or shaddah in the same word.',
    letters: [],
    howTo: 'Stretch for exactly 6 counts. This is obligatory and must always be 6 counts - no more, no less.',
    examples: [
      { arabic: 'الْحَاقَّةُ', surah: 'Al-Haqqah', ayah: 1, explanation: 'Alif followed by shaddah - must be 6 counts' },
      { arabic: 'الضَّالِّينَ', surah: 'Al-Fatiha', ayah: 7, explanation: 'Alif followed by shaddah on Lam - 6 counts' },
      { arabic: 'آلْآنَ', surah: 'Yunus', ayah: 51, explanation: 'Madd followed by sukoon - 6 counts' }
    ],
    tips: 'Lazim means "necessary/obligatory". This is the longest Madd and must always be 6 counts. Often found in the opening letters of surahs.',
    color: '#00BCD4'
  },

  // Lam Rules
  {
    id: 'lam-shamsiyyah',
    name: 'Lam Shamsiyyah',
    arabicName: 'لام شَمْسِيَّة',
    category: 'lam',
    definition: 'The Lam of "Al" (ال) is silent and merges into the following "sun letter".',
    letters: ['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن'],
    howTo: 'Do not pronounce the Lam. Instead, emphasize the following letter with shaddah. The word starts with the sound of the sun letter.',
    examples: [
      { arabic: 'الشَّمْس', surah: 'Ash-Shams', ayah: 1, explanation: 'Lam is silent, Sheen is emphasized - "ash-shams"' },
      { arabic: 'النَّاس', surah: 'An-Nas', ayah: 1, explanation: 'Lam is silent, Noon is emphasized - "an-naas"' },
      { arabic: 'الرَّحْمَن', surah: 'Al-Fatiha', ayah: 3, explanation: 'Lam is silent, Ra is emphasized - "ar-Rahman"' },
      { arabic: 'الصَّلَاة', surah: 'Al-Baqarah', ayah: 3, explanation: 'Lam is silent, Sad is emphasized - "as-salah"' }
    ],
    tips: 'Called "sun letters" because الشَّمْس (the sun) demonstrates this rule. The letter after Lam will have shaddah in the Mushaf.',
    color: '#FFC107'
  },
  {
    id: 'lam-qamariyyah',
    name: 'Lam Qamariyyah',
    arabicName: 'لام قَمَرِيَّة',
    category: 'lam',
    definition: 'The Lam of "Al" (ال) is pronounced clearly before the "moon letters".',
    letters: ['ا', 'ب', 'ج', 'ح', 'خ', 'ع', 'غ', 'ف', 'ق', 'ك', 'م', 'هـ', 'و', 'ي'],
    howTo: 'Pronounce the Lam clearly before moving to the next letter. The "Al" is fully sounded.',
    examples: [
      { arabic: 'الْقَمَر', surah: 'Al-Qamar', ayah: 1, explanation: 'Lam is pronounced - "al-qamar"' },
      { arabic: 'الْكِتَاب', surah: 'Al-Baqarah', ayah: 2, explanation: 'Lam is pronounced - "al-kitaab"' },
      { arabic: 'الْحَمْد', surah: 'Al-Fatiha', ayah: 2, explanation: 'Lam is pronounced - "al-hamd"' },
      { arabic: 'الْمَلِك', surah: 'An-Nas', ayah: 2, explanation: 'Lam is pronounced - "al-malik"' }
    ],
    tips: 'Called "moon letters" because الْقَمَر (the moon) demonstrates this rule. The Lam will have sukoon in the Mushaf.',
    color: '#FFC107'
  },

  // Ra Rules
  {
    id: 'raa-tafkhim',
    name: 'Ra Tafkhim',
    arabicName: 'رَاء تَفْخِيم',
    category: 'raa',
    definition: 'Heavy/thick pronunciation of Ra in specific conditions.',
    letters: ['ر'],
    howTo: 'Raise the back of your tongue toward the soft palate while pronouncing Ra. The sound should be full and heavy.',
    examples: [
      { arabic: 'رَبِّ', surah: 'Al-Fatiha', ayah: 2, explanation: 'Ra with Fatha - always heavy' },
      { arabic: 'رُسُل', surah: 'Al-Baqarah', ayah: 253, explanation: 'Ra with Damma - always heavy' },
      { arabic: 'مِرْصَادًا', surah: 'An-Naba', ayah: 21, explanation: 'Ra with sukoon after Kasra, but followed by heavy letter - heavy' },
      { arabic: 'قَدْرْ', surah: 'Al-Qadr', ayah: 1, explanation: 'Ra with sukoon when stopping, preceded by Fatha - heavy' }
    ],
    tips: 'Ra is heavy when it has Fatha, Damma, or sukoon preceded by Fatha/Damma, or when followed by a heavy letter.',
    color: '#795548'
  },
  {
    id: 'raa-tarqiq',
    name: 'Ra Tarqiq',
    arabicName: 'رَاء تَرْقِيق',
    category: 'raa',
    definition: 'Light/thin pronunciation of Ra in specific conditions.',
    letters: ['ر'],
    howTo: 'Keep your tongue flat and forward. The Ra should sound light and thin, similar to the Spanish "r".',
    examples: [
      { arabic: 'رِجَال', surah: 'An-Nur', ayah: 37, explanation: 'Ra with Kasra - always light' },
      { arabic: 'فِرْعَوْن', surah: 'Al-Baqarah', ayah: 49, explanation: 'Ra with sukoon after Kasra, followed by non-heavy letter - light' },
      { arabic: 'ذِكْرْ', surah: 'Al-Qamar', ayah: 25, explanation: 'Ra with sukoon when stopping, preceded by Kasra - light' },
      { arabic: 'خَيْرْ', surah: 'Al-Baqarah', ayah: 106, explanation: 'Ra at end after Ya Sakinah - light' }
    ],
    tips: 'Ra is light when it has Kasra, or sukoon preceded by Kasra (with conditions), or sukoon after Ya Sakinah.',
    color: '#795548'
  },

  // Other Rules
  {
    id: 'ghunnah',
    name: 'Ghunnah',
    arabicName: 'غُنَّة',
    category: 'other',
    definition: 'A nasal sound that accompanies Noon and Meem, especially when they have shaddah.',
    letters: ['ن', 'م'],
    howTo: 'Produce the sound from your nose while your mouth is in position for the letter. Hold for 2 counts when required.',
    examples: [
      { arabic: 'إِنَّ', surah: 'Al-Baqarah', ayah: 6, explanation: 'Noon with shaddah - ghunnah for 2 counts' },
      { arabic: 'ثُمَّ', surah: 'Al-Baqarah', ayah: 28, explanation: 'Meem with shaddah - ghunnah for 2 counts' },
      { arabic: 'أَمَّنْ', surah: 'An-Naml', ayah: 62, explanation: 'Meem with shaddah - clear ghunnah' }
    ],
    tips: 'Try humming with your mouth closed - that nasal resonance is ghunnah. It should be pleasant and not exaggerated.',
    color: '#607D8B'
  },
  {
    id: 'tafkhim',
    name: 'Tafkhim',
    arabicName: 'تَفْخِيم',
    category: 'other',
    definition: 'Heavy/emphatic pronunciation of the 7 letters that are always heavy.',
    letters: ['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ'],
    howTo: 'Raise the back of your tongue toward the soft palate. The sound should be full, deep, and heavy.',
    examples: [
      { arabic: 'صِرَاط', surah: 'Al-Fatiha', ayah: 6, explanation: 'Sad is always heavy regardless of vowel' },
      { arabic: 'طَيِّب', surah: 'Al-Baqarah', ayah: 267, explanation: 'Ta is always heavy' },
      { arabic: 'قُلْ', surah: 'Al-Ikhlas', ayah: 1, explanation: 'Qaf is always heavy' },
      { arabic: 'ظَلَمَ', surah: 'Al-Baqarah', ayah: 57, explanation: 'Za is always heavy' }
    ],
    tips: 'Remember with خُصَّ ضَغْطٍ قِظ (khuss daghtin qiz). These letters are heavy in all conditions.',
    color: '#607D8B'
  },
  {
    id: 'waqf',
    name: 'Waqf',
    arabicName: 'وَقْف',
    category: 'other',
    definition: 'Rules for stopping at the end of words and verses.',
    letters: [],
    howTo: 'When stopping, apply sukoon to the last letter. If it\'s a Qalqalah letter, add bounce. If preceded by Madd, apply \'Arid elongation.',
    examples: [
      { arabic: 'الرَّحِيمْ', surah: 'Al-Fatiha', ayah: 3, explanation: 'Stop with sukoon on Meem, extend the Ya (Madd \'Arid)' },
      { arabic: 'أَحَدْ', surah: 'Al-Ikhlas', ayah: 1, explanation: 'Stop with Qalqalah on Dal' },
      { arabic: 'الْفَلَقْ', surah: 'Al-Falaq', ayah: 1, explanation: 'Stop with Qalqalah on Qaf' }
    ],
    tips: 'Practice stopping at different places to master the various stopping rules. Pay attention to Waqf signs in the Mushaf.',
    color: '#607D8B'
  }
];

export const tajweedCategories = [
  { id: 'noon-sakinah', name: 'Noon Sakinah & Tanween', arabicName: 'نُون سَاكِنَة وَتَنْوِين', description: 'Rules for Noon with sukoon and Tanween marks' },
  { id: 'meem-sakinah', name: 'Meem Sakinah', arabicName: 'مِيم سَاكِنَة', description: 'Rules for Meem with sukoon' },
  { id: 'qalqalah', name: 'Qalqalah', arabicName: 'قَلْقَلَة', description: 'Bouncing/echoing sounds' },
  { id: 'madd', name: 'Madd', arabicName: 'مَدّ', description: 'Elongation rules' },
  { id: 'lam', name: 'Lam Al-Ta\'rif', arabicName: 'لَام التَّعْرِيف', description: 'Rules for the definite article' },
  { id: 'raa', name: 'Ra Rules', arabicName: 'أَحْكَام الرَّاء', description: 'Heavy and light Ra' },
  { id: 'other', name: 'Other Rules', arabicName: 'أَحْكَام أُخْرَى', description: 'Additional Tajweed rules' }
];
