export interface PrayerStep {
  id: string;
  name: string;
  arabicName: string;
  description: string;
  detailedDescription: string;
  arabic: string;
  transliteration: string;
  translation: string;
  movement: 'standing' | 'bowing' | 'prostrating' | 'sitting' | 'rising' | 'transition-bow' | 'transition-prostrate' | 'transition-sit' | 'turn-right' | 'turn-left';
  movementDescription: string;
  bodyPosition: {
    head: string;
    hands: string;
    back: string;
    legs: string;
    gaze: string;
  };
  spiritualSignificance: string;
  commonMistakes?: string[] | undefined;
  tips?: string[] | undefined;
  isRequired: boolean;
  repetitions?: number | undefined;
}

export interface PrayerType {
  id: string;
  name: string;
  arabicName: string;
  rakaat: number;
  fardRakaat: number;
  sunnahBefore?: number | undefined;
  sunnahAfter?: number | undefined;
  time: string;
  description: string;
}

export const prayerTypes: PrayerType[] = [
  {
    id: 'fajr',
    name: 'Fajr',
    arabicName: 'صَلَاةُ الفَجْر',
    rakaat: 2,
    fardRakaat: 2,
    sunnahBefore: 2,
    time: 'Dawn',
    description: 'The dawn prayer, performed before sunrise',
  },
  {
    id: 'dhuhr',
    name: 'Dhuhr',
    arabicName: 'صَلَاةُ الظُّهْر',
    rakaat: 4,
    fardRakaat: 4,
    sunnahBefore: 4,
    sunnahAfter: 2,
    time: 'Midday',
    description: 'The noon prayer, performed after the sun passes its zenith',
  },
  {
    id: 'asr',
    name: 'Asr',
    arabicName: 'صَلَاةُ العَصْر',
    rakaat: 4,
    fardRakaat: 4,
    sunnahBefore: 4,
    time: 'Afternoon',
    description: 'The afternoon prayer, performed in the late afternoon',
  },
  {
    id: 'maghrib',
    name: 'Maghrib',
    arabicName: 'صَلَاةُ المَغْرِب',
    rakaat: 3,
    fardRakaat: 3,
    sunnahAfter: 2,
    time: 'Sunset',
    description: 'The sunset prayer, performed just after sunset',
  },
  {
    id: 'isha',
    name: 'Isha',
    arabicName: 'صَلَاةُ العِشَاء',
    rakaat: 4,
    fardRakaat: 4,
    sunnahBefore: 4,
    sunnahAfter: 2,
    time: 'Night',
    description: 'The night prayer, performed after twilight has disappeared',
  },
];

