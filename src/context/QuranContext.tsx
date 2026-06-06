import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode, useEffect, useRef } from 'react';
import { Reciter, MemorizationProgress } from '@/types/quran';
import { reciters } from '@/data/reciters';
import { TajweedTheme, tajweedThemes, getThemeById } from '@/data/tajweedThemes';
import { surahMap } from '@/data/surahs';
import { updateDailyStats } from '@/components/learn/AyahReviewStats';
import { FawazEdition } from '@/hooks/useEditions';
import { useProfile } from '@/context/ProfileContext';
import { supabase } from '@/integrations/supabase/client';
import {
  loadProgressFromCloud,
  saveProgressToCloud,
  batchUploadProgressToCloud,
  deleteProgressFromCloud,
  mergeProgress,
  loadLearningDataFromCloud,
  loadLearningDataIntoLocalStorage,
  syncAllLearningDataToCloud,
} from '@/hooks/useCloudSync';

// Map old (now-broken) Fawaz edition slugs → current dash-form slugs.
// Used to migrate cached/persisted user selections silently after the
// Fawaz repo renamed every edition file.
const LEGACY_EDITION_SLUG_MAP: Record<string, string> = {
  'eng-mustafakhlat': 'eng-mustafakhattaba',
  'som-abduh': 'som-mahmudmuhammada',
  'urd-jalandhr': 'urd-fatehmuhammadja',
  'tur-diyanetva': 'tur-diyanetvakfi',
  'fra-hamidulla': 'fra-muhammadhamidul',
  'ind-indonesian': 'ind-indonesianislam',
};

function migrateEditionSlug(edition: FawazEdition | undefined): FawazEdition | undefined {
  if (!edition) return edition;
  const next = LEGACY_EDITION_SLUG_MAP[edition.id];
  if (!next) return edition;
  return { ...edition, id: next };
}

// Default edition when nothing is cached
const DEFAULT_EDITION: FawazEdition = {
  id: 'eng-mustafakhattaba',
  name: 'The Clear Quran',
  author: 'Dr. Mustafa Khattab',
  language: 'English',
  languageCode: 'en',
  direction: 'ltr',
  link: 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/eng-mustafakhattaba.json',
};

interface QuranContextType {
  // Settings
  selectedReciter: Reciter;
  setSelectedReciter: (reciter: Reciter) => void;
  selectedEdition: FawazEdition | undefined;
  setSelectedEdition: (edition: FawazEdition) => void;
  showTransliteration: boolean;
  setShowTransliteration: (show: boolean) => void;
  showTranslation: boolean;
  setShowTranslation: (show: boolean) => void;
  useTajweed: boolean;
  setUseTajweed: (use: boolean) => void;
  tajweedColorMode: 'dark' | 'light';
  setTajweedColorMode: (mode: 'dark' | 'light') => void;
  tajweedTheme: TajweedTheme;
  setTajweedTheme: (theme: TajweedTheme) => void;
  arabicFontSize: number;
  setArabicFontSize: (size: number) => void;
  tajweedFontSize: number;
  setTajweedFontSize: (size: number) => void;
  
  
  // Progress
  progress: MemorizationProgress[];
  updateProgress: (surahNumber: number, ayahNumber: number, level: number) => void;
  clearAllProgress: () => void;
  
  // Data
  reciters: Reciter[];
  tajweedThemes: TajweedTheme[];
}

const EDITION_CACHE_KEY = 'quran-selected-edition-v2';

const QuranContext = createContext<QuranContextType | undefined>(undefined);

