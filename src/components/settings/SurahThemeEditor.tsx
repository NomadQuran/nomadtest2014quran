import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, Bookmark, Pin, Share2, Play, CheckCircle2, Sparkles, BookOpen, Users, Layers } from 'lucide-react';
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
  type SurahThemeColors,
} from '@/lib/surahTheme';
import { toast } from 'sonner';

interface SurahThemeEditorProps {
  open: boolean;
  onClose: () => void;
}

type MainTab = 'surah' | 'learn' | 'friends' | 'main';
type SurahSubTab = 'card' | 'ayah' | 'header';

interface FieldDef {
  key: keyof SurahThemeColors;
  label: string;
}

const SURAH_CARD_FIELDS: FieldDef[] = [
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

const AYAH_CARD_FIELDS: FieldDef[] = [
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

const HEADER_FIELDS: FieldDef[] = [
  { key: 'headerBg', label: 'Header Background' },
  { key: 'headerArabicName', label: 'Arabic Surah Name' },
  { key: 'headerSummary', label: 'Summary / Subtitle' },
];

const colorIcon = <div className="w-4 h-4 rounded border border-border" />;

const SurahThemeEditor: React.FC<SurahThemeEditorProps> = ({ open, onClose }) => {
  const { isAuthenticated, updateSettings } = useProfile();
  const [theme, setTheme] = useState<SurahThemeColors>(() => loadSurahTheme());
  const [mainTab, setMainTab] = useState<MainTab>('surah');
  const [subTab, setSubTab] = useState<SurahSubTab>('card');

  // Apply + persist on every change
  useEffect(() => {
    applySurahThemeToDom(theme);
    saveSurahTheme(theme);
  }, [theme]);

  // Debounced cloud sync — writes to `surah_theme` column (no-op until migration)
  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      updateSettings({ surah_theme: theme as any } as any);
    }, 600);
    return () => clearTimeout(t);
  }, [theme, isAuthenticated, updateSettings]);

  const update = (key: keyof SurahThemeColors, value: string) => {
    setTheme((prev) => ({ ...prev, [key]: value }));
  };

  const resetCurrentSurface = () => {
    const fields =
      subTab === 'card' ? SURAH_CARD_FIELDS
      : subTab === 'ayah' ? AYAH_CARD_FIELDS
      : HEADER_FIELDS;
    setTheme((prev) => {
      const next = { ...prev };
      fields.forEach((f) => { (next as any)[f.key] = DEFAULT_SURAH_THEME[f.key]; });
      return next;
    });
    toast.success('Reset section colors');
  };

  const resetAll = () => {
    setTheme(resetSurahTheme());
    toast.success('Reset all Surah colors');
  };

  const fields = useMemo(() => {
    if (subTab === 'card') return SURAH_CARD_FIELDS;
    if (subTab === 'ayah') return AYAH_CARD_FIELDS;
    return HEADER_FIELDS;
  }, [subTab]);

  if (!open) return null;

  const mainTabs: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'surah', label: 'Surah', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'learn', label: 'Learn', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'friends', label: 'Friends', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'main', label: 'Main', icon: <Layers className="w-3.5 h-3.5" /> },
  ];

  const subTabs: { id: SurahSubTab; label: string }[] = [
    { id: 'card', label: 'Surah Card' },
    { id: 'ayah', label: 'Ayah Card' },
    { id: 'header', label: 'Header' },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[300] bg-background flex flex-col scrollbar-none"
      style={{ overscrollBehavior: 'contain' }}
    >
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 py-3 border-b border-border/60 bg-background/95 backdrop-blur">
        <button
          onClick={onClose}
          className="p-2 -ml-1 rounded-lg hover:bg-muted/60 transition-colors"
          aria-label="Back"
        >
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
      <div className="grid grid-cols-4 gap-1 p-2 border-b border-border/60 bg-background/95">
        {mainTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setMainTab(tab.id)}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all',
              mainTab === tab.id
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {mainTab !== 'surah' ? (
        <div className="flex-1 flex items-center justify-center p-8 text-center">
          <div className="space-y-2">
            <p className="text-sm font-medium">Coming next</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              {mainTab === 'learn' && 'Granular colors for quiz cards, flashcards, fill-in-the-blank.'}
              {mainTab === 'friends' && 'Activity feed, friend cards, league colors.'}
              {mainTab === 'main' && 'Global app tokens — background, primary, borders.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Sub tabs */}
          <div className="grid grid-cols-3 gap-1 px-2 pt-2 bg-background/95">
            {subTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={cn(
                  'py-1.5 rounded-md text-[11px] font-medium transition-all border',
                  subTab === t.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Sticky preview */}
          <div className="sticky top-0 z-10 bg-background/95 backdrop-blur px-3 pt-3 pb-3 border-b border-border/60">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              Live preview
            </p>
            <PreviewSurface surface={subTab} />
          </div>

          {/* Color list */}
          <div className="flex-1 overflow-y-auto scrollbar-none px-3 py-3 space-y-2 pb-24">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-medium text-muted-foreground">
                {fields.length} colors
              </p>
              <button
                onClick={resetCurrentSurface}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset section
              </button>
            </div>
            {fields.map((f) => (
              <HSLColorPicker
                key={f.key}
                label={f.label}
                icon={
                  <div
                    className="w-4 h-4 rounded border border-border"
                    style={{ backgroundColor: `hsl(${theme[f.key]})` }}
                  />
                }
                value={theme[f.key]}
                onChange={(v) => update(f.key, v)}
              />
            ))}
          </div>
        </>
      )}
    </div>,
    document.body
  );
};

// ──────────────────────────────────────────────────────────────────
// Mini previews — mirror the real components but render statically
// so changes to CSS vars repaint instantly without prop plumbing.
// ──────────────────────────────────────────────────────────────────

const PreviewSurface: React.FC<{ surface: SurahSubTab }> = ({ surface }) => {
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
        <div
          key={s.num}
          className="rounded-xl p-3 border"
          style={{
            backgroundColor: 'hsl(var(--surah-theme-card-bg) / 0.95)',
            borderColor: 'hsl(var(--surah-theme-card-border) / 0.6)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
              <div
                className="absolute inset-0 rounded-lg rotate-45"
                style={{
                  backgroundColor: s.bookmarked
                    ? 'hsl(var(--surah-theme-card-badge-bm))'
                    : 'hsl(var(--surah-theme-card-badge))',
                }}
              />
              <span
                className="relative font-semibold text-xs"
                style={{ color: 'hsl(var(--surah-theme-card-badge-text))' }}
              >
                {s.num}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm leading-tight" style={{ color: 'hsl(var(--surah-theme-card-title))' }}>
                {s.name}
              </p>
              <p className="text-xs leading-snug" style={{ color: 'hsl(var(--surah-theme-card-subtitle))' }}>
                {s.tr} • {s.verses} verses
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex flex-col items-end gap-0.5">
                <p
                  className="font-arabic text-lg leading-tight"
                  style={{
                    color: s.bookmarked
                      ? 'hsl(var(--surah-theme-card-arabic-bm))'
                      : 'hsl(var(--surah-theme-card-arabic))',
                  }}
                >
                  {s.arabic}
                </p>
                <span
                  className="text-[9px] px-1.5 py-0 h-3.5 rounded inline-flex items-center"
                  style={{
                    backgroundColor: 'hsl(var(--surah-theme-card-rev-bg) / 0.18)',
                    color: 'hsl(var(--surah-theme-card-rev-text))',
                  }}
                >
                  Meccan
                </span>
              </div>
              <Bookmark
                className={cn('w-4 h-4', s.bookmarked && 'fill-current')}
                style={{
                  color: s.bookmarked
                    ? 'hsl(var(--surah-theme-card-bookmark-active))'
                    : 'hsl(var(--surah-theme-card-bookmark))',
                }}
              />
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
          <div
            key={s.num}
            className="rounded-xl p-3 border-2"
            style={{
              backgroundColor: 'hsl(var(--surah-theme-ayah-bg) / 0.95)',
              borderColor: 'hsl(var(--surah-theme-ayah-border) / 0.6)',
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span
                  className="flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-medium"
                  style={{
                    backgroundColor: isMem
                      ? 'hsl(var(--surah-theme-ayah-num-bg-mem) / 0.2)'
                      : 'hsl(var(--surah-theme-ayah-num-bg) / 0.15)',
                    color: isMem
                      ? 'hsl(var(--surah-theme-ayah-num-text-mem))'
                      : 'hsl(var(--surah-theme-ayah-num-text))',
                  }}
                >
                  {s.num}
                </span>
                {isMastered && (
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'hsl(var(--surah-theme-ayah-mastered))' }} />
                )}
                {isMem && !isMastered && (
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded-full"
                    style={{
                      color: 'hsl(var(--surah-theme-ayah-mem-badge-text))',
                      backgroundColor: 'hsl(var(--surah-theme-ayah-mem-badge-bg) / 0.18)',
                    }}
                  >
                    Memorized
                  </span>
                )}
              </div>
              <div className="flex items-center gap-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: isMem ? 'hsl(var(--surah-theme-ayah-icon-memorize-active))' : 'hsl(var(--surah-theme-ayah-icon-memorize))' }} />
                <Pin className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-pin))' }} />
                <Share2 className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-share))' }} />
                <Play className="w-3.5 h-3.5" style={{ color: 'hsl(var(--surah-theme-ayah-icon-play))' }} />
              </div>
            </div>
            <p
              className="font-arabic text-base text-right leading-loose mb-1.5"
              style={{ color: 'hsl(var(--surah-theme-ayah-arabic))' }}
            >
              {s.arabic}
            </p>
            <p
              className="text-[10px] italic mb-1 leading-snug"
              style={{ color: 'hsl(var(--surah-theme-ayah-transliteration))' }}
            >
              {s.tl}
            </p>
            <p
              className="text-[11px] leading-snug"
              style={{ color: 'hsl(var(--surah-theme-ayah-translation))' }}
            >
              {s.tr}
            </p>
          </div>
        );
      })}
    </div>
  );
};

const PreviewHeader: React.FC = () => (
  <div
    className="rounded-2xl p-4 text-center"
    style={{
      background:
        'linear-gradient(135deg, hsl(var(--surah-theme-header-bg)), hsl(var(--surah-theme-header-bg) / 0.85))',
    }}
  >
    <p className="font-arabic text-3xl mb-1" style={{ color: 'hsl(var(--surah-theme-header-arabic))' }}>
      الفاتحة
    </p>
    <p className="text-xs" style={{ color: 'hsl(var(--surah-theme-header-summary))' }}>
      The Opening • 7 verses, Meccan
    </p>
    <div
      className="mt-3 pt-2 border-t flex items-center justify-center gap-1.5"
      style={{ borderColor: 'hsl(var(--surah-theme-header-summary) / 0.25)' }}
    >
      <Play className="w-3 h-3" style={{ color: 'hsl(var(--surah-theme-header-summary))' }} />
      <span className="text-[10px]" style={{ color: 'hsl(var(--surah-theme-header-summary))' }}>
        Range Player: 1 → 7
      </span>
    </div>
  </div>
);

export default SurahThemeEditor;
