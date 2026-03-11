export interface PillarOfIslam {
  id: number;
  arabic: string;
  transliteration: string;
  name: string;
  description: string;
  details: string;
}

export const pillarsOfIslam: PillarOfIslam[] = [
  {
    id: 1,
    arabic: 'الشَّهَادَة',
    transliteration: 'Shahada',
    name: 'Declaration of Faith',
    description: 'Testifying that there is no god but Allah and Muhammad ﷺ is His Messenger.',
    details: 'The Shahada is the foundation of Islam. It is the testimony: "Ashadu an la ilaha illallah, wa ashadu anna Muhammadan rasulullah" — I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is the Messenger of Allah.',
  },
  {
    id: 2,
    arabic: 'الصَّلَاة',
    transliteration: 'Salah',
    name: 'Prayer',
    description: 'Performing the five daily prayers.',
    details: 'Salah is the obligatory prayer performed five times a day: Fajr (dawn), Dhuhr (midday), Asr (afternoon), Maghrib (sunset), and Isha (night). It is a direct connection between the worshipper and Allah.',
  },
  {
    id: 3,
    arabic: 'الزَّكَاة',
    transliteration: 'Zakat',
    name: 'Almsgiving',
    description: 'Giving a portion of wealth to those in need.',
    details: 'Zakat is the obligatory charity of 2.5% of savings above the nisab (minimum threshold) given annually. It purifies wealth, fosters social welfare, and helps bridge the gap between the rich and poor.',
  },
  {
    id: 4,
    arabic: 'الصَّوْم',
    transliteration: 'Sawm',
    name: 'Fasting',
    description: 'Fasting during the month of Ramadan from dawn to sunset.',
    details: 'Sawm involves abstaining from food, drink, and other physical needs from dawn (Fajr) until sunset (Maghrib) during Ramadan. It teaches self-discipline, patience, and empathy for the less fortunate.',
  },
  {
    id: 5,
    arabic: 'الحَجّ',
    transliteration: 'Hajj',
    name: 'Pilgrimage',
    description: 'Making the pilgrimage to Makkah at least once in a lifetime if able.',
    details: 'Hajj is the annual Islamic pilgrimage to the Kaaba in Makkah, Saudi Arabia. It is required at least once in a lifetime for every Muslim who is physically and financially able. It takes place during Dhul Hijjah, the 12th month of the Islamic calendar.',
  },
];