export const QuranProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { profile, settingsLoaded, updateSettings, isAuthenticated, user } = useProfile();
  const hasLoadedFromProfile = useRef(false);
  const hasLoadedCloudProgress = useRef(false);
  
  // Batch all localStorage reads once on mount to minimize synchronous I/O
  const initialSettings = useRef(() => {
    const raw: Record<string, string | null> = {};
    const keys = [
      'quran-reciter', EDITION_CACHE_KEY, 'quran-transliteration',
      'quran-translation', 'quran-tajweed', 'quran-tajweed-theme',
      'quran-arabic-font-size', 'quran-tajweed-font-size', 'quran-progress',
    ];
    for (const k of keys) raw[k] = localStorage.getItem(k);
    return raw;
  }).current();

  const [selectedReciter, setSelectedReciterState] = useState<Reciter>(() => {
    const savedId = initialSettings['quran-reciter'];
    if (savedId) {
      const found = reciters.find(r => r.id === savedId);
      if (found) return found;
    }
    return reciters[0];
  });
  
  const [selectedEdition, setSelectedEditionState] = useState<FawazEdition | undefined>(() => {
    try {
      const saved = initialSettings[EDITION_CACHE_KEY];
      if (saved) return migrateEditionSlug(JSON.parse(saved) as FawazEdition);
    } catch {}
    return DEFAULT_EDITION;
  });
  
  const [showTransliteration, setShowTransliterationState] = useState(() => {
    const saved = initialSettings['quran-transliteration'];
    return saved !== null ? JSON.parse(saved) : true;
  });
  
  const [showTranslation, setShowTranslationState] = useState(() => {
    const saved = initialSettings['quran-translation'];
    return saved !== null ? JSON.parse(saved) : true;
  });
  
  const [useTajweed, setUseTajweedState] = useState<boolean>(() => {
    const saved = initialSettings['quran-tajweed'];
    return saved ? JSON.parse(saved) : false;
  });

  const [tajweedColorMode, setTajweedColorModeState] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('quran-tajweed-color-mode');
    return saved === 'light' ? 'light' : 'dark';
  });
  
  const [tajweedTheme, setTajweedThemeState] = useState<TajweedTheme>(() => {
    const saved = initialSettings['quran-tajweed-theme'];
    return saved ? getThemeById(saved) : tajweedThemes[0];
  });

  const [arabicFontSize, setArabicFontSizeState] = useState<number>(() => {
    const saved = initialSettings['quran-arabic-font-size'];
    return saved ? parseFloat(saved) : 0.9;
  });

  const [tajweedFontSize, setTajweedFontSizeState] = useState<number>(() => {
    const saved = initialSettings['quran-tajweed-font-size'];
    return saved ? parseFloat(saved) : 0.9;
  });
  
  const [progress, setProgress] = useState<MemorizationProgress[]>(() => {
    const saved = initialSettings['quran-progress'];
    return saved ? JSON.parse(saved) : [];
  });

  // First-visit (and every-boot) background prefetch: warms KFGQPC fonts
  // and pulls every surah's translation + transliteration for the current
  // default edition into IndexedDB. Idempotent — re-runs are cheap once
  // everything is cached. Re-runs when the user switches editions so the
  // NEW default language also gets fully cached.
  useEffect(() => {
    if (!selectedEdition) return;
    import('@/lib/firstVisitPrefetch').then(({ scheduleFirstVisitPrefetch }) => {
      scheduleFirstVisitPrefetch({
        editionId: selectedEdition.id,
        languageCode: selectedEdition.languageCode || 'en',
      });
    }).catch(() => {});
  }, [selectedEdition?.id, selectedEdition?.languageCode]);

  // Load settings from profile when authenticated
  useEffect(() => {
    if (isAuthenticated && settingsLoaded && profile && !hasLoadedFromProfile.current) {
      hasLoadedFromProfile.current = true;
      const restoreSettings = async () => {
      // Load reciter
      if (profile.reciter_id) {
        const found = reciters.find(r => r.id === profile.reciter_id);
        if (found) setSelectedReciterState(found);
      }
      
      // Load translation edition (migrate legacy slugs silently)
      if (profile.translation_edition && typeof profile.translation_edition === 'object' && !Array.isArray(profile.translation_edition)) {
        const editionData = profile.translation_edition as unknown as FawazEdition;
        if (editionData.id && editionData.name) {
          const migrated = migrateEditionSlug(editionData)!;
          setSelectedEditionState(migrated);
          if (migrated.id !== editionData.id) {
            // Persist the migration so we don't keep rewriting on every boot
            localStorage.setItem(EDITION_CACHE_KEY, JSON.stringify(migrated));
            updateSettings({ translation_edition: JSON.parse(JSON.stringify(migrated)) });
          }
        }
      }
      
      // Load toggles and sync to localStorage so subsequent navigations start with correct values
      setShowTransliterationState(profile.show_transliteration);
      localStorage.setItem('quran-transliteration', JSON.stringify(profile.show_transliteration));
      setShowTranslationState(profile.show_translation);
      localStorage.setItem('quran-translation', JSON.stringify(profile.show_translation));
      setUseTajweedState(profile.use_tajweed);
      localStorage.setItem('quran-tajweed', JSON.stringify(profile.use_tajweed));
      const localTajweedColorMode = localStorage.getItem('quran-tajweed-color-mode');
      const localModeIsValid = localTajweedColorMode === 'light' || localTajweedColorMode === 'dark';
      const hasSyncedTajweedColorMode = localStorage.getItem('quran-tajweed-color-mode-cloud-synced') === 'true';
      if (localModeIsValid && !hasSyncedTajweedColorMode) {
        setTajweedColorModeState(localTajweedColorMode);
        updateSettings({ tajweed_color_mode: localTajweedColorMode });
        localStorage.setItem('quran-tajweed-color-mode-cloud-synced', 'true');
      } else if (profile.tajweed_color_mode === 'light' || profile.tajweed_color_mode === 'dark') {
        setTajweedColorModeState(profile.tajweed_color_mode);
        localStorage.setItem('quran-tajweed-color-mode', profile.tajweed_color_mode);
        localStorage.setItem('quran-tajweed-color-mode-cloud-synced', 'true');
      }
      
      // Load tajweed theme
      if (profile.tajweed_theme_id) {
        setTajweedThemeState(getThemeById(profile.tajweed_theme_id));
      }
      
      // Load color scheme — clear any stale inline overrides first
      if (profile.color_scheme) {
        const { clearInlineThemeStyles } = await import('@/lib/themeUtils');
        clearInlineThemeStyles();
        localStorage.setItem('color-scheme', profile.color_scheme);
        document.documentElement.setAttribute('data-scheme', profile.color_scheme);
      }
      
      // Load background image
      if (profile.background_image) {
        localStorage.setItem('app-background-image', profile.background_image);
      }
      
      // Load background opacity
      if (profile.background_opacity !== undefined) {
        localStorage.setItem('app-background-opacity', String(profile.background_opacity));
      }
      
      // Load frame settings
      if (profile.frame_variant) {
        localStorage.setItem('islamic-frame-variant', profile.frame_variant);
      }
      if (profile.frame_color) {
        localStorage.setItem('islamic-frame-color', profile.frame_color);
      }
      
      // Load custom theme colors
      if (profile.custom_theme_colors) {
        localStorage.setItem('unified-theme-colors', JSON.stringify(profile.custom_theme_colors));
      }
      
      // Load favorite editions
      if (profile.favorite_editions && Array.isArray(profile.favorite_editions)) {
        localStorage.setItem('quran-favorite-editions', JSON.stringify(profile.favorite_editions));
      }
      
      // Load font sizes
      if (profile.arabic_font_size !== undefined) {
        setArabicFontSizeState(profile.arabic_font_size);
        localStorage.setItem('quran-arabic-font-size', String(profile.arabic_font_size));
      }
      if (profile.tajweed_font_size !== undefined) {
        setTajweedFontSizeState(profile.tajweed_font_size);
        localStorage.setItem('quran-tajweed-font-size', String(profile.tajweed_font_size));
      }
      
      // Load word-by-word mode
      if (profile.word_by_word_mode !== undefined) {
        localStorage.setItem('quran-wbw-mode', JSON.stringify(profile.word_by_word_mode));
      }
      
      // Load pinned ayahs
      if (profile.pinned_ayahs && typeof profile.pinned_ayahs === 'object') {
        const pinnedData = profile.pinned_ayahs as Record<string, number[]>;
        for (const [surahNum, ayahs] of Object.entries(pinnedData)) {
          if (Array.isArray(ayahs) && ayahs.length > 0) {
            localStorage.setItem(`pinned-ayahs-${surahNum}`, JSON.stringify(ayahs));
          }
        }
      }
      
      // Load ayah bookmarks
      if (profile.ayah_bookmarks && Array.isArray(profile.ayah_bookmarks)) {
        localStorage.setItem('ayah-bookmarks', JSON.stringify(profile.ayah_bookmarks));
      }
      
      // Trigger re-application of background and frame
      window.dispatchEvent(new Event('frame-changed'));
      // Re-apply background using the lazy-loading helper
      const { applyBackground } = await import('@/components/ThemeInitializer');
      localStorage.setItem('app-background-image', profile.background_image || 'mosque');
      localStorage.setItem('app-background-opacity', String(profile.background_opacity ?? 0.6));
      applyBackground(profile.background_image || 'mosque');
      
      const root = document.documentElement;
      // Re-apply custom theme colors
      if (profile.custom_theme_colors && typeof profile.custom_theme_colors === 'object') {
        const colors = profile.custom_theme_colors as Record<string, string>;
        if (colors.primary) root.style.setProperty('--primary', colors.primary);
        if (colors.secondary) root.style.setProperty('--secondary', colors.secondary);
        if (colors.accent) root.style.setProperty('--accent', colors.accent);
        if (colors.background) root.style.setProperty('--background', colors.background);
        if (colors.card) root.style.setProperty('--card', colors.card);
        if (colors.foreground) root.style.setProperty('--foreground', colors.foreground);
        if (colors.muted) root.style.setProperty('--muted', colors.muted);
        if (colors.mutedForeground) root.style.setProperty('--muted-foreground', colors.mutedForeground);
        if (colors.ayahCard) root.style.setProperty('--custom-ayah-card', colors.ayahCard);
        if (colors.arabicText) root.style.setProperty('--custom-arabic-text', colors.arabicText);
        if (colors.translationText) root.style.setProperty('--custom-translation-text', colors.translationText);
        if (colors.transliterationText) root.style.setProperty('--custom-transliteration-text', colors.transliterationText);
        root.style.setProperty('--custom-background', colors.background || '');
        root.style.setProperty('--custom-card', colors.card || '');
        root.style.setProperty('--popover', colors.card || '');
        root.style.setProperty('--popover-foreground', colors.foreground || '');
        root.style.setProperty('--card-foreground', colors.foreground || '');
        root.style.setProperty('--ring', colors.primary || '');
      }
      };
      restoreSettings();
    }
  }, [isAuthenticated, settingsLoaded, profile]);

  // Load memorization progress and learning data from cloud
  useEffect(() => {
    if (isAuthenticated && user && !hasLoadedCloudProgress.current) {
      hasLoadedCloudProgress.current = true;
      
      // Load memorization progress from cloud
      loadProgressFromCloud(user.id).then(cloudProgress => {
        if (cloudProgress.length > 0) {
          setProgress(prev => {
            const merged = mergeProgress(prev, cloudProgress);
            localStorage.setItem('quran-progress', JSON.stringify(merged));
            return merged;
          });
        } else {
          // No cloud data - batch upload localStorage data to cloud in a single call
          const localProgress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
          if (localProgress.length > 0) {
            batchUploadProgressToCloud(user.id, localProgress)
              .catch(err => console.error('Error uploading local progress to cloud:', err));
          }
        }
      }).catch(err => console.error('Error loading cloud progress:', err));

      // Load learning data from cloud
      loadLearningDataFromCloud(user.id).then(cloudData => {
        if (cloudData) {
          loadLearningDataIntoLocalStorage(cloudData);
        } else {
          // No cloud data - upload localStorage data to cloud
          syncAllLearningDataToCloud(user.id).catch(err =>
            console.error('Error syncing learning data to cloud:', err)
          );
        }
      }).catch(err => console.error('Error loading cloud learning data:', err));
    }
  }, [isAuthenticated, user]);

  // Reset load flags when user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      hasLoadedFromProfile.current = false;
      hasLoadedCloudProgress.current = false;
    }
  }, [isAuthenticated]);

  // Handle reciter change
  const setSelectedReciter = useCallback((reciter: Reciter) => {
    setSelectedReciterState(reciter);
    localStorage.setItem('quran-reciter', reciter.id);
    if (isAuthenticated) {
      updateSettings({ reciter_id: reciter.id });
    }
  }, [isAuthenticated, updateSettings]);

  // Handle edition change
  const setSelectedEdition = useCallback((edition: FawazEdition) => {
    setSelectedEditionState(edition);
    localStorage.setItem(EDITION_CACHE_KEY, JSON.stringify(edition));
    if (isAuthenticated) {
      updateSettings({ translation_edition: JSON.parse(JSON.stringify(edition)) });
    }
  }, [isAuthenticated, updateSettings]);

  // Handle transliteration toggle
  const setShowTransliteration = useCallback((show: boolean) => {
    setShowTransliterationState(show);
    localStorage.setItem('quran-transliteration', JSON.stringify(show));
    if (isAuthenticated) {
      updateSettings({ show_transliteration: show });
    }
  }, [isAuthenticated, updateSettings]);

  // Handle translation toggle
  const setShowTranslation = useCallback((show: boolean) => {
    setShowTranslationState(show);
    localStorage.setItem('quran-translation', JSON.stringify(show));
    if (isAuthenticated) {
      updateSettings({ show_translation: show });
    }
  }, [isAuthenticated, updateSettings]);

  // Handle tajweed toggle
  const setUseTajweed = useCallback((use: boolean) => {
    setUseTajweedState(use);
    localStorage.setItem('quran-tajweed', JSON.stringify(use));
    if (isAuthenticated) {
      updateSettings({ use_tajweed: use });
    }
  }, [isAuthenticated, updateSettings]);

  const setTajweedColorMode = useCallback((mode: 'dark' | 'light') => {
    setTajweedColorModeState(mode);
    localStorage.setItem('quran-tajweed-color-mode', mode);
    if (isAuthenticated) {
      updateSettings({ tajweed_color_mode: mode });
      localStorage.setItem('quran-tajweed-color-mode-cloud-synced', 'true');
    }
  }, [isAuthenticated, updateSettings]);

  // Handle tajweed theme change
  const setTajweedTheme = useCallback((theme: TajweedTheme) => {
    setTajweedThemeState(theme);
    localStorage.setItem('quran-tajweed-theme', theme.id);
    if (isAuthenticated) {
      updateSettings({ tajweed_theme_id: theme.id });
    }
  }, [isAuthenticated, updateSettings]);

  const setArabicFontSize = useCallback((size: number) => {
    setArabicFontSizeState(size);
    localStorage.setItem('quran-arabic-font-size', String(size));
    if (isAuthenticated) {
      updateSettings({ arabic_font_size: size });
    }
  }, [isAuthenticated, updateSettings]);

  const setTajweedFontSize = useCallback((size: number) => {
    setTajweedFontSizeState(size);
    localStorage.setItem('quran-tajweed-font-size', String(size));
    if (isAuthenticated) {
      updateSettings({ tajweed_font_size: size });
    }
  }, [isAuthenticated, updateSettings]);

  // Debounced localStorage write for progress
  const progressWriteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingProgress = useRef<MemorizationProgress[] | null>(null);

  const flushProgressToStorage = useCallback(() => {
    if (pendingProgress.current) {
      localStorage.setItem('quran-progress', JSON.stringify(pendingProgress.current));
      pendingProgress.current = null;
    }
  }, []);

  const updateProgress = useCallback((surahNumber: number, ayahNumber: number, level: number) => {
    setProgress(prev => {
      const existing = prev.findIndex(p => p.surahNumber === surahNumber && p.ayahNumber === ayahNumber);
      const previousLevel = existing >= 0 ? prev[existing].level : 0;
      const now = new Date();
      const intervalHours = [0, 4, 8, 24, 48, 72, 120, 168, 336, 504, 720][Math.min(level, 10)] || 4;
      const nextReview = new Date(now.getTime() + intervalHours * 60 * 60 * 1000);
      
      const newProgress: MemorizationProgress = {
        surahNumber,
        ayahNumber,
        level,
        lastReviewed: now,
        nextReview,
      };

      let updated: MemorizationProgress[];
      if (existing >= 0) {
        updated = [...prev];
        updated[existing] = newProgress;
      } else {
        updated = [...prev, newProgress];
      }

      if (previousLevel === 0 && level >= 1) {
        updateDailyStats(0, 0, 1);

        // Post to activity feed
        if (isAuthenticated && user) {
          const surahInfo = surahMap[surahNumber];
          const surahName = surahInfo?.englishName || `Surah ${surahNumber}`;
          supabase.from('activity_feed').insert([{
            user_id: user.id,
            event_type: 'ayah_memorized',
            event_data: { surahNumber, ayahNumber, surahName } as any,
          }]).then(() => {});

          // Check if entire surah is now memorized
          if (surahInfo) {
            const memorizedInSurah = updated.filter(
              p => p.surahNumber === surahNumber && p.level >= 1
            ).length;
            if (memorizedInSurah >= surahInfo.numberOfAyahs) {
              supabase.from('activity_feed').insert([{
                user_id: user.id,
                event_type: 'surah_completed',
                event_data: { surahNumber, surahName, totalAyahs: surahInfo.numberOfAyahs } as any,
              }]).then(() => {});
            }
          }
        }
      }

      // Debounced localStorage write — batch rapid updates
      pendingProgress.current = updated;
      if (progressWriteTimer.current) clearTimeout(progressWriteTimer.current);
      progressWriteTimer.current = setTimeout(flushProgressToStorage, 300);

      // Sync to cloud
      if (isAuthenticated && user) {
        saveProgressToCloud(user.id, surahNumber, ayahNumber, level, now, nextReview)
          .catch(err => console.error('Error syncing progress to cloud:', err));
      }

      return updated;
    });
  }, [isAuthenticated, user, flushProgressToStorage]);

  const clearAllProgress = useCallback(async () => {
    setProgress([]);
    localStorage.removeItem('quran-progress');
    if (isAuthenticated && user) {
      await deleteProgressFromCloud(user.id);
    }
  }, [isAuthenticated, user]);

  // Flush pending progress writes on unmount
  useEffect(() => {
    return () => {
      if (progressWriteTimer.current) clearTimeout(progressWriteTimer.current);
      flushProgressToStorage();
    };
  }, [flushProgressToStorage]);

  const contextValue = useMemo(() => ({
    selectedReciter,
    setSelectedReciter,
    selectedEdition,
    setSelectedEdition,
    showTransliteration,
    setShowTransliteration,
    showTranslation,
    setShowTranslation,
    useTajweed,
    setUseTajweed,
    tajweedColorMode,
    setTajweedColorMode,
    tajweedTheme,
    setTajweedTheme,
    arabicFontSize,
    setArabicFontSize,
    tajweedFontSize,
    setTajweedFontSize,
    progress,
    updateProgress,
    clearAllProgress,
    reciters,
    tajweedThemes,
  }), [
    selectedReciter, setSelectedReciter,
    selectedEdition, setSelectedEdition,
    showTransliteration, setShowTransliteration,
    showTranslation, setShowTranslation,
    useTajweed, setUseTajweed,
    tajweedColorMode, setTajweedColorMode,
    tajweedTheme, setTajweedTheme,
    arabicFontSize, setArabicFontSize,
    tajweedFontSize, setTajweedFontSize,
    progress, updateProgress, clearAllProgress,
  ]);

  return (
    <QuranContext.Provider value={contextValue}>
      {children}
    </QuranContext.Provider>
  );
};

export const useQuran = () => {
  const context = useContext(QuranContext);
  if (!context) {
    throw new Error('useQuran must be used within a QuranProvider');
  }
  return context;
};