// Steps within a single rakaat
export const rakaatSteps: PrayerStep[] = [
  {
    id: 'qiyam',
    name: 'Qiyam (Standing)',
    arabicName: 'القِيَام',
    description: 'Stand facing the Qibla with intention',
    detailedDescription: 'Qiyam is the foundational position of prayer, representing the servant standing humbly before their Lord. Before beginning, make your intention (niyyah) in your heart for the specific prayer you are about to perform. Face the Qibla (direction of the Kaaba in Mecca) with full concentration and humility.',
    arabic: '',
    transliteration: '',
    translation: 'Stand upright facing the direction of Mecca',
    movement: 'standing',
    movementDescription: 'Stand straight with feet shoulder-width apart, facing the Qibla. Your weight should be evenly distributed on both feet.',
    bodyPosition: {
      head: 'Held straight, neither tilted nor bent',
      hands: 'Hanging naturally at your sides before Takbir',
      back: 'Completely straight and upright',
      legs: 'Straight but not locked, feet shoulder-width apart pointing towards Qibla',
      gaze: 'Looking down at the place of prostration',
    },
    spiritualSignificance: 'Standing before Allah represents the Day of Judgment when all will stand before their Creator. It symbolizes readiness to worship and complete submission.',
    commonMistakes: ['Looking around instead of focusing on prayer spot', 'Slouching or leaning to one side', 'Feet too close together or too far apart'],
    tips: ['Find a quiet spot to help maintain focus', 'Ensure your prayer area is clean', 'Take a moment to calm your mind before starting'],
    isRequired: true,
  },
  {
    id: 'takbir',
    name: 'Takbiratul Ihram',
    arabicName: 'تَكْبِيرَةُ الإِحْرَام',
    description: 'Opening declaration that begins the prayer',
    detailedDescription: 'The Takbiratul Ihram (Opening Takbir) marks the official beginning of the prayer. By saying "Allahu Akbar" (Allah is the Greatest), you enter a sacred state where worldly matters are set aside. This declaration establishes that nothing is greater than Allah, and from this moment until the end of the prayer, you are in direct communication with your Lord.',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    movement: 'standing',
    movementDescription: 'Raise both hands with palms facing the Qibla, fingers spread naturally, thumbs near earlobes. Then place right hand over left hand on your chest.',
    bodyPosition: {
      head: 'Straight, gaze lowered to place of prostration',
      hands: 'Raised to ear level with palms forward, then placed on chest (right over left)',
      back: 'Straight and upright throughout the movement',
      legs: 'Remain still and firm',
      gaze: 'Fixed on the spot where you will prostrate',
    },
    spiritualSignificance: 'Raising the hands symbolizes throwing the world behind you and entering a sacred state devoted entirely to Allah. The phrase affirms Allah\'s supreme greatness over everything.',
    commonMistakes: ['Rushing through the takbir', 'Not raising hands high enough', 'Saying takbir before fully raising hands', 'Placing hands below chest level'],
    tips: ['Say "Allahu Akbar" clearly and with conviction', 'Feel the transition from worldly affairs to worship', 'Keep movements smooth and unhurried'],
    isRequired: true,
  },
  {
    id: 'thana',
    name: 'Opening Supplication',
    arabicName: 'دُعَاءُ الاِسْتِفْتَاح',
    description: 'Opening praise recited only in the first rakaat',
    detailedDescription: 'The Opening Supplication (Thana or Dua al-Istiftah) is a beautiful prayer of praise recited quietly after the opening Takbir in the first rakaat only. It glorifies Allah and acknowledges His perfect attributes. While not obligatory (Sunnah), it is highly recommended as it helps establish the spiritual atmosphere for the rest of the prayer.',
    arabic: 'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَىٰ جَدُّكَ، وَلَا إِلَٰهَ غَيْرُكَ',
    transliteration: "Subhanaka Allahumma wa bihamdika, wa tabarakasmuka, wa ta'ala jadduka, wa la ilaha ghayruk",
    translation: 'Glory be to You, O Allah, and praise. Blessed is Your name and exalted is Your majesty. There is no god but You.',
    movement: 'standing',
    movementDescription: 'Remain standing with hands placed on chest, right hand over left. Recite quietly to yourself.',
    bodyPosition: {
      head: 'Straight with lowered gaze',
      hands: 'Right hand placed over left hand on the chest',
      back: 'Straight and still',
      legs: 'Standing firm, weight evenly distributed',
      gaze: 'Looking at the place of prostration',
    },
    spiritualSignificance: 'This supplication prepares the heart for reciting the Quran by first acknowledging Allah\'s perfection and glory. It transitions the worshipper from the opening takbir into the recitation of Al-Fatiha.',
    tips: ['Memorize this dua and recite it in every prayer', 'Recite slowly and reflect on the meaning', 'This is only recited in the first rakaat'],
    isRequired: false,
  },
  {
    id: 'fatiha',
    name: 'Surah Al-Fatiha',
    arabicName: 'سُورَةُ الفَاتِحَة',
    description: 'The Opening chapter - the greatest surah in the Quran',
    detailedDescription: 'Surah Al-Fatiha is the greatest chapter of the Quran and is an essential pillar of every rakaat. The Prophet ﷺ said: "There is no prayer for the one who does not recite the Opening of the Book (Al-Fatiha)." This surah is a comprehensive prayer that covers praise of Allah, acknowledgment of the Day of Judgment, a declaration of worship, and a supplication for guidance. It is a conversation between the servant and Allah.',
    arabic: `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ
الرَّحْمَٰنِ الرَّحِيمِ
مَالِكِ يَوْمِ الدِّينِ
إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ
اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ
صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ
آمِين`,
    transliteration: `Bismillahir-Rahmanir-Rahim
Alhamdu lillahi Rabbil 'alamin
Ar-Rahmanir-Rahim
Maliki yawmid-Din
Iyyaka na'budu wa iyyaka nasta'in
Ihdinas-siratal-mustaqim
Siratal-ladhina an'amta 'alayhim ghayril-maghdubi 'alayhim wa lad-dallin
Ameen`,
    translation: `In the name of Allah, the Most Gracious, the Most Merciful
All praise is due to Allah, Lord of the worlds
The Most Gracious, the Most Merciful
Master of the Day of Judgment
You alone we worship, and You alone we ask for help
Guide us on the Straight Path
The path of those who have received Your grace; not of those who have brought down wrath, nor of those who have gone astray
Amen`,
    movement: 'standing',
    movementDescription: 'Remain standing with hands on chest. Recite clearly, pausing briefly at the end of each verse.',
    bodyPosition: {
      head: 'Straight, maintaining lowered gaze',
      hands: 'Right hand over left hand on the chest',
      back: 'Upright and still',
      legs: 'Firm standing position',
      gaze: 'Fixed on the place of prostration',
    },
    spiritualSignificance: 'Al-Fatiha is called "The Mother of the Quran" and "The Seven Oft-Repeated Verses." In a Hadith Qudsi, Allah says He has divided this prayer between Himself and His servant. When you recite each verse, Allah responds to you.',
    commonMistakes: ['Rushing through the recitation', 'Not pronouncing letters correctly', 'Forgetting to say "Ameen" at the end', 'Not pausing between verses'],
    tips: ['Learn proper tajweed (pronunciation rules)', 'Recite each verse clearly with pauses', 'Reflect on the meaning as you recite', 'Say "Ameen" after finishing'],
    isRequired: true,
  },
  {
    id: 'additional-surah',
    name: 'Additional Surah',
    arabicName: 'سُورَة إِضَافِيَّة',
    description: 'Recite any surah after Al-Fatiha (first 2 rakaat)',
    detailedDescription: 'After Al-Fatiha in the first two rakaat, it is Sunnah to recite an additional surah or some verses from the Quran. Surah Al-Ikhlas (The Purity) is shown here as an example - it is one of the most beloved surahs and reciting it is equivalent to reciting one-third of the Quran in reward. You may recite any surah you have memorized.',
    arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
    transliteration: "Qul huwa Allahu ahad, Allahus-samad, Lam yalid wa lam yulad, Wa lam yakun lahu kufuwan ahad",
    translation: 'Say: He is Allah, the One. Allah, the Eternal, Absolute. He begets not, nor was He begotten. And there is none comparable to Him.',
    movement: 'standing',
    movementDescription: 'Continue standing with hands on chest. Recite the additional surah clearly after completing Al-Fatiha.',
    bodyPosition: {
      head: 'Straight with lowered gaze',
      hands: 'Right hand over left on the chest',
      back: 'Upright and motionless',
      legs: 'Standing firm',
      gaze: 'Looking at the prostration spot',
    },
    spiritualSignificance: 'Surah Al-Ikhlas affirms the absolute oneness and uniqueness of Allah. The Prophet ﷺ said that reciting it is equal to one-third of the Quran because it comprehensively describes Allah\'s attributes.',
    tips: ['Start memorizing short surahs from Juz Amma', 'You can recite different surahs in each rakaat', 'Longer surahs in the first rakaat, shorter in the second is recommended'],
    isRequired: false,
  },
  {
    id: 'ruku-takbir',
    name: 'Takbir for Ruku',
    arabicName: 'تَكْبِيرَة الرُّكُوع',
    description: 'Say Allahu Akbar while transitioning to bow',
    detailedDescription: 'This transitional takbir accompanies your movement from standing to bowing. Say "Allahu Akbar" as you begin to bend forward, completing the phrase as you reach the bowing position. The takbir serves as a reminder that Allah is greater than all else, even as you humble yourself in bowing.',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    movement: 'transition-bow',
    movementDescription: 'Begin saying Allahu Akbar while bending forward. Lower your torso until your back is parallel to the ground, placing your hands firmly on your knees.',
    bodyPosition: {
      head: 'In line with your back, not raised or lowered',
      hands: 'Moving from chest down to grasp knees',
      back: 'Bending forward, becoming parallel to the ground',
      legs: 'Straight but not locked at the knees',
      gaze: 'Transitioning to look at the spot between your feet',
    },
    spiritualSignificance: 'The transition to bowing represents humbling yourself before Allah. Each takbir reinforces that Allah\'s greatness surpasses all worldly concerns.',
    commonMistakes: ['Saying takbir before starting to move', 'Bending knees while going into ruku', 'Rushing the transition'],
    tips: ['Synchronize the takbir with your movement', 'Move smoothly and with dignity', 'Keep your back straight as you bend'],
    isRequired: true,
  },
  {
    id: 'ruku',
    name: 'Ruku (Bowing)',
    arabicName: 'الرُّكُوع',
    description: 'Bowing position glorifying Allah\'s greatness',
    detailedDescription: 'Ruku is a pillar of the prayer where you bow in humility before Allah, glorifying His greatness. Your back should be flat like a table, forming a 90-degree angle with your legs. In this position, you recite "Subhana Rabbiyal-Adhim" (Glory be to my Lord, the Most Great) at least once, but preferably three times. This is a moment of deep reverence.',
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    transliteration: 'Subhana Rabbiyal-Adhim',
    translation: 'Glory be to my Lord, the Most Great',
    movement: 'bowing',
    movementDescription: 'Maintain the bowing position with your back flat and parallel to the ground. Grasp your knees firmly with fingers spread. Recite the dhikr 3 times.',
    bodyPosition: {
      head: 'Aligned with spine, neither raised nor lowered excessively',
      hands: 'Firmly grasping the knees with fingers spread around the kneecaps',
      back: 'Flat and parallel to the ground like a table top',
      legs: 'Straight, supporting the bow, knees not bent',
      gaze: 'Looking at the spot between your feet',
    },
    spiritualSignificance: 'Bowing represents submission to Allah\'s greatness and majesty. By lowering your head and upper body, you acknowledge that Allah is above all creation in His attributes and power.',
    commonMistakes: ['Back not flat - either arched or hunched', 'Head raised looking forward', 'Knees bent during ruku', 'Fingers not spread on knees', 'Rushing through the dhikr'],
    tips: ['Imagine a glass of water on your back - it should not spill', 'Take your time in ruku - it\'s a pillar of prayer', 'Feel the stretch in your back and the humility in your heart'],
    isRequired: true,
    repetitions: 3,
  },
  {
    id: 'rise-from-ruku',
    name: 'Rising from Ruku',
    arabicName: 'الرَّفْع مِنَ الرُّكُوع',
    description: 'Rising while praising Allah who hears all praise',
    detailedDescription: 'After completing the bowing position, rise back to standing while saying "Sami\'Allahu liman hamidah" (Allah hears those who praise Him). This phrase is a reminder that Allah hears every word of praise from His servants. The Imam says this phrase, and the followers respond with "Rabbana wa lakal-hamd."',
    arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ',
    transliteration: "Sami'Allahu liman hamidah",
    translation: 'Allah hears those who praise Him',
    movement: 'rising',
    movementDescription: 'Rise from the bowing position to stand fully upright. Begin saying the phrase as you start rising, completing it as you become fully erect.',
    bodyPosition: {
      head: 'Rising with the body, becoming upright',
      hands: 'Releasing from knees, returning to sides or chest',
      back: 'Straightening up to full standing position',
      legs: 'Supporting the rise, becoming straight',
      gaze: 'Returning to look at the place of prostration',
    },
    spiritualSignificance: 'This phrase affirms that Allah hears all praise directed to Him. It\'s a comforting reminder that your worship and gratitude do not go unheard.',
    commonMistakes: ['Saying the phrase before starting to rise', 'Not standing fully upright', 'Rushing through without proper standing'],
    tips: ['Synchronize speech with movement', 'Stand completely straight before the next movement', 'This brief standing is called Qawmah and is a pillar of prayer'],
    isRequired: true,
  },
  {
    id: 'qawmah',
    name: 'Qawmah (Standing after Ruku)',
    arabicName: 'القَوْمَة',
    description: 'Brief standing after bowing with praise',
    detailedDescription: 'Qawmah is the brief standing position after rising from ruku. In this position, you respond with "Rabbana wa lakal-hamd" (Our Lord, to You is all praise). This is a pillar of prayer and should not be rushed. Stand fully upright and allow a moment of stillness before proceeding to prostration.',
    arabic: 'رَبَّنَا وَلَكَ الْحَمْدُ',
    transliteration: 'Rabbana wa lakal-hamd',
    translation: 'Our Lord, to You is all praise',
    movement: 'standing',
    movementDescription: 'Stand completely straight with arms at sides or hands on chest. Remain still for a moment, reciting the response.',
    bodyPosition: {
      head: 'Upright, gaze lowered',
      hands: 'At sides or placed on chest (scholars differ)',
      back: 'Completely straight and erect',
      legs: 'Standing firm and still',
      gaze: 'Looking at the place where you will prostrate',
    },
    spiritualSignificance: 'This moment of stillness between bowing and prostration allows you to transition mindfully. The praise acknowledges that all thanks and gratitude belong to Allah alone.',
    commonMistakes: ['Not standing fully upright', 'Skipping this position and going directly to sujud', 'Not pausing at all in this position'],
    tips: ['Stand until every bone settles in its place', 'This standing is as important as ruku and sujud', 'Use this moment to prepare your heart for prostration'],
    isRequired: true,
  },
  {
    id: 'sujud-takbir',
    name: 'Takbir for Sujud',
    arabicName: 'تَكْبِيرَة السُّجُود',
    description: 'Say Allahu Akbar while going down to prostrate',
    detailedDescription: 'This takbir accompanies your descent into prostration (sujud), the most honorable position in prayer. Say "Allahu Akbar" as you begin lowering yourself. The proper sequence is: knees first, then hands, then forehead and nose. However, some scholars permit hands first if needed for support.',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    movement: 'transition-prostrate',
    movementDescription: 'Lower yourself to the ground saying Allahu Akbar. Place knees down first, then hands, then forehead and nose touch the ground together.',
    bodyPosition: {
      head: 'Lowering towards the ground',
      hands: 'Moving to support the descent, then placed on ground',
      back: 'Curving downward as you descend',
      legs: 'Knees bending and touching the ground first',
      gaze: 'Following the movement down',
    },
    spiritualSignificance: 'The descent into prostration represents the journey from standing before Allah to the closest point a servant can be to their Lord. The takbir reminds us of Allah\'s greatness as we humble ourselves completely.',
    commonMistakes: ['Saying takbir after reaching the ground', 'Placing hands before knees (disputed)', 'Dropping down too quickly'],
    tips: ['Lower yourself with control and dignity', 'The takbir should span the entire descent', 'Prepare mentally for the most intimate moment of prayer'],
    isRequired: true,
  },
  {
    id: 'sujud-1',
    name: 'First Sujud (Prostration)',
    arabicName: 'السَّجْدَة الأُولَى',
    description: 'First prostration - closest position to Allah',
    detailedDescription: 'Sujud (prostration) is the noblest position in prayer and the closest a servant can be to Allah. The Prophet ﷺ said: "The closest a servant is to his Lord is when he is prostrating, so increase your supplications in it." Seven body parts must touch the ground: forehead with nose, both palms, both knees, and the toes of both feet. Recite "Subhana Rabbiyal-A\'la" at least once, preferably three times.',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَىٰ',
    transliteration: "Subhana Rabbiyal-A'la",
    translation: 'Glory be to my Lord, the Most High',
    movement: 'prostrating',
    movementDescription: 'Seven body parts touch the ground: forehead (with nose), both palms flat on ground beside head, both knees, and toes of both feet pointing toward Qibla. Recite 3 times.',
    bodyPosition: {
      head: 'Forehead and nose both touching the ground firmly',
      hands: 'Palms flat on the ground, level with shoulders or ears, fingers together pointing toward Qibla',
      back: 'Raised from the ground, not lying flat',
      legs: 'Knees on ground, thighs raised, toes tucked pointing toward Qibla',
      gaze: 'Eyes looking at where nose touches the ground',
    },
    spiritualSignificance: 'Prostration is the ultimate act of humility and submission. You place the most honored part of your body (your face) on the ground, acknowledging that Allah alone deserves all worship. This is when Allah is closest to you.',
    commonMistakes: ['Forearms resting on the ground (like a dog)', 'Forehead not firmly touching the ground', 'Toes not pointing toward Qibla', 'Back flat instead of raised', 'Elbows touching the ground'],
    tips: ['Keep elbows raised off the ground', 'Make abundant dua in this position', 'Feel the closeness to Allah in this humble posture', 'Leave space between your stomach and thighs'],
    isRequired: true,
    repetitions: 3,
  },
  {
    id: 'jalsa-takbir',
    name: 'Rising to Sit',
    arabicName: 'الجُلُوس',
    description: 'Say Allahu Akbar while rising to sit between prostrations',
    detailedDescription: 'After completing the first prostration, rise to a sitting position while saying "Allahu Akbar." This sitting between the two prostrations (Jalsa) is a pillar of prayer. The movement should be calm and controlled, transitioning from full prostration to the sitting position.',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    movement: 'transition-sit',
    movementDescription: 'Rise from prostration saying Allahu Akbar. Sit back on your left foot with your right foot upright (toes pointing toward Qibla).',
    bodyPosition: {
      head: 'Rising from ground to upright sitting position',
      hands: 'Pushing up from ground, then placed on thighs',
      back: 'Straightening to upright sitting',
      legs: 'Left foot under you (sitting on it), right foot upright with toes toward Qibla',
      gaze: 'Rising, then looking at your lap',
    },
    spiritualSignificance: 'This transition allows for a moment of reflection and supplication between the two prostrations. Each movement in prayer is deliberate and meaningful.',
    tips: ['Rise with control, not hurriedly', 'Sit firmly before beginning the supplication', 'The sitting should be restful but not prolonged'],
    isRequired: true,
  },
  {
    id: 'jalsa',
    name: 'Jalsa (Sitting Between Prostrations)',
    arabicName: 'الجَلْسَة بَيْنَ السَّجْدَتَيْن',
    description: 'Sitting between two prostrations asking for forgiveness',
    detailedDescription: 'Jalsa is the brief sitting between the two prostrations. In this position, you ask Allah for forgiveness by saying "Rabbighfir li" (My Lord, forgive me). This simple yet powerful supplication acknowledges human imperfection and seeks Allah\'s mercy. Some scholars recommend saying it twice or adding other supplications.',
    arabic: 'رَبِّ اغْفِرْ لِي',
    transliteration: 'Rabbighfir li',
    translation: 'My Lord, forgive me',
    movement: 'sitting',
    movementDescription: 'Sit with your left foot under you and right foot upright. Place your hands on your thighs near the knees. Remain still and recite the supplication.',
    bodyPosition: {
      head: 'Upright, looking toward your lap',
      hands: 'Placed on thighs with fingers spread, near the knees',
      back: 'Straight and upright',
      legs: 'Sitting on left foot (tucked under), right foot upright with toes pointing toward Qibla',
      gaze: 'Looking at your lap or hands',
    },
    spiritualSignificance: 'This moment of seeking forgiveness between two prostrations reminds us of our constant need for Allah\'s mercy. It is a pillar of the prayer and should not be rushed.',
    commonMistakes: ['Not sitting fully - just touching and rising', 'Rushing through without proper supplication', 'Incorrect foot position'],
    tips: ['Sit until every bone settles', 'You may repeat "Rabbighfir li" twice', 'Feel the sincerity in asking for forgiveness'],
    isRequired: true,
  },
  {
    id: 'sujud-2-takbir',
    name: 'Takbir for Second Sujud',
    arabicName: 'تَكْبِيرَة السَّجْدَة الثَّانِيَة',
    description: 'Say Allahu Akbar while going to second prostration',
    detailedDescription: 'After the sitting between prostrations, return to prostration for the second sujud while saying "Allahu Akbar." This second prostration completes the cycle of the two prostrations required in each rakaat. The movement and position are identical to the first prostration.',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
    movement: 'transition-prostrate',
    movementDescription: 'From sitting, lower yourself back to prostration while saying Allahu Akbar. The movement mirrors going into the first prostration.',
    bodyPosition: {
      head: 'Lowering to touch forehead and nose to ground',
      hands: 'Moving forward to support descent and rest on ground',
      back: 'Curving as you descend',
      legs: 'Transitioning from sitting to prostration position',
      gaze: 'Following movement to ground',
    },
    spiritualSignificance: 'The repetition of prostration emphasizes the importance of this position. Each prostration is an opportunity to draw closer to Allah.',
    tips: ['Maintain the same form as the first prostration', 'Don\'t rush - give each prostration its full right', 'Continue to make dua in this blessed position'],
    isRequired: true,
  },
  {
    id: 'sujud-2',
    name: 'Second Sujud (Prostration)',
    arabicName: 'السَّجْدَة الثَّانِيَة',
    description: 'Second prostration completing the prostration cycle',
    detailedDescription: 'The second prostration is identical to the first in form and recitation. It completes the cycle of two prostrations required in each rakaat. Again, recite "Subhana Rabbiyal-A\'la" at least once, preferably three times. This prostration carries the same immense virtue as the first - the closest position to Allah.',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَىٰ',
    transliteration: "Subhana Rabbiyal-A'la",
    translation: 'Glory be to my Lord, the Most High',
    movement: 'prostrating',
    movementDescription: 'Identical to first sujud: seven body parts on ground (forehead with nose, both palms, both knees, toes of both feet). Recite 3 times.',
    bodyPosition: {
      head: 'Forehead and nose firmly on the ground',
      hands: 'Palms flat beside head, fingers together toward Qibla',
      back: 'Raised, not flat on ground',
      legs: 'Knees on ground, toes tucked pointing toward Qibla',
      gaze: 'At the point where nose touches ground',
    },
    spiritualSignificance: 'The second prostration reinforces the humility and submission shown in the first. It is another precious opportunity to be close to Allah and make supplication.',
    commonMistakes: ['Rushing compared to first prostration', 'Less attention to proper form', 'Forgetting to make dua'],
    tips: ['Give equal attention to both prostrations', 'This is still a moment of ultimate closeness to Allah', 'After this, you will either stand for next rakaat or sit for tashahhud'],
    isRequired: true,
    repetitions: 3,
  },
];

