// The 114 surahs, copied from the website's list.
export type Surah = { number: number; arabic: string; name: string; meaning: string; place: "Makkah" | "Madinah"; ayahs: number };

export const surahs: Surah[] = [
  {
    "number": 1,
    "arabic": "الفاتحة",
    "name": "Al-Fatihah",
    "meaning": "The Opening",
    "place": "Makkah",
    "ayahs": 7
  },
  {
    "number": 2,
    "arabic": "البقرة",
    "name": "Al-Baqarah",
    "meaning": "The Cow",
    "place": "Madinah",
    "ayahs": 286
  },
  {
    "number": 3,
    "arabic": "آل عمران",
    "name": "Ali 'Imran",
    "meaning": "The Family of Imran",
    "place": "Madinah",
    "ayahs": 200
  },
  {
    "number": 4,
    "arabic": "النساء",
    "name": "An-Nisa",
    "meaning": "The Women",
    "place": "Madinah",
    "ayahs": 176
  },
  {
    "number": 5,
    "arabic": "المائدة",
    "name": "Al-Ma'idah",
    "meaning": "The Table Spread",
    "place": "Madinah",
    "ayahs": 120
  },
  {
    "number": 6,
    "arabic": "الأنعام",
    "name": "Al-An'am",
    "meaning": "The Cattle",
    "place": "Makkah",
    "ayahs": 165
  },
  {
    "number": 7,
    "arabic": "الأعراف",
    "name": "Al-A'raf",
    "meaning": "The Heights",
    "place": "Makkah",
    "ayahs": 206
  },
  {
    "number": 8,
    "arabic": "الأنفال",
    "name": "Al-Anfal",
    "meaning": "The Spoils of War",
    "place": "Madinah",
    "ayahs": 75
  },
  {
    "number": 9,
    "arabic": "التوبة",
    "name": "At-Tawbah",
    "meaning": "The Repentance",
    "place": "Madinah",
    "ayahs": 129
  },
  {
    "number": 10,
    "arabic": "يونس",
    "name": "Yunus",
    "meaning": "Jonah",
    "place": "Makkah",
    "ayahs": 109
  },
  {
    "number": 11,
    "arabic": "هود",
    "name": "Hud",
    "meaning": "Hud",
    "place": "Makkah",
    "ayahs": 123
  },
  {
    "number": 12,
    "arabic": "يوسف",
    "name": "Yusuf",
    "meaning": "Joseph",
    "place": "Makkah",
    "ayahs": 111
  },
  {
    "number": 13,
    "arabic": "الرعد",
    "name": "Ar-Ra'd",
    "meaning": "The Thunder",
    "place": "Madinah",
    "ayahs": 43
  },
  {
    "number": 14,
    "arabic": "ابراهيم",
    "name": "Ibrahim",
    "meaning": "Abraham",
    "place": "Makkah",
    "ayahs": 52
  },
  {
    "number": 15,
    "arabic": "الحجر",
    "name": "Al-Hijr",
    "meaning": "The Rocky Tract",
    "place": "Makkah",
    "ayahs": 99
  },
  {
    "number": 16,
    "arabic": "النحل",
    "name": "An-Nahl",
    "meaning": "The Bee",
    "place": "Makkah",
    "ayahs": 128
  },
  {
    "number": 17,
    "arabic": "الإسراء",
    "name": "Al-Isra",
    "meaning": "The Night Journey",
    "place": "Makkah",
    "ayahs": 111
  },
  {
    "number": 18,
    "arabic": "الكهف",
    "name": "Al-Kahf",
    "meaning": "The Cave",
    "place": "Makkah",
    "ayahs": 110
  },
  {
    "number": 19,
    "arabic": "مريم",
    "name": "Maryam",
    "meaning": "Mary",
    "place": "Makkah",
    "ayahs": 98
  },
  {
    "number": 20,
    "arabic": "طه",
    "name": "Taha",
    "meaning": "Ta-Ha",
    "place": "Makkah",
    "ayahs": 135
  },
  {
    "number": 21,
    "arabic": "الأنبياء",
    "name": "Al-Anbiya",
    "meaning": "The Prophets",
    "place": "Makkah",
    "ayahs": 112
  },
  {
    "number": 22,
    "arabic": "الحج",
    "name": "Al-Hajj",
    "meaning": "The Pilgrimage",
    "place": "Madinah",
    "ayahs": 78
  },
  {
    "number": 23,
    "arabic": "المؤمنون",
    "name": "Al-Mu'minun",
    "meaning": "The Believers",
    "place": "Makkah",
    "ayahs": 118
  },
  {
    "number": 24,
    "arabic": "النور",
    "name": "An-Nur",
    "meaning": "The Light",
    "place": "Madinah",
    "ayahs": 64
  },
  {
    "number": 25,
    "arabic": "الفرقان",
    "name": "Al-Furqan",
    "meaning": "The Criterion",
    "place": "Makkah",
    "ayahs": 77
  },
  {
    "number": 26,
    "arabic": "الشعراء",
    "name": "Ash-Shu'ara",
    "meaning": "The Poets",
    "place": "Makkah",
    "ayahs": 227
  },
  {
    "number": 27,
    "arabic": "النمل",
    "name": "An-Naml",
    "meaning": "The Ant",
    "place": "Makkah",
    "ayahs": 93
  },
  {
    "number": 28,
    "arabic": "القصص",
    "name": "Al-Qasas",
    "meaning": "The Stories",
    "place": "Makkah",
    "ayahs": 88
  },
  {
    "number": 29,
    "arabic": "العنكبوت",
    "name": "Al-'Ankabut",
    "meaning": "The Spider",
    "place": "Makkah",
    "ayahs": 69
  },
  {
    "number": 30,
    "arabic": "الروم",
    "name": "Ar-Rum",
    "meaning": "The Romans",
    "place": "Makkah",
    "ayahs": 60
  },
  {
    "number": 31,
    "arabic": "لقمان",
    "name": "Luqman",
    "meaning": "Luqman",
    "place": "Makkah",
    "ayahs": 34
  },
  {
    "number": 32,
    "arabic": "السجدة",
    "name": "As-Sajdah",
    "meaning": "The Prostration",
    "place": "Makkah",
    "ayahs": 30
  },
  {
    "number": 33,
    "arabic": "الأحزاب",
    "name": "Al-Ahzab",
    "meaning": "The Combined Forces",
    "place": "Madinah",
    "ayahs": 73
  },
  {
    "number": 34,
    "arabic": "سبإ",
    "name": "Saba",
    "meaning": "Sheba",
    "place": "Makkah",
    "ayahs": 54
  },
  {
    "number": 35,
    "arabic": "فاطر",
    "name": "Fatir",
    "meaning": "The Originator",
    "place": "Makkah",
    "ayahs": 45
  },
  {
    "number": 36,
    "arabic": "يس",
    "name": "Ya-Sin",
    "meaning": "Ya-Sin",
    "place": "Makkah",
    "ayahs": 83
  },
  {
    "number": 37,
    "arabic": "الصافات",
    "name": "As-Saffat",
    "meaning": "Those Ranged in Ranks",
    "place": "Makkah",
    "ayahs": 182
  },
  {
    "number": 38,
    "arabic": "ص",
    "name": "Sad",
    "meaning": "Sad",
    "place": "Makkah",
    "ayahs": 88
  },
  {
    "number": 39,
    "arabic": "الزمر",
    "name": "Az-Zumar",
    "meaning": "The Groups",
    "place": "Makkah",
    "ayahs": 75
  },
  {
    "number": 40,
    "arabic": "غافر",
    "name": "Ghafir",
    "meaning": "The Forgiver",
    "place": "Makkah",
    "ayahs": 85
  },
  {
    "number": 41,
    "arabic": "فصلت",
    "name": "Fussilat",
    "meaning": "Explained in Detail",
    "place": "Makkah",
    "ayahs": 54
  },
  {
    "number": 42,
    "arabic": "الشورى",
    "name": "Ash-Shura",
    "meaning": "The Consultation",
    "place": "Makkah",
    "ayahs": 53
  },
  {
    "number": 43,
    "arabic": "الزخرف",
    "name": "Az-Zukhruf",
    "meaning": "The Gold Adornments",
    "place": "Makkah",
    "ayahs": 89
  },
  {
    "number": 44,
    "arabic": "الدخان",
    "name": "Ad-Dukhan",
    "meaning": "The Smoke",
    "place": "Makkah",
    "ayahs": 59
  },
  {
    "number": 45,
    "arabic": "الجاثية",
    "name": "Al-Jathiyah",
    "meaning": "The Kneeling",
    "place": "Makkah",
    "ayahs": 37
  },
  {
    "number": 46,
    "arabic": "الأحقاف",
    "name": "Al-Ahqaf",
    "meaning": "The Sand Dunes",
    "place": "Makkah",
    "ayahs": 35
  },
  {
    "number": 47,
    "arabic": "محمد",
    "name": "Muhammad",
    "meaning": "Muhammad",
    "place": "Madinah",
    "ayahs": 38
  },
  {
    "number": 48,
    "arabic": "الفتح",
    "name": "Al-Fath",
    "meaning": "The Victory",
    "place": "Madinah",
    "ayahs": 29
  },
  {
    "number": 49,
    "arabic": "الحجرات",
    "name": "Al-Hujurat",
    "meaning": "The Rooms",
    "place": "Madinah",
    "ayahs": 18
  },
  {
    "number": 50,
    "arabic": "ق",
    "name": "Qaf",
    "meaning": "Qaf",
    "place": "Makkah",
    "ayahs": 45
  },
  {
    "number": 51,
    "arabic": "الذاريات",
    "name": "Adh-Dhariyat",
    "meaning": "The Winds",
    "place": "Makkah",
    "ayahs": 60
  },
  {
    "number": 52,
    "arabic": "الطور",
    "name": "At-Tur",
    "meaning": "The Mount",
    "place": "Makkah",
    "ayahs": 49
  },
  {
    "number": 53,
    "arabic": "النجم",
    "name": "An-Najm",
    "meaning": "The Star",
    "place": "Makkah",
    "ayahs": 62
  },
  {
    "number": 54,
    "arabic": "القمر",
    "name": "Al-Qamar",
    "meaning": "The Moon",
    "place": "Makkah",
    "ayahs": 55
  },
  {
    "number": 55,
    "arabic": "الرحمن",
    "name": "Ar-Rahman",
    "meaning": "The Most Merciful",
    "place": "Madinah",
    "ayahs": 78
  },
  {
    "number": 56,
    "arabic": "الواقعة",
    "name": "Al-Waqi'ah",
    "meaning": "The Event",
    "place": "Makkah",
    "ayahs": 96
  },
  {
    "number": 57,
    "arabic": "الحديد",
    "name": "Al-Hadid",
    "meaning": "The Iron",
    "place": "Madinah",
    "ayahs": 29
  },
  {
    "number": 58,
    "arabic": "المجادلة",
    "name": "Al-Mujadila",
    "meaning": "The Pleading Woman",
    "place": "Madinah",
    "ayahs": 22
  },
  {
    "number": 59,
    "arabic": "الحشر",
    "name": "Al-Hashr",
    "meaning": "The Gathering",
    "place": "Madinah",
    "ayahs": 24
  },
  {
    "number": 60,
    "arabic": "الممتحنة",
    "name": "Al-Mumtahanah",
    "meaning": "The Woman Tested",
    "place": "Madinah",
    "ayahs": 13
  },
  {
    "number": 61,
    "arabic": "الصف",
    "name": "As-Saff",
    "meaning": "The Row",
    "place": "Madinah",
    "ayahs": 14
  },
  {
    "number": 62,
    "arabic": "الجمعة",
    "name": "Al-Jumu'ah",
    "meaning": "Friday",
    "place": "Madinah",
    "ayahs": 11
  },
  {
    "number": 63,
    "arabic": "المنافقون",
    "name": "Al-Munafiqun",
    "meaning": "The Hypocrites",
    "place": "Madinah",
    "ayahs": 11
  },
  {
    "number": 64,
    "arabic": "التغابن",
    "name": "At-Taghabun",
    "meaning": "Mutual Disillusion",
    "place": "Madinah",
    "ayahs": 18
  },
  {
    "number": 65,
    "arabic": "الطلاق",
    "name": "At-Talaq",
    "meaning": "The Divorce",
    "place": "Madinah",
    "ayahs": 12
  },
  {
    "number": 66,
    "arabic": "التحريم",
    "name": "At-Tahrim",
    "meaning": "The Prohibition",
    "place": "Madinah",
    "ayahs": 12
  },
  {
    "number": 67,
    "arabic": "الملك",
    "name": "Al-Mulk",
    "meaning": "The Sovereignty",
    "place": "Makkah",
    "ayahs": 30
  },
  {
    "number": 68,
    "arabic": "القلم",
    "name": "Al-Qalam",
    "meaning": "The Pen",
    "place": "Makkah",
    "ayahs": 52
  },
  {
    "number": 69,
    "arabic": "الحاقة",
    "name": "Al-Haqqah",
    "meaning": "The Reality",
    "place": "Makkah",
    "ayahs": 52
  },
  {
    "number": 70,
    "arabic": "المعارج",
    "name": "Al-Ma'arij",
    "meaning": "The Ways of Ascent",
    "place": "Makkah",
    "ayahs": 44
  },
  {
    "number": 71,
    "arabic": "نوح",
    "name": "Nuh",
    "meaning": "Noah",
    "place": "Makkah",
    "ayahs": 28
  },
  {
    "number": 72,
    "arabic": "الجن",
    "name": "Al-Jinn",
    "meaning": "The Jinn",
    "place": "Makkah",
    "ayahs": 28
  },
  {
    "number": 73,
    "arabic": "المزمل",
    "name": "Al-Muzzammil",
    "meaning": "The Enshrouded One",
    "place": "Makkah",
    "ayahs": 20
  },
  {
    "number": 74,
    "arabic": "المدثر",
    "name": "Al-Muddaththir",
    "meaning": "The Cloaked One",
    "place": "Makkah",
    "ayahs": 56
  },
  {
    "number": 75,
    "arabic": "القيامة",
    "name": "Al-Qiyamah",
    "meaning": "The Resurrection",
    "place": "Makkah",
    "ayahs": 40
  },
  {
    "number": 76,
    "arabic": "الانسان",
    "name": "Al-Insan",
    "meaning": "Man",
    "place": "Madinah",
    "ayahs": 31
  },
  {
    "number": 77,
    "arabic": "المرسلات",
    "name": "Al-Mursalat",
    "meaning": "Those Sent Forth",
    "place": "Makkah",
    "ayahs": 50
  },
  {
    "number": 78,
    "arabic": "النبإ",
    "name": "An-Naba",
    "meaning": "The News",
    "place": "Makkah",
    "ayahs": 40
  },
  {
    "number": 79,
    "arabic": "النازعات",
    "name": "An-Nazi'at",
    "meaning": "Those Who Pull Out",
    "place": "Makkah",
    "ayahs": 46
  },
  {
    "number": 80,
    "arabic": "عبس",
    "name": "'Abasa",
    "meaning": "He Frowned",
    "place": "Makkah",
    "ayahs": 42
  },
  {
    "number": 81,
    "arabic": "التكوير",
    "name": "At-Takwir",
    "meaning": "The Folding Up",
    "place": "Makkah",
    "ayahs": 29
  },
  {
    "number": 82,
    "arabic": "الإنفطار",
    "name": "Al-Infitar",
    "meaning": "The Cleaving",
    "place": "Makkah",
    "ayahs": 19
  },
  {
    "number": 83,
    "arabic": "المطففين",
    "name": "Al-Mutaffifin",
    "meaning": "The Defrauders",
    "place": "Makkah",
    "ayahs": 36
  },
  {
    "number": 84,
    "arabic": "الإنشقاق",
    "name": "Al-Inshiqaq",
    "meaning": "The Splitting Open",
    "place": "Makkah",
    "ayahs": 25
  },
  {
    "number": 85,
    "arabic": "البروج",
    "name": "Al-Buruj",
    "meaning": "The Great Stars",
    "place": "Makkah",
    "ayahs": 22
  },
  {
    "number": 86,
    "arabic": "الطارق",
    "name": "At-Tariq",
    "meaning": "The Night-Comer",
    "place": "Makkah",
    "ayahs": 17
  },
  {
    "number": 87,
    "arabic": "الأعلى",
    "name": "Al-A'la",
    "meaning": "The Most High",
    "place": "Makkah",
    "ayahs": 19
  },
  {
    "number": 88,
    "arabic": "الغاشية",
    "name": "Al-Ghashiyah",
    "meaning": "The Overwhelming",
    "place": "Makkah",
    "ayahs": 26
  },
  {
    "number": 89,
    "arabic": "الفجر",
    "name": "Al-Fajr",
    "meaning": "The Dawn",
    "place": "Makkah",
    "ayahs": 30
  },
  {
    "number": 90,
    "arabic": "البلد",
    "name": "Al-Balad",
    "meaning": "The City",
    "place": "Makkah",
    "ayahs": 20
  },
  {
    "number": 91,
    "arabic": "الشمس",
    "name": "Ash-Shams",
    "meaning": "The Sun",
    "place": "Makkah",
    "ayahs": 15
  },
  {
    "number": 92,
    "arabic": "الليل",
    "name": "Al-Layl",
    "meaning": "The Night",
    "place": "Makkah",
    "ayahs": 21
  },
  {
    "number": 93,
    "arabic": "الضحى",
    "name": "Ad-Duhaa",
    "meaning": "The Morning Hours",
    "place": "Makkah",
    "ayahs": 11
  },
  {
    "number": 94,
    "arabic": "الشرح",
    "name": "Ash-Sharh",
    "meaning": "The Relief",
    "place": "Makkah",
    "ayahs": 8
  },
  {
    "number": 95,
    "arabic": "التين",
    "name": "At-Tin",
    "meaning": "The Fig",
    "place": "Makkah",
    "ayahs": 8
  },
  {
    "number": 96,
    "arabic": "العلق",
    "name": "Al-'Alaq",
    "meaning": "The Clot",
    "place": "Makkah",
    "ayahs": 19
  },
  {
    "number": 97,
    "arabic": "القدر",
    "name": "Al-Qadr",
    "meaning": "The Night of Power",
    "place": "Makkah",
    "ayahs": 5
  },
  {
    "number": 98,
    "arabic": "البينة",
    "name": "Al-Bayyinah",
    "meaning": "The Clear Evidence",
    "place": "Madinah",
    "ayahs": 8
  },
  {
    "number": 99,
    "arabic": "الزلزلة",
    "name": "Az-Zalzalah",
    "meaning": "The Earthquake",
    "place": "Madinah",
    "ayahs": 8
  },
  {
    "number": 100,
    "arabic": "العاديات",
    "name": "Al-'Adiyat",
    "meaning": "The Chargers",
    "place": "Makkah",
    "ayahs": 11
  },
  {
    "number": 101,
    "arabic": "القارعة",
    "name": "Al-Qari'ah",
    "meaning": "The Calamity",
    "place": "Makkah",
    "ayahs": 11
  },
  {
    "number": 102,
    "arabic": "التكاثر",
    "name": "At-Takathur",
    "meaning": "The Rivalry",
    "place": "Makkah",
    "ayahs": 8
  },
  {
    "number": 103,
    "arabic": "العصر",
    "name": "Al-'Asr",
    "meaning": "The Time",
    "place": "Makkah",
    "ayahs": 3
  },
  {
    "number": 104,
    "arabic": "الهمزة",
    "name": "Al-Humazah",
    "meaning": "The Slanderer",
    "place": "Makkah",
    "ayahs": 9
  },
  {
    "number": 105,
    "arabic": "الفيل",
    "name": "Al-Fil",
    "meaning": "The Elephant",
    "place": "Makkah",
    "ayahs": 5
  },
  {
    "number": 106,
    "arabic": "قريش",
    "name": "Quraysh",
    "meaning": "Quraysh",
    "place": "Makkah",
    "ayahs": 4
  },
  {
    "number": 107,
    "arabic": "الماعون",
    "name": "Al-Ma'un",
    "meaning": "Small Kindnesses",
    "place": "Makkah",
    "ayahs": 7
  },
  {
    "number": 108,
    "arabic": "الكوثر",
    "name": "Al-Kawthar",
    "meaning": "The Abundance",
    "place": "Makkah",
    "ayahs": 3
  },
  {
    "number": 109,
    "arabic": "الكافرون",
    "name": "Al-Kafirun",
    "meaning": "The Disbelievers",
    "place": "Makkah",
    "ayahs": 6
  },
  {
    "number": 110,
    "arabic": "النصر",
    "name": "An-Nasr",
    "meaning": "The Help",
    "place": "Madinah",
    "ayahs": 3
  },
  {
    "number": 111,
    "arabic": "المسد",
    "name": "Al-Masad",
    "meaning": "The Palm Fiber",
    "place": "Makkah",
    "ayahs": 5
  },
  {
    "number": 112,
    "arabic": "الإخلاص",
    "name": "Al-Ikhlas",
    "meaning": "The Sincerity",
    "place": "Makkah",
    "ayahs": 4
  },
  {
    "number": 113,
    "arabic": "الفلق",
    "name": "Al-Falaq",
    "meaning": "The Daybreak",
    "place": "Makkah",
    "ayahs": 5
  },
  {
    "number": 114,
    "arabic": "الناس",
    "name": "An-Nas",
    "meaning": "Mankind",
    "place": "Makkah",
    "ayahs": 6
  }
];

export function surahByNumber(n: number): Surah | undefined {
  return surahs[n - 1];
}
