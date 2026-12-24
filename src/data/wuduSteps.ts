export interface WuduStep {
  id: number;
  name: string;
  nameArabic: string;
  description: string;
  details: string[];
  sunnah?: boolean | undefined;
  repetitions: number;
}

export const wuduSteps: WuduStep[] = [
  {
    id: 1,
    name: "Intention (Niyyah)",
    nameArabic: "النية",
    description: "Make the intention in your heart to perform wudu for the sake of Allah.",
    details: [
      "The intention is made in the heart, not verbally",
      "Intend to purify yourself for prayer",
      "This is a prerequisite for the validity of wudu"
    ],
    repetitions: 1
  },
  {
    id: 2,
    name: "Say Bismillah",
    nameArabic: "بسم الله",
    description: "Begin by saying 'Bismillah' (In the name of Allah).",
    details: [
      "Say: بِسْمِ اللَّهِ (Bismillah)",
      "This is Sunnah according to most scholars",
      "Some scholars consider it obligatory"
    ],
    sunnah: true,
    repetitions: 1
  },
  {
    id: 3,
    name: "Wash Hands",
    nameArabic: "غسل اليدين",
    description: "Wash both hands up to the wrists three times.",
    details: [
      "Start with the right hand",
      "Wash between the fingers",
      "Ensure water reaches all parts including between fingers",
      "Repeat three times for each hand"
    ],
    sunnah: true,
    repetitions: 3
  },
  {
    id: 4,
    name: "Rinse Mouth",
    nameArabic: "المضمضة",
    description: "Take water into the mouth, swirl it around, and spit it out.",
    details: [
      "Use the right hand to take water",
      "Swirl water thoroughly in the mouth",
      "Spit out the water completely",
      "Repeat three times"
    ],
    repetitions: 3
  },
  {
    id: 5,
    name: "Clean Nose",
    nameArabic: "الاستنشاق والاستنثار",
    description: "Sniff water into the nostrils and blow it out.",
    details: [
      "Use the right hand to sniff water into the nose",
      "Use the left hand to blow water out",
      "Be gentle, don't inhale too deeply",
      "Repeat three times"
    ],
    repetitions: 3
  },
  {
    id: 6,
    name: "Wash Face",
    nameArabic: "غسل الوجه",
    description: "Wash the entire face from hairline to chin and ear to ear.",
    details: [
      "From the hairline to below the chin vertically",
      "From ear to ear horizontally",
      "Ensure water reaches all areas including eyebrows",
      "Run fingers through the beard if you have one",
      "Repeat three times"
    ],
    repetitions: 3
  },
  {
    id: 7,
    name: "Wash Arms",
    nameArabic: "غسل اليدين إلى المرفقين",
    description: "Wash both arms from fingertips to elbows, including the elbows.",
    details: [
      "Start with the right arm",
      "Wash from fingertips to just above the elbow",
      "Ensure water reaches all parts",
      "Then wash the left arm the same way",
      "Repeat three times for each arm"
    ],
    repetitions: 3
  },
  {
    id: 8,
    name: "Wipe Head",
    nameArabic: "مسح الرأس",
    description: "Wipe the head with wet hands from front to back and back to front.",
    details: [
      "Wet your hands",
      "Wipe from the forehead to the back of the head",
      "Then wipe back to the front",
      "This is done only once"
    ],
    repetitions: 1
  },
  {
    id: 9,
    name: "Wipe Ears",
    nameArabic: "مسح الأذنين",
    description: "Wipe the inside and outside of both ears with wet fingers.",
    details: [
      "Use index fingers to wipe inside the ears",
      "Use thumbs to wipe behind the ears",
      "This is done once"
    ],
    repetitions: 1
  },
  {
    id: 10,
    name: "Wash Feet",
    nameArabic: "غسل القدمين",
    description: "Wash both feet up to and including the ankles.",
    details: [
      "Start with the right foot",
      "Wash up to and including the ankles",
      "Use fingers to wash between the toes",
      "Then wash the left foot the same way",
      "Repeat three times for each foot"
    ],
    repetitions: 3
  },
  {
    id: 11,
    name: "Dua After Wudu",
    nameArabic: "الدعاء بعد الوضوء",
    description: "Recite the supplication after completing wudu.",
    details: [
      "أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ",
      "وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
      "I bear witness that there is no god but Allah alone, with no partner",
      "And I bear witness that Muhammad is His servant and Messenger"
    ],
    sunnah: true,
    repetitions: 1
  }
];

export const wuduNullifiers = [
  "Anything that exits from the front or back passages (urine, stool, gas)",
  "Deep sleep or loss of consciousness",
  "Touching private parts directly without a barrier",
  "Eating camel meat (according to some scholars)",
  "Apostasy from Islam"
];
