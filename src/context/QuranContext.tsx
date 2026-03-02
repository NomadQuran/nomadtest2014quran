import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useRef } from 'react';
import { Reciter, MemorizationProgress } from '@/types/quran';
import { reciters, getAudioUrl } from '@/data/reciters';
import { surahList } from '@/data/surahs';
import { TajweedTheme, tajweedThemes, getThemeById } from '@/data/tajweedThemes';
import { updateDailyStats } from '@/components/learn/AyahReviewStats';
import { FawazEdition } from '@/hooks/useEditions';
import { toast } from 'sonner';
import { useProfile } from '@/context/ProfileContext';
import {
  loadProgressFromCloud,
  saveProgressToCloud,
  deleteProgressFromCloud,
  mergeProgress,
  loadLearningDataFromCloud,
  loadLearningDataIntoLocalStorage,
  syncAllLearningDataToCloud,
} from '@/hooks/useCloudSync';

// Default edition when nothing is cached
const DEFAULT_EDITION: FawazEdition = {
  id: 'eng-mustafakhlat',
  name: 'The Clear Quran',
  author: 'Dr. Mustafa Khattab',
  language: 'English',
  languageCode: 'en',
  direction: 'ltr',
  link: 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/eng-mustafakhlat.json',
};

export interface RangePlaybackState {
  active: boolean;
  surahNumber: number;
  start: number;
  end: number;
  current: number;
  loop: boolean;
  repeatCount: number;
  currentRepeat: number;
  continueNextSurah: boolean;
}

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
  tajweedTheme: TajweedTheme;
  setTajweedTheme: (theme: TajweedTheme) => void;
  
  // Audio
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  currentAyah: { surah: number; ayah: number } | null;
  setCurrentAyah: (ayah: { surah: number; ayah: number } | null) => void;
  
  // Global audio controls
  playAyah: (surahNumber: number, ayahNumber: number) => Promise<void>;
  pauseAudio: () => void;
  resumeAudio: () => void;
  stopAudio: () => void;
  isAudioLoading: boolean;
  setAudioEndedCallback: (cb: (() => void) | null) => void;
  
  // Range playback (global)
  rangePlayback: RangePlaybackState;
  startRangePlayback: (surahNumber: number, start: number, end: number, loop: boolean, repeatCount?: number, continueNextSurah?: boolean) => void;
  pauseRangePlayback: () => void;
  resumeRangePlayback: () => void;
  stopRangePlayback: () => void;
  skipNextAyah: () => void;
  skipPrevAyah: () => void;
  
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

const INITIAL_RANGE: RangePlaybackState = {
  active: false,
  surahNumber: 0,
  start: 1,
  end: 1,
  current: 1,
  loop: false,
  repeatCount: 1,
  currentRepeat: 1,
  continueNextSurah: false,
};

