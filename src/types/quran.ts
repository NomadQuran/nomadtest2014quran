export interface Ayah {
  number: number;
  numberInSurah: number;
  text: string;
  translation: string;
  transliteration?: string | undefined;
  audio?: string | undefined;
  juz: number;
  page: number;
}

export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan';
  ayahs?: Ayah[] | undefined;
}

export interface Reciter {
  id: string;
  name: string;
  style?: string | undefined;
  subfolder: string;
  bitrate?: number | undefined; // Some reciters only available at specific bitrates
}

export interface MemorizationProgress {
  surahNumber: number;
  ayahNumber: number;
  level: number; // 0-10 mastery level
  lastReviewed: Date;
  nextReview: Date;
}

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
}

export interface SurahInfo {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  summary?: string | undefined;
  period?: string | undefined;
  themes?: string[] | undefined;
  background?: string | undefined;
}
