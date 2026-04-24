export interface Translation {
  id: string;
  name: string;
  author: string;
  language: string;
}

export interface TranslationEdition {
  id: string;
  name: string;
  author: string;
  languageCode: string;
  apiEdition: string; // For alquran.cloud API
  apiSource: 'alquran' | 'fawaz' | 'quranapi' | 'quranenc';
}

// Available translation editions grouped by language.
// IMPORTANT: `apiEdition` MUST match a real dash-form slug under
// https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/<slug>/<n>.json
// The previous abbreviated names ("eng-mustafakhlat", "som-abduh", etc.)
// are no longer valid — the Fawaz repo now uses full author names.
export const translationEditions: TranslationEdition[] = [
  // English — Mustafa Khattab "The Clear Quran" (Allah edition)
  {
    id: 'eng-mustafakhattaba',
    name: 'The Clear Quran',
    author: 'Dr. Mustafa Khattab',
    languageCode: 'en',
    apiEdition: 'eng-mustafakhattaba',
    apiSource: 'fawaz',
  },
  // Somali
  {
    id: 'som-mahmudmuhammada',
    name: 'Somali Translation',
    author: 'Mahmud Muhammad Abduh',
    languageCode: 'so',
    apiEdition: 'som-mahmudmuhammada',
    apiSource: 'fawaz',
  },
  // Urdu
  {
    id: 'urd-fatehmuhammadja',
    name: 'Jalandhry',
    author: 'Fateh Muhammad Jalandhry',
    languageCode: 'ur',
    apiEdition: 'urd-fatehmuhammadja',
    apiSource: 'fawaz',
  },
  // Turkish
  {
    id: 'tur-diyanetvakfi',
    name: 'Diyanet Vakfı',
    author: 'Diyanet Vakfı',
    languageCode: 'tr',
    apiEdition: 'tur-diyanetvakfi',
    apiSource: 'fawaz',
  },
  // French
  {
    id: 'fra-muhammadhamidul',
    name: 'Hamidullah',
    author: 'Muhammad Hamidullah',
    languageCode: 'fr',
    apiEdition: 'fra-muhammadhamidul',
    apiSource: 'fawaz',
  },
  // Indonesian
  {
    id: 'ind-indonesianislam',
    name: 'Indonesian Translation',
    author: 'Indonesian Islamic Affairs Ministry',
    languageCode: 'id',
    apiEdition: 'ind-indonesianislam',
    apiSource: 'fawaz',
  },
  // Arabic (no translation, just for completeness)
  {
    id: 'ar-none',
    name: 'Arabic Only',
    author: 'Original Text',
    languageCode: 'ar',
    apiEdition: '',
    apiSource: 'fawaz',
  },
];

// Get editions for a specific language
export function getEditionsForLanguage(languageCode: string): TranslationEdition[] {
  return translationEditions.filter(e => e.languageCode === languageCode);
}

// Get default edition for a language
export function getDefaultEdition(languageCode: string): TranslationEdition | undefined {
  const editions = getEditionsForLanguage(languageCode);
  return editions[0];
}

// Legacy export for backward compatibility
export const translation: Translation = {
  id: 'clearquran',
  name: 'The Clear Quran',
  author: 'Dr. Mustafa Khattab',
  language: 'en',
};
