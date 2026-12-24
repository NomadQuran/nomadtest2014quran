import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Bookmark, Pin, Share2, Play, CheckCircle2, Sparkles, BookOpen, Users, Layers, Volume2, ArrowRight, RotateCcw as RotateCcwIcon, X, Check, Mic, GraduationCap, Lightbulb, MessageCircle, Swords, Flag, Flame, Trophy, ChevronRight, Send, UserPlus, Clock, Activity } from 'lucide-react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import HSLColorPicker from '@/components/settings/theme/HSLColorPicker';
import { useProfile } from '@/context/ProfileContext';
import {
  loadSurahTheme,
  saveSurahTheme,
  applySurahThemeToDom,
  resetSurahTheme,
  DEFAULT_SURAH_THEME,
  SURAH_THEME_VAR_MAP,
  STORAGE_KEY as SURAH_THEME_STORAGE_KEY,
  type SurahThemeColors,
} from '@/lib/surahTheme';
import { resolveVarsToHslTriplets } from '@/lib/themeResolver';
import {
  loadLearnStudioTheme,
  saveLearnStudioTheme,
  applyLearnStudioThemeToDom,
  resetLearnStudioTheme,
  DEFAULT_LEARN_STUDIO_THEME,
  LEARN_STUDIO_VAR_MAP,
  LEARN_STUDIO_STORAGE_KEY,
  type LearnStudioTheme,
} from '@/lib/learnStudioTheme';
import {
  loadFriendsStudioTheme,
  saveFriendsStudioTheme,
  applyFriendsStudioThemeToDom,
  resetFriendsStudioTheme,
  DEFAULT_FRIENDS_STUDIO_THEME,
  FRIENDS_STUDIO_VAR_MAP,
  FRIENDS_STUDIO_STORAGE_KEY,
  type FriendsStudioTheme,
} from '@/lib/friendsStudioTheme';
import {
  loadMainAppTheme,
  saveMainAppTheme,
  applyMainAppThemeToDom,
  resetMainAppTheme,
  DEFAULT_MAIN_APP_THEME,
  MAIN_APP_VAR_MAP,
  type MainAppTheme,
} from '@/lib/mainAppTheme';
import {
  loadOpacityMap,
  saveOpacityMap,
  applyOpacityMapToDom,
  resetOpacityMap,
  type ComponentOpacityMap,
  type OpacityKey,
} from '@/lib/componentOpacity';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';

interface SurahThemeEditorProps {
  open: boolean;
  onClose: () => void;
}

type MainTab = 'surah' | 'learn' | 'friends' | 'main';
type SurahSubTab = 'card' | 'ayah' | 'header';
type LearnSubTab =
  | 'practice' | 'review' | 'surahCard' | 'courseCard'
  | 'quiz' | 'flashFront' | 'flashBack' | 'fill' | 'recitation';
type FriendsSubTab =
  | 'friend' | 'request' | 'activity' | 'challenge' | 'league' | 'chat';
type MainSubTab = 'brand' | 'surfaces' | 'text';

interface FieldDef<K extends string> { key: K; label: string }

// ── Surah field definitions ────────────────────────────────────────
const SURAH_CARD_FIELDS: FieldDef<keyof SurahThemeColors>[] = [
  { key: 'cardBg', label: 'Card Background' },
  { key: 'cardBorder', label: 'Card Border' },
  { key: 'cardBadge', label: 'Number Badge' },
  { key: 'cardBadgeText', label: 'Number Text' },
  { key: 'cardBadgeBookmarked', label: 'Number Badge (Bookmarked)' },
  { key: 'cardTitle', label: 'English Name' },
  { key: 'cardSubtitle', label: 'Translation / Verse Count' },
  { key: 'cardArabicName', label: 'Arabic Name' },
  { key: 'cardArabicNameBookmarked', label: 'Arabic Name (Bookmarked)' },
  { key: 'cardRevelationBadgeBg', label: 'Revelation Pill Background' },
  { key: 'cardRevelationBadgeText', label: 'Revelation Pill Text' },
  { key: 'cardBookmarkIcon', label: 'Bookmark Icon' },
  { key: 'cardBookmarkIconActive', label: 'Bookmark Icon (Active)' },
];

const AYAH_CARD_FIELDS: FieldDef<keyof SurahThemeColors>[] = [
  { key: 'ayahBg', label: 'Card Background' },
  { key: 'ayahBorder', label: 'Card Border' },
  { key: 'ayahNumberBg', label: 'Number Badge' },
  { key: 'ayahNumberText', label: 'Number Text' },
  { key: 'ayahNumberBgMemorized', label: 'Number Badge (Memorized)' },
  { key: 'ayahNumberTextMemorized', label: 'Number Text (Memorized)' },
  { key: 'ayahNumberBgPinned', label: 'Number Badge (Pinned)' },
  { key: 'ayahNumberTextPinned', label: 'Number Text (Pinned)' },
  { key: 'ayahMemorizedBadgeBg', label: 'Memorized Pill Background' },
  { key: 'ayahMemorizedBadgeText', label: 'Memorized Pill Text' },
  { key: 'ayahMasteredIcon', label: 'Mastered ✓ Icon' },
  { key: 'ayahArabicText', label: 'Arabic Text' },
  { key: 'ayahTranslationText', label: 'Translation Text' },
  { key: 'ayahTransliterationText', label: 'Transliteration Text' },
  { key: 'ayahIconMemorize', label: 'Icon — Memorize' },
  { key: 'ayahIconMemorizeActive', label: 'Icon — Memorize (Active)' },
  { key: 'ayahIconPin', label: 'Icon — Pin' },
  { key: 'ayahIconPinActive', label: 'Icon — Pin (Active)' },
  { key: 'ayahIconShare', label: 'Icon — Share' },
  { key: 'ayahIconPlay', label: 'Icon — Play' },
  { key: 'ayahIconPlayActive', label: 'Icon — Play (Active)' },
];

const HEADER_FIELDS: FieldDef<keyof SurahThemeColors>[] = [
  { key: 'headerBg', label: 'Header Background' },
  { key: 'headerArabicName', label: 'Arabic Surah Name' },
  { key: 'headerSummary', label: 'Summary / Subtitle' },
];

// ── Learn field definitions ────────────────────────────────────────
const LEARN_FIELDS: Record<LearnSubTab, FieldDef<keyof LearnStudioTheme>[]> = {
  practice: [
    { key: 'practiceBg', label: 'Card Background' },
    { key: 'practiceBorder', label: 'Card Border' },
    { key: 'practiceTitle', label: 'Title Text' },
    { key: 'practiceSubtitle', label: 'Subtitle Text' },
    { key: 'practiceIcon', label: 'Play Icon' },
  ],
  review: [
    { key: 'reviewBg', label: 'Card Background' },
    { key: 'reviewBorder', label: 'Card Border' },
    { key: 'reviewTitle', label: 'Title Text' },
    { key: 'reviewSubtitle', label: 'Subtitle Text' },
    { key: 'reviewIcon', label: 'Refresh Icon' },
    { key: 'reviewBadgeBg', label: 'Count Badge Background' },
    { key: 'reviewBadgeText', label: 'Count Badge Text' },
  ],
  surahCard: [
    { key: 'surahCardBg', label: 'Card Background' },
    { key: 'surahCardBorder', label: 'Card Border' },
    { key: 'surahCardArabic', label: 'Arabic Name' },
    { key: 'surahCardEnglish', label: 'English Name' },
    { key: 'surahCardVerses', label: 'Verses Count' },
    { key: 'surahCardArrow', label: 'Arrow Icon' },
    { key: 'surahCardProgress', label: 'Progress Bar' },
  ],
  courseCard: [
    { key: 'courseCardBg', label: 'Card Background' },
    { key: 'courseCardBorder', label: 'Card Border' },
    { key: 'courseCardTitle', label: 'Title Text' },
    { key: 'courseCardSubtitle', label: 'Subtitle Text' },
    { key: 'courseCardArrow', label: 'Arrow Icon' },
  ],
  quiz: [
    { key: 'quizBg', label: 'Card Background' },
    { key: 'quizBorder', label: 'Card Border' },
    { key: 'quizHeader', label: 'Header / Reference Text' },
    { key: 'quizPrompt', label: 'Prompt Text' },
    { key: 'quizArabic', label: 'Arabic Text' },
    { key: 'quizTranslation', label: 'Translation Text' },
    { key: 'quizTransliteration', label: 'Transliteration Text' },
    { key: 'quizChoiceBg', label: 'Choice Background' },
    { key: 'quizChoiceBorder', label: 'Choice Border' },
    { key: 'quizChoiceText', label: 'Choice Text' },
    { key: 'quizPlayBg', label: 'Play Button Background' },
    { key: 'quizPlayIcon', label: 'Play Button Icon' },
    { key: 'quizHint', label: 'Hint Text' },
  ],
  flashFront: [
    { key: 'flashFrontBg', label: 'Card Background' },
    { key: 'flashFrontBorder', label: 'Card Border' },
    { key: 'flashFrontHeader', label: 'Header / Reference' },
    { key: 'flashFrontArabic', label: 'Arabic Text' },
    { key: 'flashFrontTransliteration', label: 'Transliteration Text' },
    { key: 'flashFrontIcon', label: 'Audio Icon' },
    { key: 'flashFrontHint', label: '"Tap to reveal" Hint' },
  ],
  flashBack: [
    { key: 'flashBackBg', label: 'Card Background' },
    { key: 'flashBackHeader', label: 'Header / Reference' },
    { key: 'flashBackTransliteration', label: 'Transliteration Text' },
    { key: 'flashBackTranslation', label: 'Translation Text' },
    { key: 'flashBackAgainBg', label: 'Again Button Background' },
    { key: 'flashBackAgainText', label: 'Again Button Text' },
    { key: 'flashBackGotItBg', label: 'Got It Button Background' },
    { key: 'flashBackGotItText', label: 'Got It Button Text' },
  ],
  fill: [
    { key: 'fillBg', label: 'Card Background' },
    { key: 'fillBorder', label: 'Card Border' },
    { key: 'fillHeader', label: 'Header / Reference' },
    { key: 'fillPrompt', label: 'Prompt Text' },
    { key: 'fillWordBg', label: 'Word Background' },
    { key: 'fillWordBorder', label: 'Word Border' },
    { key: 'fillWordText', label: 'Word Text' },
    { key: 'fillHiddenBg', label: 'Hidden Word Background' },
    { key: 'fillHiddenBorder', label: 'Hidden Word Border' },
    { key: 'fillTransliteration', label: 'Transliteration Text' },
    { key: 'fillChoiceBg', label: 'Choice Background' },
    { key: 'fillChoiceBorder', label: 'Choice Border' },
    { key: 'fillChoiceText', label: 'Choice Text' },
    { key: 'fillIcon', label: 'Audio Icon' },
  ],
  recitation: [
    { key: 'recitationBg', label: 'Card Background' },
    { key: 'recitationBorder', label: 'Card Border' },
    { key: 'recitationInstructionBg', label: 'Instructions Background' },
    { key: 'recitationInstructionText', label: 'Instructions Text' },
    { key: 'recitationArabic', label: 'Arabic Text' },
    { key: 'recitationTransliteration', label: 'Transliteration Text' },
    { key: 'recitationListenBg', label: 'Listen Button Background' },
    { key: 'recitationListenText', label: 'Listen Button Text' },
    { key: 'recitationAgainBg', label: 'Try Again Button' },
    { key: 'recitationGotItBg', label: 'Got It Button' },
    { key: 'recitationFooterText', label: 'Footer Text' },
  ],
};

