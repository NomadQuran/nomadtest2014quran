import { useState, useEffect, useCallback, useRef } from 'react';
import { useProfile } from '@/context/ProfileContext';
import { QURAN_R2_BASE } from '@/lib/quranDataHost';

const FAWAZ_EDITIONS_URL = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions.json';
const FAWAZ_EDITIONS_FALLBACK = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions.json';
const CACHE_KEY = 'fawaz-editions-cache-v9';
const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days
const FAVORITES_KEY = 'quran-favorite-editions';

export interface FawazEdition {
  id: string;           // Edition key (e.g., "eng-mustafakhlat")
  name: string;         // Display name from API
  author: string;
  language: string;     // Full language name
  languageCode: string; // Derived 2-3 char code
  direction: 'ltr' | 'rtl';
  link: string;
}

export interface EditionsByLanguage {
  [languageCode: string]: {
    languageName: string;
    direction: 'ltr' | 'rtl';
    editions: FawazEdition[];
  };
}

interface CachedData {
  editions: FawazEdition[];
  timestamp: number;
}

// Map full language names to standard codes
const languageCodeMap: Record<string, string> = {
  'achinese': 'ace', 'afar': 'aa', 'afrikaans': 'af', 'albanian': 'sq', 'amharic': 'am', 'arabic': 'ar',
  'assamese': 'as', 'azerbaijani': 'az', 'bambara': 'bm', 'bangla': 'bn', 'bengali': 'bn', 'bosnian': 'bs',
  'bulgarian': 'bg', 'burmese': 'my', 'catalan': 'ca', 'chechen': 'ce', 'chichewa': 'ny', 'chinese': 'zh',
  'croatian': 'hr', 'czech': 'cs', 'dagbani': 'dag', 'danish': 'da', 'dari': 'prs', 'divehi': 'dv', 'dutch': 'nl',
  'english': 'en', 'esperanto': 'eo', 'estonian': 'et', 'farsi': 'fa', 'filipino': 'fil', 'finnish': 'fi',
  'french': 'fr', 'fulah': 'ff', 'german': 'de', 'gujarati': 'gu', 'hausa': 'ha', 'hebrew': 'he',
  'hindi': 'hi', 'hungarian': 'hu', 'indonesian': 'id', 'iranun': 'ilp', 'italian': 'it', 'japanese': 'ja',
  'javanese': 'jv', 'kannada': 'kn', 'kazakh': 'kk', 'khmer': 'km', 'korean': 'ko',
  'kurdish': 'ku', 'kyrgyz': 'ky', 'lao': 'lo', 'malay': 'ms', 'malayalam': 'ml',
  'mandarin': 'zh', 'marathi': 'mr', 'nepali': 'ne', 'norwegian': 'no', 'oriya': 'or',
  'oromo': 'om', 'pashto': 'ps', 'persian': 'fa', 'polish': 'pl', 'portuguese': 'pt',
  'punjabi': 'pa', 'romanian': 'ro', 'rundi': 'run', 'russian': 'ru', 'sindhi': 'sd', 'sinhala': 'si',
  'somali': 'so', 'sotho': 'st', 'spanish': 'es', 'sundanese': 'su', 'swahili': 'sw', 'swedish': 'sv',
  'tagalog': 'tl', 'tajik': 'tg', 'tamil': 'ta', 'tatar': 'tt', 'telugu': 'te',
  'thai': 'th', 'turkish': 'tr', 'turkmen': 'tk', 'ukrainian': 'uk', 'urdu': 'ur',
  'uyghur': 'ug', 'uzbek': 'uz', 'vietnamese': 'vi', 'wolof': 'wo', 'yoruba': 'yo',
};

// Known good translations that should be prioritized.
// Slugs match the current dash-form per-surah files on
// raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/<slug>/<n>.json
const recommendedEditions = new Set([
  'eng-mustafakhattaba',     // The Clear Quran (Allah)
  'eng-mustafakhattabg',     // The Clear Quran (God)
  'eng-saheehintl',          // Sahih International
  'eng-abdelhaleem',         // Abdel Haleem
  'urd-fatehmuhammadja',     // Urdu Jalandhry
  'tur-diyanetvakfi',        // Turkish Diyanet Vakfı
  'ind-indonesianislam',     // Indonesian
  'fra-muhammadhamidul',     // French Hamidullah
  'som-mahmudmuhammada',     // Somali Abduh
  'rus-kulievm',             // Russian
  'spa-juliocortes',         // Spanish
  'deu-aburid',              // German
  'por-samir',               // Portuguese
  'ben-zohurul',             // Bengali
  'hin-suhelfarooq',         // Hindi
  'chi-majianzhu',           // Chinese
  'jpn-ryoichimita',         // Japanese
  'kor-unknown',             // Korean
]);