export const QuranProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { profile, settingsLoaded, updateSettings, isAuthenticated, user } = useProfile();
  const hasLoadedFromProfile = useRef(false);
  const hasLoadedCloudProgress = useRef(false);
  
  // Initialize from localStorage first, then override from profile when loaded
  const [selectedReciter, setSelectedReciterState] = useState<Reciter>(() => {
    const savedId = localStorage.getItem('quran-reciter');
    if (savedId) {
      const found = reciters.find(r => r.id === savedId);
      if (found) return found;
    }
    return reciters[0];
  });
  
  const [selectedEdition, setSelectedEditionState] = useState<FawazEdition | undefined>(() => {
    try {
      const saved = localStorage.getItem(EDITION_CACHE_KEY);
      if (saved) {
        return JSON.parse(saved) as FawazEdition;
      }
    } catch {
      // Invalid cache
    }
    return DEFAULT_EDITION;
  });
  
  const [showTransliteration, setShowTransliterationState] = useState(() => {
    const saved = localStorage.getItem('quran-transliteration');
    return saved !== null ? JSON.parse(saved) : true;
  });
  
  const [showTranslation, setShowTranslationState] = useState(() => {
    const saved = localStorage.getItem('quran-translation');
    return saved !== null ? JSON.parse(saved) : true;
  });
  
  const [useTajweed, setUseTajweedState] = useState<boolean>(() => {
    const saved = localStorage.getItem('quran-tajweed');
    return saved ? JSON.parse(saved) : false;
  });
  
  const [tajweedTheme, setTajweedThemeState] = useState<TajweedTheme>(() => {
    const saved = localStorage.getItem('quran-tajweed-theme');
    return saved ? getThemeById(saved) : tajweedThemes[0];
  });
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAyah, setCurrentAyah] = useState<{ surah: number; ayah: number } | null>(null);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const globalAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioEndedCallbackRef = useRef<(() => void) | null>(null);
  const [progress, setProgress] = useState<MemorizationProgress[]>(() => {
    const saved = localStorage.getItem('quran-progress');
    return saved ? JSON.parse(saved) : [];
  });

  // === Range Playback State (global) ===
  const [rangePlayback, setRangePlayback] = useState<RangePlaybackState>(INITIAL_RANGE);
  const rangeRef = useRef<RangePlaybackState>(INITIAL_RANGE);
  const playAyahForRangeRef = useRef<(surahNumber: number, ayahNumber: number) => void>(() => {});
  const userInitiatedPauseRef = useRef(false);
  const autoResumeAttemptRef = useRef(0);
  const rangeRetryRef = useRef<{ key: string; attempts: number }>({ key: '', attempts: 0 });

  // Keep ref in sync with state
  useEffect(() => {
    rangeRef.current = rangePlayback;
  }, [rangePlayback]);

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
      
      // Load translation edition
      if (profile.translation_edition && typeof profile.translation_edition === 'object' && !Array.isArray(profile.translation_edition)) {
        const editionData = profile.translation_edition as unknown as FawazEdition;
        if (editionData.id && editionData.name) {
          setSelectedEditionState(editionData);
        }
      }
      
      // Load toggles and sync to localStorage so subsequent navigations start with correct values
      setShowTransliterationState(profile.show_transliteration);
      localStorage.setItem('quran-transliteration', JSON.stringify(profile.show_transliteration));
      setShowTranslationState(profile.show_translation);
      localStorage.setItem('quran-translation', JSON.stringify(profile.show_translation));
      setUseTajweedState(profile.use_tajweed);
      localStorage.setItem('quran-tajweed', JSON.stringify(profile.use_tajweed));
      
      // Load tajweed theme
      if (profile.tajweed_theme_id) {
        setTajweedThemeState(getThemeById(profile.tajweed_theme_id));
      }
      
      // Load color scheme
      if (profile.color_scheme) {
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
      
      // Trigger re-application of background and frame
      window.dispatchEvent(new Event('frame-changed'));
      // Re-apply background
      const { backgroundImages, cssPatterns } = await import('@/components/ThemeInitializer');
      const root = document.documentElement;
      const bgId = profile.background_image || 'mosque';
      const opacity = profile.background_opacity ?? 0.6;
      const pattern = cssPatterns[bgId];
      if (pattern) {
        root.style.setProperty('--app-background-image', pattern.image);
        root.style.setProperty('--app-background-size', pattern.size);
        root.style.setProperty('--app-background-repeat', 'repeat');
        root.style.setProperty('--app-background-overlay', '0');
      } else {
        const bgSrc = backgroundImages[bgId];
        if (bgSrc) {
          root.style.setProperty('--app-background-image', `url(${bgSrc})`);
          root.style.setProperty('--app-background-overlay', String(opacity));
        } else {
          root.style.setProperty('--app-background-image', 'none');
          root.style.setProperty('--app-background-overlay', '0');
        }
        root.style.setProperty('--app-background-size', 'cover');
        root.style.setProperty('--app-background-repeat', 'no-repeat');
      }
      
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
          // No cloud data - upload localStorage data to cloud
          const localProgress = JSON.parse(localStorage.getItem('quran-progress') || '[]');
          if (localProgress.length > 0) {
            // Batch upload local progress to cloud
            Promise.all(
              localProgress.map((p: MemorizationProgress) =>
                saveProgressToCloud(
                  user.id,
                  p.surahNumber,
                  p.ayahNumber,
                  p.level,
                  new Date(p.lastReviewed),
                  new Date(p.nextReview)
                )
              )
            ).catch(err => console.error('Error uploading local progress to cloud:', err));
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

  // Handle tajweed theme change
  const setTajweedTheme = useCallback((theme: TajweedTheme) => {
    setTajweedThemeState(theme);
    localStorage.setItem('quran-tajweed-theme', theme.id);
    if (isAuthenticated) {
      updateSettings({ tajweed_theme_id: theme.id });
    }
  }, [isAuthenticated, updateSettings]);

  // Apply Tajweed theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--tajweed-ghunnah', tajweedTheme.colors.ghunnah);
    root.style.setProperty('--tajweed-ikhfa', tajweedTheme.colors.ikhfa);
    root.style.setProperty('--tajweed-idgham-ghunnah', tajweedTheme.colors.idghamGhunnah);
    root.style.setProperty('--tajweed-idgham-no-ghunnah', tajweedTheme.colors.idghamNoGhunnah);
    root.style.setProperty('--tajweed-iqlab', tajweedTheme.colors.iqlab);
    root.style.setProperty('--tajweed-qalqalah', tajweedTheme.colors.qalqalah);
    root.style.setProperty('--tajweed-madd-normal', tajweedTheme.colors.maddNormal);
    root.style.setProperty('--tajweed-madd-permissible', tajweedTheme.colors.maddPermissible);
    root.style.setProperty('--tajweed-madd-obligatory', tajweedTheme.colors.maddObligatory);
    root.style.setProperty('--tajweed-madd-necessary', tajweedTheme.colors.maddNecessary);
    root.style.setProperty('--tajweed-laam-shamsiyah', tajweedTheme.colors.laamShamsiyah);
    root.style.setProperty('--tajweed-silent', tajweedTheme.colors.silent);
    root.style.setProperty('--tajweed-hamza-wasl', tajweedTheme.colors.hamzaWasl);
    root.style.setProperty('--tajweed-tafkhim', tajweedTheme.colors.tafkhim);
  }, [tajweedTheme]);

  // === Global Audio Management ===
  const getOrCreateGlobalAudio = useCallback(() => {
    if (!globalAudioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.preload = 'auto';
      globalAudioRef.current = audio;
    }
    return globalAudioRef.current;
  }, []);

  const playAyah = useCallback(async (surahNumber: number, ayahNumber: number) => {
    const audio = getOrCreateGlobalAudio();
    userInitiatedPauseRef.current = true;
    audio.pause();
    userInitiatedPauseRef.current = false;
    audio.currentTime = 0;
    setIsAudioLoading(true);

    const audioUrl = getAudioUrl(selectedReciter.id, surahNumber, ayahNumber);

    audio.oncanplay = () => setIsAudioLoading(false);
    audio.onplay = () => {
      userInitiatedPauseRef.current = false;
      autoResumeAttemptRef.current = 0;
      setIsPlaying(true);
      setIsAudioLoading(false);
      if ('mediaSession' in navigator) {
        const surah = surahList.find(s => s.number === surahNumber);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Ayah ${ayahNumber}`,
          artist: selectedReciter.name,
          album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    };
    audio.onpause = () => {
      if (audio.ended) return;

      if (userInitiatedPauseRef.current) {
        userInitiatedPauseRef.current = false;
        setIsPlaying(false);
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
        return;
      }

      // Some mobile lockscreen transitions trigger an unexpected pause.
      // If range playback is active, auto-resume a limited number of times.
      if (rangeRef.current.active && autoResumeAttemptRef.current < 2) {
        autoResumeAttemptRef.current += 1;
        const pausedAudio = globalAudioRef.current;
        setTimeout(() => {
          if (!pausedAudio) return;
          if (rangeRef.current.active && pausedAudio.paused && !pausedAudio.ended) {
            pausedAudio.play().then(() => {
              setIsPlaying(true);
              if ('mediaSession' in navigator) {
                navigator.mediaSession.playbackState = 'playing';
              }
            }).catch(() => {
              // Ignore — retry limit handled by autoResumeAttemptRef
            });
          }
        }, 120);
        return;
      }

      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    };
    audio.onended = () => {
      // Handle range playback advancement internally
      if (rangeRef.current.active) {
        // Keep playbackState as 'playing' to prevent mobile OS from killing the session
        // Don't set isPlaying=false — the next track will start immediately
        handleRangeAudioEnded();
      } else {
        setIsPlaying(false);
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
        audioEndedCallbackRef.current?.();
      }
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setIsAudioLoading(false);
      toast.error('Could not play audio');
    };
    audio.onabort = () => {
      setIsPlaying(false);
      setIsAudioLoading(false);
    };

    setCurrentAyah({ surah: surahNumber, ayah: ayahNumber });
    audio.src = audioUrl;
    audio.load();

    try {
      await audio.play();
    } catch (error) {
      setIsAudioLoading(false);
      setIsPlaying(false);
      if (error instanceof Error && error.name === 'NotAllowedError') {
        toast.error('Tap the play button to enable audio');
      } else {
        toast.error('Could not play audio');
      }
    }
  }, [selectedReciter.id, selectedReciter.name, getOrCreateGlobalAudio]);

  // Internal handler for range playback audio ended
  // Uses refs to avoid stale closures — called from onended which captures a single reference
  const handleRangeAudioEnded = useCallback(() => {
    const r = rangeRef.current;
    if (!r.active) return;

    // Check if we need to repeat the current ayah
    if (r.currentRepeat < r.repeatCount) {
      const newState = { ...r, currentRepeat: r.currentRepeat + 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, r.current);
      return;
    }

    // Done repeating current ayah, move to next
    const nextAyah = r.current + 1;

    if (nextAyah <= r.end) {
      const newState = { ...r, current: nextAyah, currentRepeat: 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, nextAyah);
    } else if (r.loop) {
      const newState = { ...r, current: r.start, currentRepeat: 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, r.start);
    } else if (r.continueNextSurah) {
      // Continue to next surah — works even when SurahPage is not mounted
      const currentSurahNum = r.surahNumber;
      if (currentSurahNum < 114) {
        const nextSurah = surahList.find(s => s.number === currentSurahNum + 1);
        const nextTotalAyahs = nextSurah?.numberOfAyahs || 0;
        if (nextTotalAyahs > 0) {
          const newState: RangePlaybackState = {
            active: true,
            surahNumber: currentSurahNum + 1,
            start: 1,
            end: nextTotalAyahs,
            current: 1,
            loop: false,
            repeatCount: r.repeatCount,
            currentRepeat: 1,
            continueNextSurah: true,
          };
          rangeRef.current = newState;
          setRangePlayback(newState);
          console.log(`[RangePlayback] Continuing to surah ${currentSurahNum + 1} (${nextTotalAyahs} ayahs)`);
          // Notify SurahPage to navigate if mounted
          window.dispatchEvent(new CustomEvent('navigate-surah', { detail: currentSurahNum + 1 }));
          // Start playing regardless of navigation
          playAyahForRangeRef.current(currentSurahNum + 1, 1);
        } else {
          const newState = { ...INITIAL_RANGE };
          rangeRef.current = newState;
          setRangePlayback(newState);
          toast.success('Finished playing — last surah reached');
        }
      } else {
        const newState = { ...INITIAL_RANGE };
        rangeRef.current = newState;
        setRangePlayback(newState);
        toast.success('Finished playing — last surah reached');
      }
    } else {
      const newState = { ...INITIAL_RANGE };
      rangeRef.current = newState;
      setRangePlayback(newState);
      toast.success('Finished playing selected range');
    }
  }, []);

  // Helper to play an ayah within range — plays IMMEDIATELY (no microtask delay)
  // to keep the audio session alive on mobile lockscreens
  const playAyahForRange = useCallback((surahNumber: number, ayahNumber: number) => {
    const audio = getOrCreateGlobalAudio();
    // Don't pause — reuse the same element to keep the session alive
    audio.currentTime = 0;
    setIsAudioLoading(true);

    const audioUrl = getAudioUrl(selectedReciter.id, surahNumber, ayahNumber);

    setCurrentAyah({ surah: surahNumber, ayah: ayahNumber });

    // Update MediaSession metadata for lock screen BEFORE loading
    if ('mediaSession' in navigator) {
      const surah = surahList.find(s => s.number === surahNumber);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Ayah ${ayahNumber}`,
        artist: selectedReciter.name,
        album: surah ? `${surah.englishName} (${surah.name})` : `Surah ${surahNumber}`,
      });
      navigator.mediaSession.playbackState = 'playing';
    }

    audio.src = audioUrl;
    audio.play().then(() => {
      rangeRetryRef.current = { key: '', attempts: 0 };
      userInitiatedPauseRef.current = false;
      autoResumeAttemptRef.current = 0;
      setIsPlaying(true);
      setIsAudioLoading(false);
    }).catch(() => {
      const retryKey = `${surahNumber}:${ayahNumber}`;

      if (rangeRef.current.active) {
        if (rangeRetryRef.current.key !== retryKey) {
          rangeRetryRef.current = { key: retryKey, attempts: 1 };
        } else {
          rangeRetryRef.current = {
            key: retryKey,
            attempts: rangeRetryRef.current.attempts + 1,
          };
        }

        if (rangeRetryRef.current.attempts <= 2) {
          setTimeout(() => {
            const r = rangeRef.current;
            if (r.active && r.surahNumber === surahNumber && r.current === ayahNumber) {
              playAyahForRangeRef.current(surahNumber, ayahNumber);
            }
          }, 250);
          return;
        }
      }

      setIsAudioLoading(false);
      setIsPlaying(false);
    });
  }, [selectedReciter.id, selectedReciter.name, getOrCreateGlobalAudio]);

  // Keep ref in sync so the stable handleRangeAudioEnded always uses the latest playAyahForRange
  useEffect(() => {
    playAyahForRangeRef.current = playAyahForRange;
  }, [playAyahForRange]);

  const pauseAudio = useCallback(() => {
    if (globalAudioRef.current) {
      userInitiatedPauseRef.current = true;
      globalAudioRef.current.pause();
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    }
  }, []);

  const resumeAudio = useCallback(() => {
    if (globalAudioRef.current && globalAudioRef.current.src) {
      globalAudioRef.current.play().catch(() => {});
      setIsPlaying(true);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    }
  }, []);

  const stopAudio = useCallback(() => {
    if (globalAudioRef.current) {
      userInitiatedPauseRef.current = true;
      globalAudioRef.current.pause();
      globalAudioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentAyah(null);
    // Also stop range playback
    rangeRef.current = { ...INITIAL_RANGE };
    setRangePlayback({ ...INITIAL_RANGE });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
    }
  }, []);

  const setAudioEndedCallback = useCallback((cb: (() => void) | null) => {
    audioEndedCallbackRef.current = cb;
  }, []);

  // === Range Playback Controls ===
  const startRangePlayback = useCallback((surahNumber: number, start: number, end: number, loop: boolean, repeatCount: number = 1, continueNextSurah: boolean = false) => {
    const newState: RangePlaybackState = {
      active: true,
      surahNumber,
      start,
      end,
      current: start,
      loop,
      repeatCount,
      currentRepeat: 1,
      continueNextSurah,
    };
    rangeRef.current = newState;
    setRangePlayback(newState);
    playAyah(surahNumber, start);

    const repeatInfo = repeatCount > 1 ? ` • ${repeatCount}x each` : '';
    const nextSurahInfo = continueNextSurah ? ' → next surah' : '';
    toast.info(`Playing ayahs ${start} to ${end}${loop ? ' (looping)' : ''}${repeatInfo}${nextSurahInfo}`);
  }, [playAyah]);

  const pauseRangePlayback = useCallback(() => {
    pauseAudio();
    // Keep range state but mark as paused
    const newState = { ...rangeRef.current, active: false };
    rangeRef.current = newState;
    setRangePlayback(newState);
  }, [pauseAudio]);

  const resumeRangePlayback = useCallback(() => {
    const r = rangeRef.current;
    if (r.surahNumber > 0) {
      const newState = { ...r, active: true };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyah(r.surahNumber, r.current);
    }
  }, [playAyah]);

  const stopRangePlayback = useCallback(() => {
    pauseAudio();
    rangeRef.current = { ...INITIAL_RANGE };
    setRangePlayback({ ...INITIAL_RANGE });
  }, [pauseAudio]);

  // Skip to next ayah in range
  const skipNextAyah = useCallback(() => {
    const r = rangeRef.current;
    if (!r.surahNumber) return;
    const nextAyah = r.current + 1;
    if (nextAyah <= r.end) {
      const newState = { ...r, active: true, current: nextAyah, currentRepeat: 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, nextAyah);
    } else if (r.loop) {
      const newState = { ...r, active: true, current: r.start, currentRepeat: 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, r.start);
    }
  }, []);

  // Skip to previous ayah in range
  const skipPrevAyah = useCallback(() => {
    const r = rangeRef.current;
    if (!r.surahNumber) return;
    const prevAyah = r.current - 1;
    if (prevAyah >= r.start) {
      const newState = { ...r, active: true, current: prevAyah, currentRepeat: 1 };
      rangeRef.current = newState;
      setRangePlayback(newState);
      playAyahForRangeRef.current(r.surahNumber, prevAyah);
    }
  }, []);

  // Media Session lock screen controls
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('pause', () => pauseAudio());
      navigator.mediaSession.setActionHandler('play', () => {
        if (rangeRef.current.surahNumber > 0 && !rangeRef.current.active) {
          resumeRangePlayback();
        } else {
          resumeAudio();
        }
      });
      // Don't register 'stop' — mobile OS sends this when swiping away the notification,
      // which kills the audio session during range playback on lockscreen
      navigator.mediaSession.setActionHandler('stop', null);
      navigator.mediaSession.setActionHandler('nexttrack', () => skipNextAyah());
      navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevAyah());
    }
  }, [pauseAudio, resumeAudio, resumeRangePlayback, stopAudio, skipNextAyah, skipPrevAyah]);

  const updateProgress = useCallback((surahNumber: number, ayahNumber: number, level: number) => {
    setProgress(prev => {
      const existing = prev.findIndex(p => p.surahNumber === surahNumber && p.ayahNumber === ayahNumber);
      const previousLevel = existing >= 0 ? prev[existing].level : 0;
      const now = new Date();
      // Tighter spaced repetition intervals: 4h, 1d, 3d, 7d, 14d
      const intervalHours = [0, 4, 24, 72, 168, 336][Math.min(level, 5)] || 4;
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

      // Track newly learned ayahs for charts (when going from 0 to 1+)
      if (previousLevel === 0 && level >= 1) {
        updateDailyStats(0, 0, 1);
      }

      localStorage.setItem('quran-progress', JSON.stringify(updated));

      // Sync to cloud
      if (isAuthenticated && user) {
        saveProgressToCloud(user.id, surahNumber, ayahNumber, level, now, nextReview)
          .catch(err => console.error('Error syncing progress to cloud:', err));
      }

      return updated;
    });
  }, [isAuthenticated, user]);

  const clearAllProgress = useCallback(async () => {
    setProgress([]);
    localStorage.removeItem('quran-progress');
    if (isAuthenticated && user) {
      await deleteProgressFromCloud(user.id);
    }
  }, [isAuthenticated, user]);

  return (
    <QuranContext.Provider
      value={{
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
        tajweedTheme,
        setTajweedTheme,
        isPlaying,
        setIsPlaying,
        currentAyah,
        setCurrentAyah,
        playAyah,
        pauseAudio,
        resumeAudio,
        stopAudio,
        isAudioLoading,
        setAudioEndedCallback,
        rangePlayback,
        startRangePlayback,
        pauseRangePlayback,
        resumeRangePlayback,
        stopRangePlayback,
        skipNextAyah,
        skipPrevAyah,
        progress,
        updateProgress,
        clearAllProgress,
        reciters,
        tajweedThemes,
      }}
    >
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