// ── Friends field definitions ──────────────────────────────────────
const FRIENDS_FIELDS: Record<FriendsSubTab, FieldDef<keyof FriendsStudioTheme>[]> = {
  friend: [
    { key: 'friendBg', label: 'Card Background' },
    { key: 'friendBorder', label: 'Card Border' },
    { key: 'friendAvatarBg', label: 'Avatar Background' },
    { key: 'friendAvatarText', label: 'Avatar Initial' },
    { key: 'friendUsername', label: 'Username' },
    { key: 'friendMeta', label: 'Meta (Lvl / XP)' },
    { key: 'friendStreakIcon', label: 'Streak Flame' },
    { key: 'friendIconMessage', label: 'Message Icon' },
    { key: 'friendIconChallenge', label: 'Challenge Icon' },
    { key: 'friendIconReport', label: 'Report Icon' },
    { key: 'friendAddBg', label: 'Add Friend Button' },
    { key: 'friendAddText', label: 'Add Friend Text' },
  ],
  request: [
    { key: 'requestBg', label: 'Card Background' },
    { key: 'requestBorder', label: 'Card Border' },
    { key: 'requestUsername', label: 'Username' },
    { key: 'requestSubtitle', label: 'Subtitle' },
    { key: 'requestAcceptBg', label: 'Accept Button Bg' },
    { key: 'requestAcceptIcon', label: 'Accept Icon' },
    { key: 'requestDeclineBg', label: 'Decline Button Bg' },
    { key: 'requestDeclineIcon', label: 'Decline Icon' },
    { key: 'requestPendingBadgeBg', label: 'Pending Badge Bg' },
    { key: 'requestPendingBadgeText', label: 'Pending Badge Text' },
  ],
  activity: [
    { key: 'activityBg', label: 'Card Background' },
    { key: 'activityBorder', label: 'Card Border' },
    { key: 'activityAvatarBg', label: 'Avatar Background' },
    { key: 'activityUsername', label: 'Username' },
    { key: 'activityText', label: 'Event Text' },
    { key: 'activityTimestamp', label: 'Timestamp' },
    { key: 'activityIcon', label: 'Event Icon' },
  ],
  challenge: [
    { key: 'challengeBg', label: 'Card Background' },
    { key: 'challengeBorder', label: 'Card Border' },
    { key: 'challengeUsername', label: 'Opponent Username' },
    { key: 'challengeSubtitle', label: 'Subtitle (Surah / Qs)' },
    { key: 'challengeBadgeBg', label: 'Status Badge Bg' },
    { key: 'challengeBadgeText', label: 'Status Badge Text' },
    { key: 'challengeScoreBg', label: 'Score Box Bg' },
    { key: 'challengeScoreText', label: 'Score Value' },
    { key: 'challengeScoreLabel', label: 'Score Label' },
    { key: 'challengeCtaBg', label: 'Play CTA Bg' },
    { key: 'challengeCtaText', label: 'Play CTA Text' },
  ],
  league: [
    { key: 'leagueBg', label: 'Card Background' },
    { key: 'leagueBorder', label: 'Card Border' },
    { key: 'leagueIconBg', label: 'Trophy Tile Bg' },
    { key: 'leagueIcon', label: 'Trophy Icon' },
    { key: 'leagueName', label: 'League Name' },
    { key: 'leagueMeta', label: 'Creator / Members' },
    { key: 'leagueBadgeBg', label: 'Count Badge Bg' },
    { key: 'leagueBadgeText', label: 'Count Badge Text' },
  ],
  chat: [
    { key: 'chatHeaderBg', label: 'Header Background' },
    { key: 'chatHeaderText', label: 'Header Text' },
    { key: 'chatMineBg', label: 'My Bubble Bg' },
    { key: 'chatMineText', label: 'My Bubble Text' },
    { key: 'chatMineTimestamp', label: 'My Timestamp' },
    { key: 'chatTheirsBg', label: 'Their Bubble Bg' },
    { key: 'chatTheirsBorder', label: 'Their Bubble Border' },
    { key: 'chatTheirsText', label: 'Their Bubble Text' },
    { key: 'chatTheirsTimestamp', label: 'Their Timestamp' },
    { key: 'chatInputBg', label: 'Input Background' },
    { key: 'chatInputText', label: 'Input Text' },
    { key: 'chatSendBg', label: 'Send Button Bg' },
    { key: 'chatSendIcon', label: 'Send Icon' },
  ],
};

// ── Main app field definitions ─────────────────────────────────────
const MAIN_FIELDS: Record<MainSubTab, FieldDef<keyof MainAppTheme>[]> = {
  brand: [
    { key: 'primary', label: 'Primary' },
    { key: 'secondary', label: 'Secondary' },
    { key: 'accent', label: 'Accent' },
  ],
  surfaces: [
    { key: 'background', label: 'App Background' },
    { key: 'card', label: 'Card' },
    { key: 'muted', label: 'Muted Surface' },
    { key: 'border', label: 'Border / Input' },
  ],
  text: [
    { key: 'foreground', label: 'Foreground Text' },
    { key: 'mutedForeground', label: 'Muted Text' },
  ],
};