// Tashahhud - recited when sitting after 2nd and last rakaat
export const tashahhudStep: PrayerStep = {
  id: 'tashahhud',
  name: 'Tashahhud',
  arabicName: 'التَّشَهُّد',
  description: 'Testimony of faith while sitting',
  detailedDescription: 'The Tashahhud (Testimony) is recited in the sitting position after the 2nd rakaat and in the final sitting. It is a comprehensive declaration that includes greetings to Allah, salutations upon the Prophet ﷺ, and the testimony of faith (Shahada). During the Shahada portion, raise your right index finger and point it, as this is a Sunnah that wards off shaitan.',
  arabic: `التَّحِيَّاتُ لِلَّهِ، وَالصَّلَوَاتُ، وَالطَّيِّبَاتُ
السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
السَّلَامُ عَلَيْنَا وَعَلَىٰ عِبَادِ اللَّهِ الصَّالِحِينَ
أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ`,
  transliteration: `At-tahiyyatu lillahi, was-salawatu, wat-tayyibat
As-salamu 'alayka ayyuhan-Nabiyyu wa rahmatullahi wa barakatuh
As-salamu 'alayna wa 'ala 'ibadillahis-salihin
Ash-hadu an la ilaha illallah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh`,
  translation: `All greetings, prayers, and good things are for Allah
Peace be upon you, O Prophet, and the mercy of Allah and His blessings
Peace be upon us and upon the righteous servants of Allah
I bear witness that there is no god but Allah, and I bear witness that Muhammad is His servant and messenger`,
  movement: 'sitting',
  movementDescription: 'Sit with left foot under you, right foot upright with toes pointing toward Qibla. During the Shahada, raise your right index finger and point it.',
  bodyPosition: {
    head: 'Upright, gaze toward the pointing finger',
    hands: 'Right hand on right thigh with index finger raised during Shahada; left hand flat on left thigh',
    back: 'Straight and upright',
    legs: 'Sitting on left foot, right foot upright with toes toward Qibla',
    gaze: 'Looking at the raised index finger during Shahada',
  },
  spiritualSignificance: 'The Tashahhud contains words that the Prophet ﷺ exchanged with Allah during the Night Journey (Isra and Mi\'raj). It connects the worshipper to this blessed conversation and reaffirms the core beliefs of Islam.',
  commonMistakes: ['Not raising the finger during Shahada', 'Moving the finger excessively', 'Looking around instead of at the finger', 'Sitting incorrectly'],
  tips: ['Raise finger at "Ash-hadu an la ilaha illallah"', 'Keep the finger still or move it slightly (scholars differ)', 'This sitting position is called "Iftirash"'],
  isRequired: true,
};

