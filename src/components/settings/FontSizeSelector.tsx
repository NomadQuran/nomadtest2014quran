import React, { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useQuran } from '@/context/QuranContext';
import { useTajweedRenderer } from '@/hooks/useTajweedRenderer';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import AyahCard from '@/components/surah/AyahCard';

// Fallback plain Arabic for Surah 2 Ayah 1 (Alif Lam Meem)
const SURAH_2_AYAH_1_FALLBACK = 'الٓمٓ';
const PREVIEW_TRANSLATION = 'Alif-Lam-Meem.';
const PREVIEW_TRANSLITERATION = 'Alif-Laaam-Meeem';

const FontSizeSelector: React.FC = () => {
  const { arabicFontSize, setArabicFontSize, tajweedFontSize, setTajweedFontSize, tajweedColorMode } = useQuran();
  const tajweedRenderer = useTajweedRenderer();
  const [tajweedHtml, setTajweedHtml] = useState<string>('');
  const [plainArabic, setPlainArabic] = useState<string>(SURAH_2_AYAH_1_FALLBACK);

  // Load Surah 2, Ayah 1 — both plain and tajweed.
  useEffect(() => {
    let cancelled = false;
    tajweedRenderer.buildForSurah(2, [], { loadFonts: 'await' })
      .then((map) => {
        if (cancelled) return;
        const html = map.get(1);
        if (html) setTajweedHtml(html);
      })
      .catch(() => {});
    getKfgqpcSurah(2)
      .then((data) => {
        if (cancelled || !data) return;
        const ayah = data.chapter.find((a) => a.verse === 1);
        if (ayah?.text) setPlainArabic(ayah.text);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tajweedRenderer]);

  // No-op handlers — preview cards are non-interactive.
  const noopAsync = async () => {};
  const noop = () => {};

  // Shared base props for the preview AyahCards.
  const baseProps = {
    surahNumber: 2,
    ayahNumber: 1,
    translation: PREVIEW_TRANSLATION,
    transliteration: PREVIEW_TRANSLITERATION,
    index: 0,
    isCurrentlyPlaying: false,
    isRangePlaybackActive: false,
    isPinned: false,
    skipAnimation: true,
    solidWhiteCard: false,
    solidBeigeCard: false,
    ayahCardOpacity: 0.85,
    memorizedLevel: 0,
    showTransliteration: false,
    showTranslation: false,
    onUpdateProgress: noop,
    isThisPlaying: false,
    isThisLoading: false,
    isCurrentAyah: false,
    onPlayAyah: noopAsync,
    onStopAudio: noop,
    onTogglePin: noop,
    tajweedColorMode,
  };

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
        <Type className="w-4 h-4" />
        Font Size
      </h3>

      {/* Plain Arabic preview — uses real AyahCard */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Plain Arabic</p>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {Math.round(arabicFontSize * 100)}%
          </span>
        </div>
        <Slider
          value={[arabicFontSize]}
          onValueChange={([v]) => setArabicFontSize(v)}
          min={0.6}
          max={1.6}
          step={0.05}
          className="w-full"
        />
        <div className="overflow-hidden">
          <AyahCard
            {...baseProps}
            arabicText={plainArabic}
            isTajweed={false}
            useTajweed={false}
            arabicFontSize={arabicFontSize}
            tajweedFontSize={tajweedFontSize}
          />
        </div>
      </div>

      {/* Tajweed preview — uses real AyahCard */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Tajweed Script</p>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {Math.round(tajweedFontSize * 100)}%
          </span>
        </div>
        <Slider
          value={[tajweedFontSize]}
          onValueChange={([v]) => setTajweedFontSize(v)}
          min={0.6}
          max={1.6}
          step={0.05}
          className="w-full"
        />
        <div className="overflow-hidden">
          <AyahCard
            {...baseProps}
            arabicText={tajweedHtml || plainArabic}
            isTajweed={!!tajweedHtml}
            useTajweed={!!tajweedHtml}
            arabicFontSize={arabicFontSize}
            tajweedFontSize={tajweedFontSize}
          />
        </div>
      </div>
    </div>
  );
};

export default FontSizeSelector;