const SurahThemeEditor: React.FC<SurahThemeEditorProps> = ({ open, onClose }) => {
  const { isAuthenticated, updateSettings } = useProfile();
  const [surahTheme, setSurahTheme] = useState<SurahThemeColors>(() => loadSurahTheme());
  const [learnTheme, setLearnTheme] = useState<LearnStudioTheme>(() => loadLearnStudioTheme());
  const [friendsTheme, setFriendsTheme] = useState<FriendsStudioTheme>(() => loadFriendsStudioTheme());
  const [mainAppTheme, setMainAppTheme] = useState<MainAppTheme>(() => loadMainAppTheme());
  const [mainTab, setMainTab] = useState<MainTab>('surah');
  const [surahSubTab, setSurahSubTab] = useState<SurahSubTab>('card');
  const [learnSubTab, setLearnSubTab] = useState<LearnSubTab>('quiz');
  const [friendsSubTab, setFriendsSubTab] = useState<FriendsSubTab>('friend');
  const [mainSubTab, setMainSubTab] = useState<MainSubTab>('brand');
  const [opacityMap, setOpacityMap] = useState<ComponentOpacityMap>(() => loadOpacityMap());

  // When the editor opens, reseed swatches for any section the user has NOT
  // customized yet by resolving the currently active preset scheme's CSS
  // variables. This way the initial pickers reflect the chosen scheme
  // (e.g. blue, orange) instead of the hard-coded green defaults.
  useEffect(() => {
    if (!open) return;
    // Defer one frame so scheme vars are guaranteed applied.
    const raf = requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(SURAH_THEME_STORAGE_KEY) === null) {
          const resolved = resolveVarsToHslTriplets(SURAH_THEME_VAR_MAP);
          setSurahTheme((p) => ({ ...p, ...resolved }));
        }
        if (localStorage.getItem(LEARN_STUDIO_STORAGE_KEY) === null) {
          const resolved = resolveVarsToHslTriplets(LEARN_STUDIO_VAR_MAP);
          setLearnTheme((p) => ({ ...p, ...resolved }));
        }
        if (localStorage.getItem(FRIENDS_STUDIO_STORAGE_KEY) === null) {
          const resolved = resolveVarsToHslTriplets(FRIENDS_STUDIO_VAR_MAP);
          setFriendsTheme((p) => ({ ...p, ...resolved }));
        }
        if (localStorage.getItem('unified-theme-colors') === null) {
          const resolved = resolveVarsToHslTriplets(MAIN_APP_VAR_MAP);
          setMainAppTheme((p) => ({ ...p, ...resolved }));
        }
      } catch {
        /* ignore */
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  // Apply + persist component opacities
  useEffect(() => {
    applyOpacityMapToDom(opacityMap);
    saveOpacityMap(opacityMap);
  }, [opacityMap]);

  const setOpacity = (key: OpacityKey, value: number) =>
    setOpacityMap((p) => {
      const next = { ...p, [key]: value };
      saveOpacityMap(next);
      applyOpacityMapToDom(next);
      return next;
    });

  const getCurrentOpacityKey = (): OpacityKey | null => {
    if (mainTab === 'surah') {
      return surahSubTab === 'card' ? 'surah-card'
        : surahSubTab === 'ayah' ? 'surah-ayah' : 'surah-header';
    }
    if (mainTab === 'learn') {
      const m: Record<LearnSubTab, OpacityKey> = {
        practice: 'learn-practice', review: 'learn-review',
        surahCard: 'learn-surah', courseCard: 'learn-course',
        quiz: 'learn-quiz', flashFront: 'learn-flash-front',
        flashBack: 'learn-flash-back', fill: 'learn-fill',
        recitation: 'learn-recitation',
      };
      return m[learnSubTab];
    }
    if (mainTab === 'friends') {
      const m: Record<FriendsSubTab, OpacityKey> = {
        friend: 'friends-friend', request: 'friends-request',
        activity: 'friends-activity', challenge: 'friends-challenge',
        league: 'friends-league', chat: 'friends-chat',
      };
      return m[friendsSubTab];
    }
    return null;
  };

  // Apply + persist surah — only after a user-initiated change so merely
  // opening the editor doesn't lock the user into the default palette
  // for every color scheme.
  const surahDirty = useRef(false);
  useEffect(() => {
    if (!surahDirty.current) return;
    applySurahThemeToDom(surahTheme);
    saveSurahTheme(surahTheme);
  }, [surahTheme]);

  const learnDirty = useRef(false);
  useEffect(() => {
    if (!learnDirty.current) return;
    applyLearnStudioThemeToDom(learnTheme);
    saveLearnStudioTheme(learnTheme);
  }, [learnTheme]);

  const friendsDirty = useRef(false);
  useEffect(() => {
    if (!friendsDirty.current) return;
    applyFriendsStudioThemeToDom(friendsTheme);
    saveFriendsStudioTheme(friendsTheme);
  }, [friendsTheme]);

  const mainDirty = useRef(false);
  useEffect(() => {
    if (!mainDirty.current) return;
    applyMainAppThemeToDom(mainAppTheme);
    saveMainAppTheme(mainAppTheme);
  }, [mainAppTheme]);

  // Debounced cloud sync
  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      updateSettings({
        surah_theme: surahTheme as any,
        learn_studio_theme: learnTheme as any,
        friends_studio_theme: friendsTheme as any,
        main_app_theme: mainAppTheme as any,
      } as any);
    }, 600);
    return () => clearTimeout(t);
  }, [surahTheme, learnTheme, friendsTheme, mainAppTheme, isAuthenticated, updateSettings]);

  const updateSurah = (key: keyof SurahThemeColors, value: string) => {
    surahDirty.current = true;
    setSurahTheme((p) => ({ ...p, [key]: value }));
  };
  const updateLearn = (key: keyof LearnStudioTheme, value: string) => {
    learnDirty.current = true;
    setLearnTheme((p) => ({ ...p, [key]: value }));
  };
  const updateFriends = (key: keyof FriendsStudioTheme, value: string) => {
    friendsDirty.current = true;
    setFriendsTheme((p) => ({ ...p, [key]: value }));
  };
  const updateMainApp = (key: keyof MainAppTheme, value: string) => {
    mainDirty.current = true;
    setMainAppTheme((p) => ({ ...p, [key]: value }));
  };

  const resetCurrent = () => {
    if (mainTab === 'surah') {
      const fields = surahSubTab === 'card' ? SURAH_CARD_FIELDS
        : surahSubTab === 'ayah' ? AYAH_CARD_FIELDS : HEADER_FIELDS;
      surahDirty.current = true;
      setSurahTheme((prev) => {
        const next = { ...prev };
        fields.forEach((f) => { (next as any)[f.key] = DEFAULT_SURAH_THEME[f.key]; });
        return next;
      });
    } else if (mainTab === 'learn') {
      const fields = LEARN_FIELDS[learnSubTab];
      learnDirty.current = true;
      setLearnTheme((prev) => {
        const next = { ...prev };
        fields.forEach((f) => { (next as any)[f.key] = DEFAULT_LEARN_STUDIO_THEME[f.key]; });
        return next;
      });
    } else if (mainTab === 'friends') {
      const fields = FRIENDS_FIELDS[friendsSubTab];
      friendsDirty.current = true;
      setFriendsTheme((prev) => {
        const next = { ...prev };
        fields.forEach((f) => { (next as any)[f.key] = DEFAULT_FRIENDS_STUDIO_THEME[f.key]; });
        return next;
      });
    } else if (mainTab === 'main') {
      const fields = MAIN_FIELDS[mainSubTab];
      mainDirty.current = true;
      setMainAppTheme((prev) => {
        const next = { ...prev };
        fields.forEach((f) => { (next as any)[f.key] = DEFAULT_MAIN_APP_THEME[f.key]; });
        return next;
      });
    }
    toast.success('Reset section colors');
  };

  const resetAll = () => {
    if (mainTab === 'learn') {
      learnDirty.current = true;
      setLearnTheme(resetLearnStudioTheme());
      toast.success('Reset all Learn colors');
    } else if (mainTab === 'friends') {
      friendsDirty.current = true;
      setFriendsTheme(resetFriendsStudioTheme());
      toast.success('Reset all Friends colors');
    } else if (mainTab === 'main') {
      mainDirty.current = true;
      setMainAppTheme(resetMainAppTheme());
      toast.success('Reset all Main colors');
    } else {
      surahDirty.current = true;
      setSurahTheme(resetSurahTheme());
      toast.success('Reset all Surah colors');
    }
  };

  const surahFields = useMemo(() => {
    if (surahSubTab === 'card') return SURAH_CARD_FIELDS;
    if (surahSubTab === 'ayah') return AYAH_CARD_FIELDS;
    return HEADER_FIELDS;
  }, [surahSubTab]);

  if (!open) return null;

  const mainTabs: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'surah', label: 'Surah', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'learn', label: 'Learn', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'friends', label: 'Friends', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'main', label: 'Main', icon: <Layers className="w-3.5 h-3.5" /> },
  ];

  const surahSubTabs: { id: SurahSubTab; label: string }[] = [
    { id: 'card', label: 'Surah Card' },
    { id: 'ayah', label: 'Ayah Card' },
    { id: 'header', label: 'Header' },
  ];

  const learnSubTabs: { id: LearnSubTab; label: string }[] = [
    { id: 'practice', label: 'Practice Card' },
    { id: 'review', label: 'Review Card' },
    { id: 'surahCard', label: 'Surah Cards' },
    { id: 'courseCard', label: 'Course Cards' },
    { id: 'quiz', label: 'Quiz Card' },
    { id: 'flashFront', label: 'Flashcard Front' },
    { id: 'flashBack', label: 'Flashcard Back' },
    { id: 'fill', label: 'Fill in Blank' },
    { id: 'recitation', label: 'Recitation' },
  ];

  const friendsSubTabs: { id: FriendsSubTab; label: string }[] = [
    { id: 'friend', label: 'Friend Card' },
    { id: 'request', label: 'Request Card' },
    { id: 'activity', label: 'Activity' },
    { id: 'challenge', label: 'Battle Card' },
    { id: 'league', label: 'League Card' },
    { id: 'chat', label: 'Chat Bubble' },
  ];

  const mainSubTabs: { id: MainSubTab; label: string }[] = [
    { id: 'brand', label: 'Brand' },
    { id: 'surfaces', label: 'Surfaces' },
    { id: 'text', label: 'Text' },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[300] bg-app flex flex-col scrollbar-none"
      style={{ overscrollBehavior: 'contain' }}
    >
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 py-3 border-b border-border/60 bg-card/50 backdrop-blur-xl">
        <button onClick={onClose} className="p-2 -ml-1 rounded-lg hover:bg-muted/60 transition-colors" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-semibold flex-1">Theme Studio</h2>
        <button
          onClick={resetAll}
          className="text-xs px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset all
        </button>
      </div>

      {/* Main tabs */}
      <div className="grid grid-cols-4 gap-1 p-2 border-b border-border/60 bg-card/40 backdrop-blur-xl">
        {mainTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setMainTab(tab.id)}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all',
              mainTab === tab.id
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {mainTab === 'surah' && (
        <>
          <div className="grid grid-cols-3 gap-1 px-2 pt-2 bg-card/40 backdrop-blur-xl">
            {surahSubTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setSurahSubTab(t.id)}
                className={cn(
                  'py-1.5 rounded-md text-[11px] font-medium transition-all border',
                  surahSubTab === t.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="sticky top-0 z-10 bg-card/50 backdrop-blur-xl px-3 pt-3 pb-3 border-b border-border/60">
            <PreviewHeading />
            <div data-opc={getCurrentOpacityKey() ?? undefined} style={{ ["--opc" as any]: `var(--opacity-${getCurrentOpacityKey() ?? "none"}, 1)` }}>
              <SurahPreview surface={surahSubTab} />
            </div>
          </div>
          <OpacityPanel
            opacityKey={getCurrentOpacityKey()}
            value={getCurrentOpacityKey() ? opacityMap[getCurrentOpacityKey() as OpacityKey] : 1}
            onChange={(v) => { const k = getCurrentOpacityKey(); if (k) setOpacity(k, v); }}
          />
          <FieldList
            fields={surahFields}
            theme={surahTheme as unknown as Record<string, string>}
            onChange={updateSurah as any}
            onResetSection={resetCurrent}
          />
        </>
      )}

      {mainTab === 'learn' && (
        <>
          <div className="overflow-x-auto scrollbar-none px-2 pt-2 bg-card/40 backdrop-blur-xl">
            <div className="flex gap-1 min-w-max pb-1">
              {learnSubTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setLearnSubTab(t.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-[11px] font-medium transition-all border whitespace-nowrap',
                    learnSubTab === t.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="sticky top-0 z-10 bg-card/50 backdrop-blur-xl px-3 pt-3 pb-3 border-b border-border/60">
            <PreviewHeading />
            <div data-opc={getCurrentOpacityKey() ?? undefined} style={{ ["--opc" as any]: `var(--opacity-${getCurrentOpacityKey() ?? "none"}, 1)` }}>
              <LearnPreview surface={learnSubTab} />
            </div>
          </div>
          <OpacityPanel
            opacityKey={getCurrentOpacityKey()}
            value={getCurrentOpacityKey() ? opacityMap[getCurrentOpacityKey() as OpacityKey] : 1}
            onChange={(v) => { const k = getCurrentOpacityKey(); if (k) setOpacity(k, v); }}
          />
          <FieldList
            fields={LEARN_FIELDS[learnSubTab] as any}
            theme={learnTheme as unknown as Record<string, string>}
            onChange={updateLearn as any}
            onResetSection={resetCurrent}
          />
        </>
      )}

      {mainTab === 'friends' && (
        <>
          <div className="overflow-x-auto scrollbar-none px-2 pt-2 bg-card/40 backdrop-blur-xl">
            <div className="flex gap-1 min-w-max pb-1">
              {friendsSubTabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFriendsSubTab(t.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-[11px] font-medium transition-all border whitespace-nowrap',
                    friendsSubTab === t.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="sticky top-0 z-10 bg-card/50 backdrop-blur-xl px-3 pt-3 pb-3 border-b border-border/60">
            <PreviewHeading />
            <div data-opc={getCurrentOpacityKey() ?? undefined} style={{ ["--opc" as any]: `var(--opacity-${getCurrentOpacityKey() ?? "none"}, 1)` }}>
              <FriendsPreview surface={friendsSubTab} />
            </div>
          </div>
          <OpacityPanel
            opacityKey={getCurrentOpacityKey()}
            value={getCurrentOpacityKey() ? opacityMap[getCurrentOpacityKey() as OpacityKey] : 1}
            onChange={(v) => { const k = getCurrentOpacityKey(); if (k) setOpacity(k, v); }}
          />
          <FieldList
            fields={FRIENDS_FIELDS[friendsSubTab] as any}
            theme={friendsTheme as unknown as Record<string, string>}
            onChange={updateFriends as any}
            onResetSection={resetCurrent}
          />
        </>
      )}

      {mainTab === 'main' && (
        <>
          <div className="grid grid-cols-3 gap-1 px-2 pt-2 bg-card/40 backdrop-blur-xl">
            {mainSubTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setMainSubTab(t.id)}
                className={cn(
                  'py-1.5 rounded-md text-[11px] font-medium transition-all border',
                  mainSubTab === t.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="sticky top-0 z-10 bg-card/50 backdrop-blur-xl px-3 pt-3 pb-3 border-b border-border/60">
            <PreviewHeading />
            <MainAppPreview theme={mainAppTheme} surface={mainSubTab} />
          </div>
          <FieldList
            fields={MAIN_FIELDS[mainSubTab] as any}
            theme={mainAppTheme as unknown as Record<string, string>}
            onChange={updateMainApp as any}
            onResetSection={resetCurrent}
          />
        </>
      )}
    </div>,
    document.body
  );
};

const PreviewHeading: React.FC = () => (
  <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1.5">
    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
    Live preview
  </p>
);

interface OpacityPanelProps {
  opacityKey: OpacityKey | null;
  value: number;
  onChange: (v: number) => void;
}
const OpacityPanel: React.FC<OpacityPanelProps> = ({ opacityKey, value, onChange }) => {
  if (!opacityKey) return null;
  const pct = Math.round((value ?? 1) * 100);
  return (
    <div className="px-3 pt-3 pb-2 border-b border-border/60 bg-card/40 backdrop-blur-xl">
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-[11px] font-medium text-muted-foreground">Component opacity</p>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-foreground tabular-nums">{pct}%</span>
          <button
            onClick={() => onChange(1)}
            className="text-[10px] text-muted-foreground hover:text-foreground"
          >
            Reset
          </button>
        </div>
      </div>
      <Slider
        value={[Math.round((value ?? 1) * 100)]}
        min={0}
        max={100}
        step={1}
        onValueChange={(v) => onChange((v[0] ?? 100) / 100)}
      />
    </div>
  );
};

interface FieldListProps<T> {
  fields: FieldDef<keyof T & string>[];
  theme: T;
  onChange: (key: keyof T, value: string) => void;
  onResetSection: () => void;
}
function FieldList<T extends Record<string, string>>({ fields, theme, onChange, onResetSection }: FieldListProps<T>) {
  return (
    <div className="flex-1 overflow-y-auto scrollbar-none px-3 py-3 space-y-2 pb-24">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-medium text-muted-foreground">{fields.length} colors</p>
        <button
          onClick={onResetSection}
          className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Reset section
        </button>
      </div>
      {fields.map((f) => (
        <HSLColorPicker
          key={String(f.key)}
          label={f.label}
          icon={
            <div
              className="w-4 h-4 rounded border border-border"
              style={{ backgroundColor: `hsl(${theme[f.key]})` }}
            />
          }
          value={theme[f.key] as string}
          onChange={(v) => onChange(f.key, v)}
        />
      ))}
    </div>
  );
}

// ── Surah previews (unchanged) ─────────────────────────────────────
const SurahPreview: React.FC<{ surface: SurahSubTab }> = ({ surface }) => {
  if (surface === 'card') return <PreviewSurahCards />;
  if (surface === 'ayah') return <PreviewAyahCards />;
  return <PreviewHeader />;
};

const PreviewSurahCards: React.FC = () => {
  const samples = [
    { num: 1, name: 'Al-Fatihah', arabic: 'الفاتحة', tr: 'The Opening', verses: 7, bookmarked: true },
    { num: 2, name: 'Al-Baqarah', arabic: 'البقرة', tr: 'The Cow', verses: 286, bookmarked: false },
  ];
  return (
    <div className="space-y-2">
      {samples.map((s) => (
        <div key={s.num} className="rounded-xl p-3 border" style={{
          backgroundColor: 'hsl(var(--surah-theme-card-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--surah-theme-card-bg-a, 1)))',
          borderColor: 'hsl(var(--surah-theme-card-border) / calc(calc(0.6 * var(--opc, 1)) * var(--surah-theme-card-border-a, 1)))',
        }}>
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
              <div className="absolute inset-0 rounded-lg rotate-45" style={{
                backgroundColor: s.bookmarked
                  ? 'hsl(var(--surah-theme-card-badge-bm) / var(--surah-theme-card-badge-bm-a, 1))'
                  : 'hsl(var(--surah-theme-card-badge) / var(--surah-theme-card-badge-a, 1))',
              }} />
              <span className="relative font-semibold text-xs" style={{ color: 'hsl(var(--surah-theme-card-badge-text) / var(--surah-theme-card-badge-text-a, 1))' }}>{s.num}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm leading-tight" style={{ color: 'hsl(var(--surah-theme-card-title) / var(--surah-theme-card-title-a, 1))' }}>{s.name}</p>
              <p className="text-xs leading-snug" style={{ color: 'hsl(var(--surah-theme-card-subtitle) / var(--surah-theme-card-subtitle-a, 1))' }}>{s.tr} • {s.verses} verses</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex flex-col items-end gap-0.5">
                <p className="font-arabic text-lg leading-tight" style={{
                  color: s.bookmarked
                    ? 'hsl(var(--surah-theme-card-arabic-bm) / var(--surah-theme-card-arabic-bm-a, 1))'
                    : 'hsl(var(--surah-theme-card-arabic) / var(--surah-theme-card-arabic-a, 1))',
                }}>{s.arabic}</p>
                <span className="text-[9px] px-1.5 py-0 h-3.5 rounded inline-flex items-center" style={{
                  backgroundColor: 'hsl(var(--surah-theme-card-rev-bg) / calc(calc(0.18 * var(--opc, 1)) * var(--surah-theme-card-rev-bg-a, 1)))',
                  color: 'hsl(var(--surah-theme-card-rev-text) / var(--surah-theme-card-rev-text-a, 1))',
                }}>Meccan</span>
              </div>
              <Bookmark className={cn('w-4 h-4', s.bookmarked && 'fill-current')} style={{
                color: s.bookmarked
                  ? 'hsl(var(--surah-theme-card-bookmark-active) / var(--surah-theme-card-bookmark-active-a, 1))'
                  : 'hsl(var(--surah-theme-card-bookmark) / var(--surah-theme-card-bookmark-a, 1))',
              }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const PreviewAyahCards: React.FC = () => {
  const samples = [
    { num: 1, arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', tr: 'In the name of Allah, the Most Gracious, the Most Merciful.', tl: 'Bismillāhi r-raḥmāni r-raḥīm', state: 'mastered' as const },
    { num: 2, arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ', tr: 'All praise is for Allah—Lord of all worlds.', tl: 'Al-ḥamdu lillāhi rabbi l-ʿālamīn', state: 'memorized' as const },
  ];
  return (
    <div className="space-y-2">
      {samples.map((s) => {
        const isMem = s.state === 'memorized' || s.state === 'mastered';
        const isMastered = s.state === 'mastered';
        return (
          <div key={s.num} className="rounded-xl p-3 border-2" style={{
            backgroundColor: 'hsl(var(--surah-theme-ayah-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--surah-theme-ayah-bg-a, 1)))',
            borderColor: 'hsl(var(--surah-theme-ayah-border) / calc(calc(0.6 * var(--opc, 1)) * var(--surah-theme-ayah-border-a, 1)))',
          }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-medium" style={{
                  backgroundColor: isMem
                    ? 'hsl(var(--surah-theme-ayah-num-bg-mem) / calc(0.2 * var(--surah-theme-ayah-num-bg-mem-a, 1)))'
                    : 'hsl(var(--surah-theme-ayah-num-bg) / calc(0.15 * var(--surah-theme-ayah-num-bg-a, 1)))',
                  color: isMem
                    ? 'hsl(var(--surah-theme-ayah-num-text-mem) / var(--surah-theme-ayah-num-text-mem-a, 1))'
                    : 'hsl(var(--surah-theme-ayah-num-text) / var(--surah-theme-ayah-num-text-a, 1))',
                }}>{s.num}</span>
                {isMastered && <CheckCircle2 className="w-4 h-4" style={{ color: 'hsl(var(--surah-theme-ayah-mastered) / var(--surah-theme-ayah-mastered-a, 1))' }} />}
                {isMem && !isMastered && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{
                    color: 'hsl(var(--surah-theme-ayah-mem-badge-text) / var(--surah-theme-ayah-mem-badge-text-a, 1))',
                    backgroundColor: 'hsl(var(--surah-theme-ayah-mem-badge-bg) / calc(calc(0.18 * var(--opc, 1)) * var(--surah-theme-ayah-mem-badge-bg-a, 1)))',
                  }}>Memorized</span>
                )}
              </div>
              <div className="flex items-center gap-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: isMem ? 'hsl(var(--surah-theme-ayah-icon-memorize-active) / var(--surah-theme-ayah-icon-memorize-active-a, 1))' : 'hsl(var(--surah-theme-ayah-icon-memorize) / var(--surah-theme-ayah-icon-memorize-a, 1))' }} />
                <Pin className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-pin) / var(--surah-theme-ayah-icon-pin-a, 1))' }} />
                <Share2 className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-share) / var(--surah-theme-ayah-icon-share-a, 1))' }} />
                <Play className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-play) / var(--surah-theme-ayah-icon-play-a, 1))' }} />
              </div>
            </div>
            <p className="font-arabic text-base text-right leading-loose mb-1.5" style={{ color: 'hsl(var(--surah-theme-ayah-arabic) / var(--surah-theme-ayah-arabic-a, 1))' }}>{s.arabic}</p>
            <p className="text-[10px] italic mb-1 leading-snug" style={{ color: 'hsl(var(--surah-theme-ayah-transliteration) / var(--surah-theme-ayah-transliteration-a, 1))' }}>{s.tl}</p>
            <p className="text-[11px] leading-snug" style={{ color: 'hsl(var(--surah-theme-ayah-translation) / var(--surah-theme-ayah-translation-a, 1))' }}>{s.tr}</p>
          </div>
        );
      })}
    </div>
  );
};

const PreviewHeader: React.FC = () => (
  <div className="rounded-2xl p-4 text-center" style={{
    background: 'linear-gradient(135deg, hsl(var(--surah-theme-header-bg) / calc(var(--opc, 1) * var(--surah-theme-header-bg-a, 1))), hsl(var(--surah-theme-header-bg) / calc(calc(0.85 * var(--opc, 1)) * var(--surah-theme-header-bg-a, 1))))',
  }}>
    <p className="font-arabic text-3xl mb-1" style={{ color: 'hsl(var(--surah-theme-header-arabic) / var(--surah-theme-header-arabic-a, 1))' }}>الفاتحة</p>
    <p className="text-xs" style={{ color: 'hsl(var(--surah-theme-header-summary) / var(--surah-theme-header-summary-a, 1))' }}>The Opening • 7 verses, Meccan</p>
    <div className="mt-3 pt-2 border-t flex items-center justify-center gap-1.5" style={{ borderColor: 'hsl(var(--surah-theme-header-summary) / calc(calc(0.25 * var(--opc, 1)) * var(--surah-theme-header-summary-a, 1)))' }}>
      <Play className="w-3 h-3" style={{ color: 'hsl(var(--surah-theme-header-summary) / var(--surah-theme-header-summary-a, 1))' }} />
      <span className="text-[10px]" style={{ color: 'hsl(var(--surah-theme-header-summary) / var(--surah-theme-header-summary-a, 1))' }}>Range Player: 1 → 7</span>
    </div>
  </div>
);

// ── Learn previews ─────────────────────────────────────────────────
const LearnPreview: React.FC<{ surface: LearnSubTab }> = ({ surface }) => {
  switch (surface) {
    case 'practice': return <PracticeCardPreview />;
    case 'review': return <ReviewCardPreview />;
    case 'surahCard': return <SurahGridPreview />;
    case 'courseCard': return <CourseCardPreview />;
    case 'quiz': return <QuizPreview />;
    case 'flashFront': return <FlashFrontPreview />;
    case 'flashBack': return <FlashBackPreview />;
    case 'fill': return <FillPreview />;
    case 'recitation': return <RecitationPreview />;
  }
};

const PracticeCardPreview: React.FC = () => (
  <div className="rounded-2xl p-4 border flex items-center gap-3" style={{
    backgroundColor: 'hsl(var(--learn-studio-practice-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-practice-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-practice-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-practice-border-a, 1)))',
  }}>
    <div className="flex-1 text-left">
      <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-practice-title) / var(--learn-studio-practice-title-a, 1))' }}>Practice All Memorized</p>
      <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-practice-subtitle) / var(--learn-studio-practice-subtitle-a, 1))' }}>12 verses</p>
    </div>
    <Play className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-practice-icon) / var(--learn-studio-practice-icon-a, 1))' }} />
  </div>
);