// Salawat Ibrahim - recited in final sitting
export const salawatStep: PrayerStep = {
  id: 'salawat',
  name: 'Salawat Ibrahim',
  arabicName: 'الصَّلَاة الإِبْرَاهِيمِيَّة',
  description: 'Blessings upon the Prophet Muhammad ﷺ',
  detailedDescription: 'The Salawat Ibrahimiyyah (Abrahamic Blessings) is recited only in the final sitting after the Tashahhud. It is a prayer asking Allah to send blessings upon Prophet Muhammad ﷺ and his family, just as He blessed Prophet Ibrahim (Abraham) and his family. This prayer is an obligation in the final sitting according to some scholars and highly emphasized by all.',
  arabic: `اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ
اللَّهُمَّ بَارِكْ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ`,
  transliteration: `Allahumma salli 'ala Muhammadin wa 'ala ali Muhammad, kama sallayta 'ala Ibrahima wa 'ala ali Ibrahim
Allahumma barik 'ala Muhammadin wa 'ala ali Muhammad, kama barakta 'ala Ibrahima wa 'ala ali Ibrahim`,
  translation: `O Allah, send blessings upon Muhammad and upon the family of Muhammad, as You sent blessings upon Ibrahim and the family of Ibrahim.
O Allah, bless Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim.`,
  movement: 'sitting',
  movementDescription: 'Remain in sitting position (Tawarruk for final sitting - left foot under right leg, sitting on the ground). Hands remain on thighs.',
  bodyPosition: {
    head: 'Upright, gaze lowered',
    hands: 'Placed on thighs, may keep right index finger raised or lowered',
    back: 'Straight',
    legs: 'In Tawarruk position: left foot under right shin, sitting on the ground directly, right foot upright',
    gaze: 'Looking at lap or hands',
  },
  spiritualSignificance: 'Sending blessings upon the Prophet ﷺ is one of the most beloved deeds to Allah. The Prophet said: "Whoever sends blessings upon me once, Allah will send blessings upon him ten times."',
  tips: ['The final sitting uses Tawarruk position (different from earlier sitting)', 'Take your time with this beautiful prayer', 'You may add personal duas after this before Taslim'],
  isRequired: true,
};