function getLanguageCode(languageName: string): string {
  const normalizedName = languageName.toLowerCase().trim();
  return languageCodeMap[normalizedName] || normalizedName.slice(0, 2);
}

function parseEditions(data: Record<string, any>): FawazEdition[] {
  const editions: FawazEdition[] = [];
  const seenIds = new Set<string>();
  
  for (const [key, value] of Object.entries(data)) {
    // Normalize key (convert underscores to dashes for consistency)
    const normalizedKey = key.replace(/_/g, '-');
    
    // Skip all Arabic editions entirely
    if (normalizedKey.startsWith('ara-') || (value.language || '').toLowerCase() === 'arabic') {
      continue;
    }
    
    // Only keep 4 specific English translations
    if ((value.language || '').toLowerCase() === 'english') {
      const author = (value.author || '').toLowerCase();
      const name = (value.name || normalizedKey).toLowerCase();
      const isAllowed = 
        author.includes('abdel haleem') ||
        author.includes('umm muhammad') ||
        author.includes('mustafa khattab') ||
        name.includes('mustafakhlat') ||
        name.includes('mustafakhattab');
      if (!isAllowed) continue;
    }

    // Skip if it's a Quran text edition (not translation)
    if (normalizedKey === 'quran' || (normalizedKey.includes('quran-') && !normalizedKey.includes('tajwee'))) {
      continue;
    }

    // Skip Latin transliteration variants (-la, -lad, -la1, -la2, etc.)
    // Check both the key and the edition name for these suffixes
    const editionName = value.name || normalizedKey;
    if (/-la\d*$/.test(normalizedKey) || /-lad\d*$/.test(normalizedKey) ||
        /-la\d*$/.test(editionName) || /-lad\d*$/.test(editionName)) {
      continue;
    }
    
    const editionId = editionName;
    
    // Skip duplicates (same edition id)
    if (seenIds.has(editionId)) {
      continue;
    }
    seenIds.add(editionId);
    
    const languageCode = getLanguageCode(value.language || '');
    
    // Override display names for specific editions
    let displayAuthor = value.author || 'Unknown';
    const nameLower = (value.name || normalizedKey).toLowerCase();
    const authorLower = displayAuthor.toLowerCase();
    if (authorLower.includes('umm muhammad')) {
      displayAuthor = 'Sahih International';
    } else if (authorLower.includes('mustafa khattab')) {
      // Distinguish between Allah and God editions by key
      if (normalizedKey.includes('allah') || nameLower.includes('allah')) {
        displayAuthor = 'The Clear Quran Allah Edition';
      } else if (normalizedKey.includes('god') || nameLower.includes('god')) {
        displayAuthor = 'The Clear Quran God Edition';
      } else {
        // If only one Khattab edition, default to a sensible name
        // Track if we've already seen a Khattab edition
        if (seenIds.has('__khattab_first')) {
          displayAuthor = 'The Clear Quran God Edition';
        } else {
          seenIds.add('__khattab_first');
          displayAuthor = 'The Clear Quran Allah Edition';
        }
      }
    }

    editions.push({
      id: editionId,
      name: formatEditionName(value.name, displayAuthor, value.language),
      author: displayAuthor,
      language: value.language || 'Unknown',
      languageCode,
      direction: value.direction === 'rtl' ? 'rtl' : 'ltr',
      link: value.link || '',
    });
  }
  
  // Sort: recommended first, then alphabetically by language
  return editions.sort((a, b) => {
    const aRec = recommendedEditions.has(a.id);
    const bRec = recommendedEditions.has(b.id);
    if (aRec && !bRec) return -1;
    if (!aRec && bRec) return 1;
    return a.language.localeCompare(b.language);
  });
}

function formatEditionName(name: string, author: string, language: string): string {
  // Create a clean display name
  if (!name) return author || language;
  
  // Remove language prefix if present
  const parts = name.split('-');
  if (parts.length > 1) {
    return author || parts.slice(1).join(' ');
  }
  return author || name;
}