const ReviewCardPreview: React.FC = () => (
  <div className="rounded-2xl p-4 border flex items-center gap-3" style={{
    backgroundColor: 'hsl(var(--learn-studio-review-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-review-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-review-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-review-border-a, 1)))',
  }}>
    <div className="flex-1 text-left">
      <div className="flex items-center gap-1.5">
        <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-review-title) / var(--learn-studio-review-title-a, 1))' }}>Review Due!</p>
        <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{
          backgroundColor: 'hsl(var(--learn-studio-review-badge-bg) / calc(calc(0.18 * var(--opc, 1)) * var(--learn-studio-review-badge-bg-a, 1)))',
          color: 'hsl(var(--learn-studio-review-badge-text) / var(--learn-studio-review-badge-text-a, 1))',
        }}>5</span>
      </div>
      <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-review-subtitle) / var(--learn-studio-review-subtitle-a, 1))' }}>5 ayahs ready for spaced review</p>
    </div>
    <RotateCcwIcon className="w-5 h-5" style={{ color: 'hsl(var(--learn-studio-review-icon) / var(--learn-studio-review-icon-a, 1))' }} />
  </div>
);

const SurahGridPreview: React.FC = () => (
  <div className="grid grid-cols-2 gap-2">
    {[
      { ar: 'الفاتحة', en: 'Al-Fatihah', v: 7, p: 100 },
      { ar: 'الإخلاص', en: 'Al-Ikhlas', v: 4, p: 50 },
    ].map((s) => (
      <div key={s.en} className="relative rounded-xl p-3 border overflow-hidden" style={{
        backgroundColor: 'hsl(var(--learn-studio-surah-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-surah-bg-a, 1)))',
        borderColor: 'hsl(var(--learn-studio-surah-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-surah-border-a, 1)))',
      }}>
        <div className="absolute bottom-0 left-0 h-1" style={{
          width: `${s.p}%`,
          backgroundColor: 'hsl(var(--learn-studio-surah-progress) / calc(var(--opc, 1) * var(--learn-studio-surah-progress-a, 1)))',
        }} />
        <p className="font-arabic text-base mb-0.5" style={{ color: 'hsl(var(--learn-studio-surah-arabic) / var(--learn-studio-surah-arabic-a, 1))' }}>{s.ar}</p>
        <p className="text-xs font-medium" style={{ color: 'hsl(var(--learn-studio-surah-english) / var(--learn-studio-surah-english-a, 1))' }}>{s.en}</p>
        <p className="text-[10px]" style={{ color: 'hsl(var(--learn-studio-surah-verses) / var(--learn-studio-surah-verses-a, 1))' }}>{s.v} verses</p>
        <ArrowRight className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3" style={{ color: 'hsl(var(--learn-studio-surah-arrow) / var(--learn-studio-surah-arrow-a, 1))' }} />
      </div>
    ))}
  </div>
);