// Taslim - ending the prayer
export const taslimSteps: PrayerStep[] = [
  {
    id: 'taslim-right',
    name: 'Taslim (Right)',
    arabicName: 'التَّسْلِيم يَمِينًا',
    description: 'Ending salutation turning to the right',
    detailedDescription: 'The Taslim (salutation of peace) marks the end of the prayer. Turn your head to the right while saying "As-salamu alaykum wa rahmatullah" (Peace and mercy of Allah be upon you). This salutation is directed to the angels on your right shoulder and to the believers praying beside you.',
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    transliteration: "As-salamu 'alaykum wa rahmatullah",
    translation: 'Peace and mercy of Allah be upon you',
    movement: 'turn-right',
    movementDescription: 'Turn your head to the right until your right cheek is visible from behind. Look over your right shoulder while giving the salutation.',
    bodyPosition: {
      head: 'Turned fully to the right, looking over right shoulder',
      hands: 'Remain on thighs',
      back: 'Still upright, only head turns',
      legs: 'Remain in sitting position',
      gaze: 'Looking over the right shoulder',
    },
    spiritualSignificance: 'The Taslim is a greeting of peace to the angels who record your deeds and to your fellow Muslims. It also marks the transition from the sacred state of prayer back to ordinary life.',
    commonMistakes: ['Not turning head far enough', 'Moving shoulders instead of just head', 'Rushing through the salutation'],
    tips: ['Turn until your cheek can be seen from behind', 'Say the complete phrase clearly', 'This is the official end of the prayer'],
    isRequired: true,
  },
  {
    id: 'taslim-left',
    name: 'Taslim (Left)',
    arabicName: 'التَّسْلِيم شِمَالًا',
    description: 'Ending salutation turning to the left',
    detailedDescription: 'Complete the prayer by turning your head to the left and repeating the salutation. This greets the angels on your left shoulder and the believers on your left side. With this second Taslim, the prayer is complete and you exit the sacred state.',
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    transliteration: "As-salamu 'alaykum wa rahmatullah",
    translation: 'Peace and mercy of Allah be upon you',
    movement: 'turn-left',
    movementDescription: 'Turn your head to the left until your left cheek is visible from behind. Look over your left shoulder while giving the salutation.',
    bodyPosition: {
      head: 'Turned fully to the left, looking over left shoulder',
      hands: 'Remain on thighs',
      back: 'Still upright, only head turns',
      legs: 'Remain in sitting position',
      gaze: 'Looking over the left shoulder',
    },
    spiritualSignificance: 'The second Taslim completes the prayer. You have now concluded your direct conversation with Allah and spread peace to all around you.',
    tips: ['Same form as right Taslim, just to the left', 'After this, you may make personal dua', 'Recommended to say "Astaghfirullah" three times after prayer'],
    isRequired: true,
  },
];

