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

// Available translation editions grouped by language
export const translationEditions: TranslationEdition[] = [
  // English - Clear Quran as default
  {
    id: 'en-clearquran',
    name: 'The Clear Quran',
    author: 'Dr. Mustafa Khattab',
    languageCode: 'en',
    apiEdition: 'eng-mustafakhlat',
    apiSource: 'fawaz',
  },
  // Somali translations
  {
    id: 'so-abduh',
    name: 'Somali Translation',
    author: 'Mahmud Muhammad Abduh',
    languageCode: 'so',
    apiEdition: 'som-abduh',
    apiSource: 'fawaz',
  },
  // Urdu
  {
    id: 'ur-jalandhry',
    name: 'Jalandhry',
    author: 'Fateh Muhammad Jalandhry',
    languageCode: 'ur',
    apiEdition: 'urd-jalandhr',
    apiSource: 'fawaz',
  },
  // Turkish
  {
    id: 'tr-diyanet',
    name: 'Diyanet İşleri',
    author: 'Diyanet İşleri',
    languageCode: 'tr',
    apiEdition: 'tur-diyanetva',
    apiSource: 'fawaz',
  },
  // French
  {
    id: 'fr-hamidullah',
    name: 'Hamidullah',
    author: 'Muhammad Hamidullah',
    languageCode: 'fr',
    apiEdition: 'fra-hamidulla',
    apiSource: 'fawaz',
  },
  // Indonesian
  {
    id: 'id-indonesian',
    name: 'Indonesian Translation',
    author: 'Indonesian Ministry of Religious Affairs',
    languageCode: 'id',
    apiEdition: 'ind-indonesian',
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