const CourseCardPreview: React.FC = () => (
  <div className="space-y-2">
    {[
      { t: 'Learn Arabic for Quran', s: 'Master the alphabet with quizzes' },
      { t: 'Dhikr & Adhkar', s: 'Daily remembrance with counter' },
    ].map((c) => (
      <div key={c.t} className="flex items-center gap-3 rounded-xl p-3 border" style={{
        backgroundColor: 'hsl(var(--learn-studio-course-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-course-bg-a, 1)))',
        borderColor: 'hsl(var(--learn-studio-course-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-course-border-a, 1)))',
      }}>
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: 'hsl(var(--learn-studio-course-title) / var(--learn-studio-course-title-a, 1))' }}>{c.t}</p>
          <p className="text-xs" style={{ color: 'hsl(var(--learn-studio-course-subtitle) / var(--learn-studio-course-subtitle-a, 1))' }}>{c.s}</p>
        </div>
        <ArrowRight className="w-4 h-4" style={{ color: 'hsl(var(--learn-studio-course-arrow) / var(--learn-studio-course-arrow-a, 1))' }} />
      </div>
    ))}
  </div>
);

const QuizPreview: React.FC = () => (
  <div className="rounded-2xl p-3 border" style={{
    backgroundColor: 'hsl(var(--learn-studio-quiz-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-quiz-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-quiz-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-quiz-border-a, 1)))',
  }}>
    <div className="flex items-center justify-between mb-2">
      <span className="text-[10px]" style={{ color: 'hsl(var(--learn-studio-quiz-header) / var(--learn-studio-quiz-header-a, 1))' }}>Al-Fatihah : 1</span>
      <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ backgroundColor: 'hsl(var(--learn-studio-quiz-play-bg) / calc(var(--opc, 1) * var(--learn-studio-quiz-play-bg-a, 1)))' }}>
        <Volume2 className="w-3 h-3" style={{ color: 'hsl(var(--learn-studio-quiz-play-icon) / var(--learn-studio-quiz-play-icon-a, 1))' }} />
      </div>
    </div>
    <p className="text-center font-arabic text-base mb-1" style={{ color: 'hsl(var(--learn-studio-quiz-arabic) / var(--learn-studio-quiz-arabic-a, 1))' }} dir="rtl">بِسْمِ ٱللَّهِ</p>
    <p className="text-center text-[10px] italic mb-1.5" style={{ color: 'hsl(var(--learn-studio-quiz-transliteration) / var(--learn-studio-quiz-transliteration-a, 1))' }}>Bismillāh</p>
    <p className="text-center text-[10px] mb-2" style={{ color: 'hsl(var(--learn-studio-quiz-prompt) / var(--learn-studio-quiz-prompt-a, 1))' }}>Select the correct translation</p>
    <div className="space-y-1">
      {['In the name of Allah', 'All praise is for Allah'].map((c) => (
        <div key={c} className="px-2 py-1.5 rounded-lg border text-[10px]" style={{
          backgroundColor: 'hsl(var(--learn-studio-quiz-choice-bg) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-quiz-choice-bg-a, 1)))',
          borderColor: 'hsl(var(--learn-studio-quiz-choice-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-quiz-choice-border-a, 1)))',
          color: 'hsl(var(--learn-studio-quiz-choice-text) / var(--learn-studio-quiz-choice-text-a, 1))',
        }}>{c}</div>
      ))}
    </div>
    <div className="flex items-center gap-1 justify-center mt-2">
      <Lightbulb className="w-3 h-3" style={{ color: 'hsl(var(--learn-studio-quiz-hint) / var(--learn-studio-quiz-hint-a, 1))' }} />
      <span className="text-[9px]" style={{ color: 'hsl(var(--learn-studio-quiz-hint) / var(--learn-studio-quiz-hint-a, 1))' }}>Show Hint</span>
    </div>
  </div>
);

