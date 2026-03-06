import React, { useState } from 'react';
import { Play, BookmarkPlus, Pin, Bookmark, Info, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  card: string;
  ayahCard: string;
  surahCard: string;
  surahHeader: string;
  surahHeaderText: string;
  foreground: string;
  arabicText: string;
  translationText: string;
  transliterationText: string;
  muted: string;
  mutedForeground: string;
  border: string;
}

interface ThemePreviewProps {
  theme: ThemeColors;
}

type PreviewTab = 'full' | 'surah-list' | 'surah-header' | 'ayah-card';

const ThemePreview: React.FC<ThemePreviewProps> = ({ theme }) => {
  const [activeTab, setActiveTab] = useState<PreviewTab>('full');

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: 'full', label: 'Full Page' },
    { id: 'surah-list', label: 'Surah List' },
    { id: 'surah-header', label: 'Header' },
    { id: 'ayah-card', label: 'Ayah Card' },
  ];

  const renderSurahCard = (name: string, arabic: string, verses: number, index: number) => (
    <div
      key={index}
      className="rounded-lg p-2.5 border flex items-center gap-2"
      style={{
        backgroundColor: `hsl(${theme.surahCard} / 0.85)`,
        borderColor: `hsl(${theme.border})`,
      }}
    >
      <div
        className="w-5 h-5 rounded rotate-45 flex items-center justify-center shrink-0"
        style={{ background: `linear-gradient(135deg, hsl(${theme.primary}), hsl(${theme.secondary}))` }}
      >
        <span className="text-[8px] font-bold -rotate-45" style={{ color: `hsl(${theme.background})` }}>
          {index + 1}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-medium truncate" style={{ color: `hsl(${theme.foreground})` }}>
          {name}
        </p>
        <p className="text-[8px]" style={{ color: `hsl(${theme.mutedForeground})` }}>
          {verses} verses
        </p>
      </div>
      <div className="flex items-center gap-1">
        <p className="text-xs font-arabic" style={{ color: `hsl(${theme.primary})` }}>
          {arabic}
        </p>
        <Bookmark className="w-3 h-3" style={{ color: `hsl(${theme.mutedForeground})` }} />
      </div>
    </div>
  );

  const renderSurahHeader = () => (
    <div
      className="rounded-xl p-4 text-center"
      style={{ background: `linear-gradient(135deg, hsl(${theme.surahHeader}), hsl(${theme.surahHeader} / 0.85))` }}
    >
      <p className="font-arabic text-2xl mb-1" style={{ color: `hsl(${theme.surahHeaderText})` }}>
        الفاتحة
      </p>
      <p className="text-[10px] opacity-80" style={{ color: `hsl(${theme.surahHeaderText})` }}>
        The Opening • 7 verses
      </p>
      <div className="mt-3 pt-2 border-t flex items-center justify-center gap-2" style={{ borderColor: `hsl(${theme.surahHeaderText} / 0.2)` }}>
        <Play className="w-3 h-3" style={{ color: `hsl(${theme.surahHeaderText} / 0.7)` }} />
        <span className="text-[9px]" style={{ color: `hsl(${theme.surahHeaderText} / 0.7)` }}>
          Range Player: 1 → 7
        </span>
      </div>
    </div>
  );

  const renderAyahCard = (number: number, arabic: string, translation: string, transliteration: string) => (
    <div
      className="rounded-xl p-3 border"
      style={{
        backgroundColor: `hsl(${theme.ayahCard} / 0.85)`,
        borderColor: `hsl(${theme.border})`,
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-medium"
            style={{ backgroundColor: `hsl(${theme.primary} / 0.1)`, color: `hsl(${theme.primary})` }}
          >
            {number}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <div className="w-5 h-5 rounded flex items-center justify-center">
            <Pin className="w-3 h-3" style={{ color: `hsl(${theme.mutedForeground})` }} />
          </div>
          <div className="w-5 h-5 rounded flex items-center justify-center">
            <BookmarkPlus className="w-3 h-3" style={{ color: `hsl(${theme.mutedForeground})` }} />
          </div>
          <div className="w-5 h-5 rounded flex items-center justify-center">
            <Play className="w-3 h-3" style={{ color: `hsl(${theme.mutedForeground})` }} />
          </div>
        </div>
      </div>
      <p className="font-arabic text-base text-right leading-relaxed mb-1.5" style={{ color: `hsl(${theme.arabicText})` }}>
        {arabic}
      </p>
      <p className="text-[9px] italic mb-1" style={{ color: `hsl(${theme.transliterationText})` }}>
        {transliteration}
      </p>
      <p className="text-[10px] leading-relaxed" style={{ color: `hsl(${theme.translationText})` }}>
        {translation}
      </p>
    </div>
  );

  const renderFullPage = () => (
    <div className="space-y-2">
      {/* Mini header bar */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded-lg" style={{ backgroundColor: `hsl(${theme.card})` }}>
        <div className="flex items-center gap-1.5">
          <ChevronLeft className="w-3 h-3" style={{ color: `hsl(${theme.foreground})` }} />
          <span className="text-[10px] font-medium" style={{ color: `hsl(${theme.foreground})` }}>Al-Fatihah</span>
        </div>
        <Info className="w-3 h-3" style={{ color: `hsl(${theme.mutedForeground})` }} />
      </div>

      {/* Surah header */}
      {renderSurahHeader()}

      {/* Ayah cards */}
      <div className="space-y-1.5">
        {renderAyahCard(1, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.', 'Bismillahir rahmanir raheem')}
        {renderAyahCard(2, 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ', 'All praise is for Allah—Lord of all worlds.', 'Alhamdu lillahi rabbil aalameen')}
      </div>
    </div>
  );

  const renderSurahList = () => (
    <div className="space-y-1.5">
      {renderSurahCard('Al-Fatihah', 'الفاتحة', 7, 0)}
      {renderSurahCard('Al-Baqarah', 'البقرة', 286, 1)}
      {renderSurahCard('Ali Imran', 'آل عمران', 200, 2)}
      {renderSurahCard('An-Nisa', 'النساء', 176, 3)}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <div 
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: `hsl(${theme.primary})` }}
        />
        <p className="text-xs font-medium text-foreground">Live Preview</p>
      </div>

      {/* Tab selector */}
      <div className="flex gap-1 p-1 rounded-xl bg-muted/50 border border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 text-[10px] py-1.5 rounded-lg font-medium transition-all",
              activeTab === tab.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Preview frame */}
      <div
        className="rounded-xl p-3 border-2 border-border overflow-hidden"
        style={{ backgroundColor: `hsl(${theme.background})` }}
      >
        {activeTab === 'full' && renderFullPage()}
        {activeTab === 'surah-list' && renderSurahList()}
        {activeTab === 'surah-header' && (
          <div className="space-y-2">
            {renderSurahHeader()}
            <p className="text-[9px] text-center" style={{ color: `hsl(${theme.mutedForeground})` }}>
              Surah header card shown at the top of each surah page
            </p>
          </div>
        )}
        {activeTab === 'ayah-card' && (
          <div className="space-y-2">
            {renderAyahCard(1, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.', 'Bismillahir rahmanir raheem')}
            {renderAyahCard(2, 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ', 'All praise is for Allah—Lord of all worlds.', 'Alhamdu lillahi rabbil aalameen')}
            <p className="text-[9px] text-center" style={{ color: `hsl(${theme.mutedForeground})` }}>
              Individual verse cards with Arabic text, translation, and controls
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ThemePreview;