export function useEditions() {
  const [editions, setEditions] = useState<FawazEdition[]>([]);
  const [editionsByLanguage, setEditionsByLanguage] = useState<EditionsByLanguage>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { profile, isAuthenticated, updateSettings } = useProfile();
  const hasLoadedCloudFavorites = useRef(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const fetchEditions = useCallback(async () => {
    // Check cache first
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const { editions: cachedEditions, timestamp }: CachedData = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_DURATION && cachedEditions.length > 0) {
          setEditions(cachedEditions);
          groupByLanguage(cachedEditions);
          setLoading(false);
          return;
        }
      }
    } catch (e) {
      console.log('Cache read failed:', e);
    }

    setLoading(true);
    setError(null);

    try {
      let response = await fetch(`${QURAN_R2_BASE}/editions.json`).catch(() => new Response(null, { status: 404 }));
      if (!response.ok) {
        response = await fetch(FAWAZ_EDITIONS_URL);
      }
      if (!response.ok) {
        response = await fetch(FAWAZ_EDITIONS_FALLBACK);
      }
      
      if (!response.ok) {
        throw new Error('Failed to fetch editions');
      }
      
      const data = await response.json();
      const parsed = parseEditions(data);
      
      setEditions(parsed);
      groupByLanguage(parsed);
      
      // Cache the result
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          editions: parsed,
          timestamp: Date.now(),
        }));
      } catch (e) {
        console.log('Cache write failed:', e);
      }
    } catch (err) {
      console.error('Error fetching editions:', err);
      setError(err instanceof Error ? err.message : 'Failed to load translations');
      
      // Try to use stale cache as fallback
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const { editions: cachedEditions }: CachedData = JSON.parse(cached);
          if (cachedEditions.length > 0) {
            setEditions(cachedEditions);
            groupByLanguage(cachedEditions);
          }
        }
      } catch {
        // No cache available
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const groupByLanguage = (editionList: FawazEdition[]) => {
    const grouped: EditionsByLanguage = {};
    
    for (const edition of editionList) {
      const code = edition.languageCode;
      if (!grouped[code]) {
        grouped[code] = {
          languageName: edition.language,
          direction: edition.direction,
          editions: [],
        };
      }
      grouped[code].editions.push(edition);
    }
    
    setEditionsByLanguage(grouped);
  };

  const toggleFavorite = useCallback((editionId: string) => {
    setFavorites(prev => {
      const updated = prev.includes(editionId)
        ? prev.filter(id => id !== editionId)
        : [...prev, editionId];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
      // Sync to cloud
      if (isAuthenticated) {
        updateSettings({ favorite_editions: updated as any });
      }
      return updated;
    });
  }, [isAuthenticated, updateSettings]);

  const isFavorite = useCallback((editionId: string) => {
    return favorites.includes(editionId);
  }, [favorites]);

  const getEditionById = useCallback((editionId: string): FawazEdition | undefined => {
    return editions.find(e => e.id === editionId);
  }, [editions]);

  const getEditionsForLanguage = useCallback((languageCode: string): FawazEdition[] => {
    return editionsByLanguage[languageCode]?.editions || [];
  }, [editionsByLanguage]);

  const getLanguages = useCallback(() => {
    return Object.entries(editionsByLanguage)
      .map(([code, data]) => ({
        code,
        name: data.languageName,
        nativeName: data.languageName, // API doesn't provide native names
        direction: data.direction,
        editionCount: data.editions.length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [editionsByLanguage]);

  const getFavoriteEditions = useCallback(() => {
    return editions.filter(e => favorites.includes(e.id));
  }, [editions, favorites]);

  useEffect(() => {
    fetchEditions();
  }, [fetchEditions]);

  // Load favorites from cloud profile
  useEffect(() => {
    if (isAuthenticated && profile && !hasLoadedCloudFavorites.current) {
      hasLoadedCloudFavorites.current = true;
      if (profile.favorite_editions && Array.isArray(profile.favorite_editions)) {
        const cloudFavs = profile.favorite_editions as string[];
        if (cloudFavs.length > 0) {
          setFavorites(prev => {
            // Merge: cloud + local, deduplicated
            const merged = Array.from(new Set([...cloudFavs, ...prev]));
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      } else {
        // No cloud favorites - upload local ones if any
        const localFavs = favorites;
        if (localFavs.length > 0) {
          updateSettings({ favorite_editions: localFavs as any });
        }
      }
    }
    if (!isAuthenticated) {
      hasLoadedCloudFavorites.current = false;
    }
  }, [isAuthenticated, profile]);

  return {
    editions,
    editionsByLanguage,
    loading,
    error,
    favorites,
    toggleFavorite,
    isFavorite,
    getEditionById,
    getEditionsForLanguage,
    getLanguages,
    getFavoriteEditions,
    refetch: fetchEditions,
  };
}