const FlashFrontPreview: React.FC = () => (
  <div className="rounded-2xl p-4 border" style={{
    backgroundColor: 'hsl(var(--learn-studio-ff-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-ff-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-ff-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-ff-border-a, 1)))',
  }}>
    <div className="flex items-center justify-between mb-2">
      <span className="text-[10px]" style={{ color: 'hsl(var(--learn-studio-ff-header) / var(--learn-studio-ff-header-a, 1))' }}>Al-Fatihah : 1</span>
      <Volume2 className="w-4 h-4" style={{ color: 'hsl(var(--learn-studio-ff-icon) / var(--learn-studio-ff-icon-a, 1))' }} />
    </div>
    <p className="text-center font-arabic text-lg my-3" style={{ color: 'hsl(var(--learn-studio-ff-arabic) / var(--learn-studio-ff-arabic-a, 1))' }} dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>
    <p className="text-center text-[10px] italic mb-2" style={{ color: 'hsl(var(--learn-studio-ff-transliteration) / var(--learn-studio-ff-transliteration-a, 1))' }}>Bismillāhi r-raḥmāni r-raḥīm</p>
    <p className="text-center text-[10px]" style={{ color: 'hsl(var(--learn-studio-ff-hint) / var(--learn-studio-ff-hint-a, 1))' }}>Tap to reveal</p>
  </div>
);

const FlashBackPreview: React.FC = () => (
  <div className="rounded-2xl p-4" style={{ backgroundColor: 'hsl(var(--learn-studio-fb-bg) / calc(var(--opc, 1) * var(--learn-studio-fb-bg-a, 1)))' }}>
    <p className="text-[10px] mb-2" style={{ color: 'hsl(var(--learn-studio-fb-header) / var(--learn-studio-fb-header-a, 1))' }}>Al-Fatihah : 1</p>
    <p className="text-center text-[10px] italic mb-2" style={{ color: 'hsl(var(--learn-studio-fb-transliteration) / var(--learn-studio-fb-transliteration-a, 1))' }}>Bismillāhi r-raḥmāni r-raḥīm</p>
    <p className="text-center text-xs mb-3" style={{ color: 'hsl(var(--learn-studio-fb-translation) / var(--learn-studio-fb-translation-a, 1))' }}>In the name of Allah, the Most Gracious, the Most Merciful.</p>
    <div className="flex items-center justify-center gap-2">
      <div className="px-3 py-1.5 rounded-lg text-[10px] font-medium flex items-center gap-1" style={{
        backgroundColor: 'hsl(var(--learn-studio-fb-again-bg) / calc(var(--opc, 1) * var(--learn-studio-fb-again-bg-a, 1)))',
        color: 'hsl(var(--learn-studio-fb-again-text) / var(--learn-studio-fb-again-text-a, 1))',
      }}><X className="w-3 h-3" />Again</div>
      <div className="px-3 py-1.5 rounded-lg text-[10px] font-medium flex items-center gap-1" style={{
        backgroundColor: 'hsl(var(--learn-studio-fb-gotit-bg) / calc(var(--opc, 1) * var(--learn-studio-fb-gotit-bg-a, 1)))',
        color: 'hsl(var(--learn-studio-fb-gotit-text) / var(--learn-studio-fb-gotit-text-a, 1))',
      }}><Check className="w-3 h-3" />Got it!</div>
    </div>
  </div>
);

const FillPreview: React.FC = () => (
  <div className="rounded-2xl p-3 border" style={{
    backgroundColor: 'hsl(var(--learn-studio-fill-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-fill-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-fill-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-fill-border-a, 1)))',
  }}>
    <div className="flex items-center justify-between mb-2">
      <span className="text-[10px]" style={{ color: 'hsl(var(--learn-studio-fill-header) / var(--learn-studio-fill-header-a, 1))' }}>Al-Fatihah : 1</span>
      <Volume2 className="w-4 h-4" style={{ color: 'hsl(var(--learn-studio-fill-icon) / var(--learn-studio-fill-icon-a, 1))' }} />
    </div>
    <p className="text-center text-[10px] mb-2" style={{ color: 'hsl(var(--learn-studio-fill-prompt) / var(--learn-studio-fill-prompt-a, 1))' }}>Complete the verse:</p>
    <div className="flex flex-wrap gap-1 justify-center mb-2" dir="rtl">
      {['بِسْمِ', 'ٱللَّهِ'].map((w) => (
        <span key={w} className="font-arabic text-sm px-2 py-1 rounded border" style={{
          backgroundColor: 'hsl(var(--learn-studio-fill-word-bg) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-fill-word-bg-a, 1)))',
          borderColor: 'hsl(var(--learn-studio-fill-word-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-fill-word-border-a, 1)))',
          color: 'hsl(var(--learn-studio-fill-word-text) / var(--learn-studio-fill-word-text-a, 1))',
        }}>{w}</span>
      ))}
      <span className="font-arabic text-sm px-2 py-1 rounded border-2 border-dashed" style={{
        backgroundColor: 'hsl(var(--learn-studio-fill-hidden-bg) / calc(calc(0.2 * var(--opc, 1)) * var(--learn-studio-fill-hidden-bg-a, 1)))',
        borderColor: 'hsl(var(--learn-studio-fill-hidden-border) / calc(var(--opc, 1) * var(--learn-studio-fill-hidden-border-a, 1)))',
        color: 'hsl(var(--learn-studio-fill-word-text) / var(--learn-studio-fill-word-text-a, 1))',
      }}>؟</span>
    </div>
    <p className="text-center text-[9px] italic mb-2" style={{ color: 'hsl(var(--learn-studio-fill-transliteration) / var(--learn-studio-fill-transliteration-a, 1))' }}>Bismillāhi r-raḥmān…</p>
    <div className="grid grid-cols-2 gap-1">
      {['ٱلرَّحِيمِ', 'ٱلْعَالَمِينَ'].map((c) => (
        <div key={c} className="px-2 py-1 rounded-lg border-2 text-center font-arabic text-sm" style={{
          backgroundColor: 'hsl(var(--learn-studio-fill-choice-bg) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-fill-choice-bg-a, 1)))',
          borderColor: 'hsl(var(--learn-studio-fill-choice-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-fill-choice-border-a, 1)))',
          color: 'hsl(var(--learn-studio-fill-choice-text) / var(--learn-studio-fill-choice-text-a, 1))',
        }}>{c}</div>
      ))}
    </div>
  </div>
);