// Generate full prayer sequence for a given prayer type
export function generatePrayerSequence(prayerType: PrayerType): { step: PrayerStep; rakaatNum: number; label: string }[] {
  const sequence: { step: PrayerStep; rakaatNum: number; label: string }[] = [];
  
  for (let rakaat = 1; rakaat <= prayerType.rakaat; rakaat++) {
    const isFirstRakaat = rakaat === 1;
    const isSecondRakaat = rakaat === 2;
    const isLastRakaat = rakaat === prayerType.rakaat;
    const needsTashahhud = isSecondRakaat || isLastRakaat;
    
    // Add rakaat steps
    rakaatSteps.forEach((step, index) => {
      // Skip opening supplication for non-first rakaat
      if (step.id === 'thana' && !isFirstRakaat) return;
      
      // Skip additional surah for 3rd and 4th rakaat
      if (step.id === 'additional-surah' && rakaat > 2) return;
      
      sequence.push({
        step,
        rakaatNum: rakaat,
        label: `Rakaat ${rakaat}`,
      });
    });
    
    // After second sujud, either stand or sit for tashahhud
    if (needsTashahhud) {
      // Rise to sit for tashahhud
      sequence.push({
        step: {
          id: 'rise-to-sit',
          name: 'Rise to Sitting',
          arabicName: 'الجُلُوس لِلتَّشَهُّد',
          description: 'Sit for Tashahhud after second prostration',
          detailedDescription: 'After the second prostration, rise to sitting position for the Tashahhud. Say "Allahu Akbar" as you transition from prostration to sitting. This sitting is called Iftirash (for first Tashahhud) or Tawarruk (for final sitting).',
          arabic: 'اللَّهُ أَكْبَرُ',
          transliteration: 'Allahu Akbar',
          translation: 'Allah is the Greatest',
          movement: 'transition-sit',
          movementDescription: 'Rise from prostration to sitting position while saying Allahu Akbar.',
          bodyPosition: {
            head: 'Rising to upright position',
            hands: 'Pushing up from ground, then placed on thighs',
            back: 'Straightening to upright sitting',
            legs: 'Transitioning to sitting on left foot',
            gaze: 'Rising to look at lap',
          },
          spiritualSignificance: 'This transition prepares you for the Tashahhud, a pillar of the prayer where you will testify to the oneness of Allah and the prophethood of Muhammad ﷺ.',
          isRequired: true,
        },
        rakaatNum: rakaat,
        label: isLastRakaat ? 'Final Sitting' : 'First Tashahhud',
      });
      
      // Add Tashahhud
      sequence.push({
        step: tashahhudStep,
        rakaatNum: rakaat,
        label: isLastRakaat ? 'Final Sitting' : 'First Tashahhud',
      });
      
      // Add Salawat only in final sitting
      if (isLastRakaat) {
        sequence.push({
          step: salawatStep,
          rakaatNum: rakaat,
          label: 'Final Sitting',
        });
        
        // Add Taslim
        taslimSteps.forEach(step => {
          sequence.push({
            step,
            rakaatNum: rakaat,
            label: 'Ending',
          });
        });
      } else if (!isLastRakaat) {
        // Rise for next rakaat
        sequence.push({
          step: {
            id: 'rise-for-next',
            name: 'Rise for Next Rakaat',
            arabicName: 'القِيَام لِلرَّكْعَة التَّالِيَة',
            description: 'Stand up for the next rakaat',
            detailedDescription: 'After the first Tashahhud in a 3 or 4 rakaat prayer, rise to standing to begin the next rakaat. Say "Allahu Akbar" as you stand up. Push up with your hands and rise smoothly to the standing position.',
            arabic: 'اللَّهُ أَكْبَرُ',
            transliteration: 'Allahu Akbar',
            translation: 'Allah is the Greatest',
            movement: 'rising',
            movementDescription: 'Stand up from sitting position saying Allahu Akbar to begin the next rakaat.',
            bodyPosition: {
              head: 'Rising with body to upright position',
              hands: 'Pushing from thighs/ground to help rise, then placed on chest',
              back: 'Straightening to full standing',
              legs: 'Straightening as you rise',
              gaze: 'Following movement, settling on prostration spot',
            },
            spiritualSignificance: 'Rising to continue the prayer demonstrates commitment to completing the worship properly and devotion to Allah through the remaining rakaat.',
            isRequired: true,
          },
          rakaatNum: rakaat,
          label: `To Rakaat ${rakaat + 1}`,
        });
      }
    } else if (!isLastRakaat) {
      // Rise for next rakaat (after 1st or 3rd rakaat in 4-rakaat prayers)
      sequence.push({
        step: {
          id: 'rise-for-next',
          name: 'Rise for Next Rakaat',
          arabicName: 'القِيَام لِلرَّكْعَة التَّالِيَة',
          description: 'Stand up for the next rakaat',
          detailedDescription: 'After completing the second prostration, rise directly to standing to begin the next rakaat without sitting for Tashahhud. Say "Allahu Akbar" as you stand up.',
          arabic: 'اللَّهُ أَكْبَرُ',
          transliteration: 'Allahu Akbar',
          translation: 'Allah is the Greatest',
          movement: 'rising',
          movementDescription: 'Stand up from prostration saying Allahu Akbar.',
          bodyPosition: {
            head: 'Rising to upright standing position',
            hands: 'Pushing up, then placed on chest',
            back: 'Straightening fully',
            legs: 'Extending to stand',
            gaze: 'Moving to look at prostration spot',
          },
          spiritualSignificance: 'Continuing directly to the next rakaat maintains the flow of prayer and demonstrates steadfastness in worship.',
          isRequired: true,
        },
        rakaatNum: rakaat,
        label: `To Rakaat ${rakaat + 1}`,
      });
    }
  }
  
  return sequence;
}