const RecitationPreview: React.FC = () => (
  <div className="rounded-2xl p-3 border space-y-2" style={{
    backgroundColor: 'hsl(var(--learn-studio-rec-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--learn-studio-rec-bg-a, 1)))',
    borderColor: 'hsl(var(--learn-studio-rec-border) / calc(calc(0.6 * var(--opc, 1)) * var(--learn-studio-rec-border-a, 1)))',
  }}>
    <div className="rounded-lg p-2 text-center text-[10px]" style={{
      backgroundColor: 'hsl(var(--learn-studio-rec-instr-bg) / calc(var(--opc, 1) * var(--learn-studio-rec-instr-bg-a, 1)))',
      color: 'hsl(var(--learn-studio-rec-instr-text) / var(--learn-studio-rec-instr-text-a, 1))',
    }}>Read aloud, then listen to check your recitation</div>
    <p className="text-center font-arabic text-base" style={{ color: 'hsl(var(--learn-studio-rec-arabic) / var(--learn-studio-rec-arabic-a, 1))' }} dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>
    <p className="text-center text-[10px] italic" style={{ color: 'hsl(var(--learn-studio-rec-transliteration) / var(--learn-studio-rec-transliteration-a, 1))' }}>Bismillāhi r-raḥmāni r-raḥīm</p>
    <div className="flex justify-center">
      <div className="px-3 py-1.5 rounded-lg text-[10px] font-medium flex items-center gap-1" style={{
        backgroundColor: 'hsl(var(--learn-studio-rec-listen-bg) / calc(var(--opc, 1) * var(--learn-studio-rec-listen-bg-a, 1)))',
        color: 'hsl(var(--learn-studio-rec-listen-text) / var(--learn-studio-rec-listen-text-a, 1))',
      }}><Volume2 className="w-3 h-3" />Listen to Audio</div>
    </div>
    <div className="flex items-center justify-center gap-2">
      <div className="px-2.5 py-1 rounded-lg text-[10px] text-white" style={{ backgroundColor: 'hsl(var(--learn-studio-rec-again-bg) / calc(var(--opc, 1) * var(--learn-studio-rec-again-bg-a, 1)))' }}>Try Again</div>
      <div className="px-2.5 py-1 rounded-lg text-[10px]" style={{ backgroundColor: 'hsl(var(--learn-studio-rec-gotit-bg) / calc(var(--opc, 1) * var(--learn-studio-rec-gotit-bg-a, 1)))', color: 'hsl(var(--learn-studio-rec-listen-text) / var(--learn-studio-rec-listen-text-a, 1))' }}>Got It!</div>
    </div>
    <p className="text-center text-[9px]" style={{ color: 'hsl(var(--learn-studio-rec-footer) / var(--learn-studio-rec-footer-a, 1))' }}>Reset · Skip</p>
  </div>
);

// ── Friends previews ───────────────────────────────────────────────
const FriendsPreview: React.FC<{ surface: FriendsSubTab }> = ({ surface }) => {
  switch (surface) {
    case 'friend': return <FriendCardPreview />;
    case 'request': return <RequestCardPreview />;
    case 'activity': return <ActivityCardPreview />;
    case 'challenge': return <ChallengeCardPreview />;
    case 'league': return <LeagueCardPreview />;
    case 'chat': return <ChatBubblePreview />;
  }
};

const FriendCardPreview: React.FC = () => (
  <div className="rounded-xl p-3 border flex items-center gap-3" style={{
    backgroundColor: 'hsl(var(--friends-studio-friend-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--friends-studio-friend-bg-a, 1)))',
    borderColor: 'hsl(var(--friends-studio-friend-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-friend-border-a, 1)))',
  }}>
    <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0" style={{
      backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-friend-avatar-bg-a, 1)))',
      color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
    }}>A</div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium" style={{ color: 'hsl(var(--friends-studio-friend-username) / var(--friends-studio-friend-username-a, 1))' }}>Ahmad</p>
      <div className="flex items-center gap-1.5 text-[10px]" style={{ color: 'hsl(var(--friends-studio-friend-meta) / var(--friends-studio-friend-meta-a, 1))' }}>
        <span>Lvl 12</span><span>•</span><span>2340 XP</span><span>•</span>
        <span className="flex items-center gap-0.5"><Flame className="w-3 h-3" style={{ color: 'hsl(var(--friends-studio-friend-streak) / var(--friends-studio-friend-streak-a, 1))' }} />7</span>
      </div>
    </div>
    <div className="flex gap-1">
      <MessageCircle className="w-4 h-4" style={{ color: 'hsl(var(--friends-studio-friend-icon-msg) / var(--friends-studio-friend-icon-msg-a, 1))' }} />
      <Swords className="w-4 h-4" style={{ color: 'hsl(var(--friends-studio-friend-icon-challenge) / var(--friends-studio-friend-icon-challenge-a, 1))' }} />
      <Flag className="w-3.5 h-3.5" style={{ color: 'hsl(var(--friends-studio-friend-icon-report) / var(--friends-studio-friend-icon-report-a, 1))' }} />
    </div>
  </div>
);

const RequestCardPreview: React.FC = () => (
  <div className="rounded-xl p-3 border flex items-center gap-3" style={{
    backgroundColor: 'hsl(var(--friends-studio-req-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--friends-studio-req-bg-a, 1)))',
    borderColor: 'hsl(var(--friends-studio-req-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-req-border-a, 1)))',
  }}>
    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold shrink-0" style={{
      backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-friend-avatar-bg-a, 1)))',
      color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
    }}>F</div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium" style={{ color: 'hsl(var(--friends-studio-req-username) / var(--friends-studio-req-username-a, 1))' }}>Fatimah</p>
      <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-req-subtitle) / var(--friends-studio-req-subtitle-a, 1))' }}>Wants to be your friend</p>
    </div>
    <div className="flex gap-1">
      <div className="h-7 w-7 rounded-md flex items-center justify-center" style={{ backgroundColor: 'hsl(var(--friends-studio-req-accept-bg) / calc(var(--opc, 1) * var(--friends-studio-req-accept-bg-a, 1)))' }}>
        <Check className="w-3.5 h-3.5" style={{ color: 'hsl(var(--friends-studio-req-accept-icon) / var(--friends-studio-req-accept-icon-a, 1))' }} />
      </div>
      <div className="h-7 w-7 rounded-md flex items-center justify-center border" style={{
        backgroundColor: 'hsl(var(--friends-studio-req-decline-bg) / calc(calc(0.4 * var(--opc, 1)) * var(--friends-studio-req-decline-bg-a, 1)))',
        borderColor: 'hsl(var(--friends-studio-req-decline-bg) / calc(var(--opc, 1) * var(--friends-studio-req-decline-bg-a, 1)))',
      }}>
        <X className="w-3.5 h-3.5" style={{ color: 'hsl(var(--friends-studio-req-decline-icon) / var(--friends-studio-req-decline-icon-a, 1))' }} />
      </div>
      <span className="text-[9px] px-1.5 rounded-full flex items-center gap-0.5" style={{
        backgroundColor: 'hsl(var(--friends-studio-req-pending-bg) / calc(calc(0.5 * var(--opc, 1)) * var(--friends-studio-req-pending-bg-a, 1)))',
        color: 'hsl(var(--friends-studio-req-pending-text) / var(--friends-studio-req-pending-text-a, 1))',
      }}><Clock className="w-2.5 h-2.5" />Pending</span>
    </div>
  </div>
);

const ActivityCardPreview: React.FC = () => (
  <div className="rounded-xl p-3 border flex items-start gap-3" style={{
    backgroundColor: 'hsl(var(--friends-studio-act-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--friends-studio-act-bg-a, 1)))',
    borderColor: 'hsl(var(--friends-studio-act-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-act-border-a, 1)))',
  }}>
    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5" style={{
      backgroundColor: 'hsl(var(--friends-studio-act-avatar-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-act-avatar-bg-a, 1)))',
      color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
    }}>M</div>
    <div className="flex-1 min-w-0">
      <p className="text-[11px]">
        <span className="font-medium" style={{ color: 'hsl(var(--friends-studio-act-username) / var(--friends-studio-act-username-a, 1))' }}>Maryam</span>{' '}
        <span style={{ color: 'hsl(var(--friends-studio-act-text) / var(--friends-studio-act-text-a, 1))' }}>memorized 5 new ayahs from Al-Mulk</span>
      </p>
      <p className="text-[10px] mt-0.5" style={{ color: 'hsl(var(--friends-studio-act-timestamp) / var(--friends-studio-act-timestamp-a, 1))' }}>2 minutes ago</p>
    </div>
    <Activity className="w-4 h-4 shrink-0" style={{ color: 'hsl(var(--friends-studio-act-icon) / var(--friends-studio-act-icon-a, 1))' }} />
  </div>
);

const ChallengeCardPreview: React.FC = () => (
  <div className="rounded-xl p-3 border" style={{
    backgroundColor: 'hsl(var(--friends-studio-ch-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--friends-studio-ch-bg-a, 1)))',
    borderColor: 'hsl(var(--friends-studio-ch-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-ch-border-a, 1)))',
  }}>
    <div className="flex items-center gap-2 mb-2">
      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold" style={{
        backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-friend-avatar-bg-a, 1)))',
        color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
      }}>Y</div>
      <div className="flex-1">
        <p className="text-xs font-medium" style={{ color: 'hsl(var(--friends-studio-ch-username) / var(--friends-studio-ch-username-a, 1))' }}>Yusuf</p>
        <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-ch-subtitle) / var(--friends-studio-ch-subtitle-a, 1))' }}>Al-Fatihah • 10 questions</p>
      </div>
      <span className="text-[9px] px-2 py-0.5 rounded-full" style={{
        backgroundColor: 'hsl(var(--friends-studio-ch-badge-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-ch-badge-bg-a, 1)))',
        color: 'hsl(var(--friends-studio-ch-badge-text) / var(--friends-studio-ch-badge-text-a, 1))',
      }}>Active</span>
    </div>
    <div className="rounded-md p-2 text-center mb-2" style={{ backgroundColor: 'hsl(var(--friends-studio-ch-score-bg) / calc(calc(0.5 * var(--opc, 1)) * var(--friends-studio-ch-score-bg-a, 1)))' }}>
      <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>
        Your score: <span className="font-bold" style={{ color: 'hsl(var(--friends-studio-ch-score-text) / var(--friends-studio-ch-score-text-a, 1))' }}>8</span>
      </p>
    </div>
    <div className="rounded-md text-center text-[10px] py-1.5 font-medium" style={{
      backgroundColor: 'hsl(var(--friends-studio-ch-cta-bg) / calc(var(--opc, 1) * var(--friends-studio-ch-cta-bg-a, 1)))',
      color: 'hsl(var(--friends-studio-ch-cta-text) / var(--friends-studio-ch-cta-text-a, 1))',
    }}>⚔ Play Now</div>
  </div>
);

const LeagueCardPreview: React.FC = () => (
  <div className="rounded-xl p-3 border flex items-center gap-3" style={{
    backgroundColor: 'hsl(var(--friends-studio-lg-bg) / calc(calc(0.95 * var(--opc, 1)) * var(--friends-studio-lg-bg-a, 1)))',
    borderColor: 'hsl(var(--friends-studio-lg-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-lg-border-a, 1)))',
  }}>
    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{
      backgroundColor: 'hsl(var(--friends-studio-lg-icon-bg) / calc(calc(0.25 * var(--opc, 1)) * var(--friends-studio-lg-icon-bg-a, 1)))',
    }}>
      <Trophy className="w-5 h-5" style={{ color: 'hsl(var(--friends-studio-lg-icon) / var(--friends-studio-lg-icon-a, 1))' }} />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-semibold truncate" style={{ color: 'hsl(var(--friends-studio-lg-name) / var(--friends-studio-lg-name-a, 1))' }}>Morning Hifz</p>
      <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-lg-meta) / var(--friends-studio-lg-meta-a, 1))' }}>by Ahmad</p>
    </div>
    <span className="text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1" style={{
      backgroundColor: 'hsl(var(--friends-studio-lg-badge-bg) / calc(calc(0.5 * var(--opc, 1)) * var(--friends-studio-lg-badge-bg-a, 1)))',
      color: 'hsl(var(--friends-studio-lg-badge-text) / var(--friends-studio-lg-badge-text-a, 1))',
    }}>
      <Users className="w-3 h-3" /> 8
    </span>
    <ChevronRight className="w-4 h-4" style={{ color: 'hsl(var(--friends-studio-lg-meta) / var(--friends-studio-lg-meta-a, 1))' }} />
  </div>
);

const ChatBubblePreview: React.FC = () => (
  <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-chat-theirs-border-a, 1)))' }}>
    <div className="flex items-center gap-2 p-2.5" style={{ backgroundColor: 'hsl(var(--friends-studio-chat-header-bg) / calc(var(--opc, 1) * var(--friends-studio-chat-header-bg-a, 1)))' }}>
      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold" style={{
        backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(calc(0.3 * var(--opc, 1)) * var(--friends-studio-friend-avatar-bg-a, 1)))',
        color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
      }}>A</div>
      <p className="text-xs font-medium" style={{ color: 'hsl(var(--friends-studio-chat-header-text) / var(--friends-studio-chat-header-text-a, 1))' }}>Ahmad</p>
    </div>
    <div className="p-3 space-y-2" style={{ backgroundColor: 'hsl(var(--background) / var(--opc, 1))' }}>
      <div className="flex justify-start">
        <div className="max-w-[75%] rounded-2xl rounded-bl-sm px-3 py-1.5 border" style={{
          backgroundColor: 'hsl(var(--friends-studio-chat-theirs-bg) / calc(var(--opc, 1) * var(--friends-studio-chat-theirs-bg-a, 1)))',
          borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-chat-theirs-border-a, 1)))',
        }}>
          <p className="text-xs" style={{ color: 'hsl(var(--friends-studio-chat-theirs-text) / var(--friends-studio-chat-theirs-text-a, 1))' }}>Assalamu alaikum!</p>
          <p className="text-[9px] mt-0.5" style={{ color: 'hsl(var(--friends-studio-chat-theirs-ts) / var(--friends-studio-chat-theirs-ts-a, 1))' }}>10:24 AM</p>
        </div>
      </div>
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-2xl rounded-br-sm px-3 py-1.5" style={{ backgroundColor: 'hsl(var(--friends-studio-chat-mine-bg) / calc(var(--opc, 1) * var(--friends-studio-chat-mine-bg-a, 1)))' }}>
          <p className="text-xs" style={{ color: 'hsl(var(--friends-studio-chat-mine-text) / var(--friends-studio-chat-mine-text-a, 1))' }}>Wa alaikum assalam 🌙</p>
          <p className="text-[9px] mt-0.5" style={{ color: 'hsl(var(--friends-studio-chat-mine-ts) / var(--friends-studio-chat-mine-ts-a, 1))' }}>10:25 AM</p>
        </div>
      </div>
    </div>
    <div className="flex gap-2 p-2 border-t" style={{ borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(calc(0.6 * var(--opc, 1)) * var(--friends-studio-chat-theirs-border-a, 1)))' }}>
      <div className="flex-1 rounded-md px-2 py-1 text-[10px]" style={{
        backgroundColor: 'hsl(var(--friends-studio-chat-input-bg) / calc(var(--opc, 1) * var(--friends-studio-chat-input-bg-a, 1)))',
        color: 'hsl(var(--friends-studio-chat-input-text) / calc(0.6 * var(--friends-studio-chat-input-text-a, 1)))',
      }}>Type a message…</div>
      <div className="h-7 w-7 rounded-md flex items-center justify-center" style={{ backgroundColor: 'hsl(var(--friends-studio-chat-send-bg) / calc(var(--opc, 1) * var(--friends-studio-chat-send-bg-a, 1)))' }}>
        <Send className="w-3 h-3" style={{ color: 'hsl(var(--friends-studio-chat-send-icon) / var(--friends-studio-chat-send-icon-a, 1))' }} />
      </div>
    </div>
  </div>
);


// ── Main app preview ───────────────────────────────────────────────
const MainAppPreview: React.FC<{ theme: MainAppTheme; surface: MainSubTab }> = ({ theme, surface }) => {
  return (
    <div
      className="rounded-2xl p-3 border space-y-2"
      style={{
        backgroundColor: `hsl(${theme.background} / var(--opc, 1))`,
        borderColor: `hsl(${theme.border} / var(--opc, 1))`,
      }}
    >
      {/* Card */}
      <div
        className="rounded-xl p-3 border flex items-center gap-3"
        style={{
          backgroundColor: `hsl(${theme.card} / var(--opc, 1))`,
          borderColor: `hsl(${theme.border} / var(--opc, 1))`,
        }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold"
          style={{
            backgroundColor: `hsl(${theme.primary} / var(--opc, 1))`,
            color: `hsl(${theme.background})`,
          }}
        >
          N
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold leading-tight" style={{ color: `hsl(${theme.foreground})` }}>
            Sample card title
          </p>
          <p className="text-[11px] leading-tight" style={{ color: `hsl(${theme.mutedForeground})` }}>
            Muted helper text
          </p>
        </div>
      </div>

      {/* Buttons row */}
      <div className="flex gap-2">
        <button
          className="flex-1 h-8 rounded-lg text-xs font-medium"
          style={{
            backgroundColor: `hsl(${theme.primary} / var(--opc, 1))`,
            color: `hsl(${theme.background})`,
          }}
        >
          Primary
        </button>
        <button
          className="flex-1 h-8 rounded-lg text-xs font-medium"
          style={{
            backgroundColor: `hsl(${theme.secondary} / var(--opc, 1))`,
            color: `hsl(${theme.background})`,
          }}
        >
          Secondary
        </button>
        <button
          className="flex-1 h-8 rounded-lg text-xs font-medium"
          style={{
            backgroundColor: `hsl(${theme.accent} / var(--opc, 1))`,
            color: `hsl(${theme.background})`,
          }}
        >
          Accent
        </button>
      </div>

      {/* Muted surface row */}
      <div
        className="rounded-lg px-3 py-2 text-[11px]"
        style={{
          backgroundColor: `hsl(${theme.muted} / var(--opc, 1))`,
          color: `hsl(${theme.mutedForeground})`,
        }}
      >
        Muted surface — used for inputs, chips, hover states.
      </div>

      {/* Highlight ring for selected sub-tab */}
      <p className="text-[10px] text-center uppercase tracking-wide" style={{ color: `hsl(${theme.mutedForeground})` }}>
        Editing: {surface}
      </p>
    </div>
  );
};

export default SurahThemeEditor;
