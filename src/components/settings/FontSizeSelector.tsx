import React, { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useQuran } from '@/context/QuranContext';
import { buildTajweedForSurah } from '@/lib/tajweedOverlay';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { sanitizeTajweedHTML } from '@/lib/sanitize';

// Fallback plain Arabic for Surah 2 Ayah 1 (Alif Lam Meem)
const SURAH_2_AYAH_1_FALLBACK = 'الٓمٓ';

const FontSizeSelector: React.FC = () => {
  const { arabicFontSize, setArabicFontSize, tajweedFontSize, setTajweedFontSize } = useQuran();
  const [tajweedHtml, setTajweedHtml] = useState<string>('');
  const [plainArabic, setPlainArabic] = useState<string>(SURAH_2_AYAH_1_FALLBACK);

  // Load Surah 2, Ayah 1 — both plain and tajweed — to mirror AyahCard exactly.
  useEffect(() => {
    let cancelled = false;
    buildTajweedForSurah(2, [])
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
  }, []);

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
        <Type className="w-4 h-4" />
        Font Size
      </h3>

      {/* Plain Arabic — mirrors AyahCard plain rendering */}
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
        <div
          className="rounded-2xl p-5 border-2 border-border/50 overflow-hidden"
          style={{ backgroundColor: 'hsl(var(--custom-ayah-card) / 0.85)' }}
        >
          <p
            className="arabic-text leading-loose text-right"
            style={{
              color: 'hsl(var(--custom-arabic-text))',
              fontSize: `${2 * arabicFontSize}rem`,
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
            }}
            dir="rtl"
          >
            {plainArabic}
          </p>
        </div>
      </div>

      {/* Tajweed — mirrors AyahCard tajweed rendering (beige container) */}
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
        <div
          className="rounded-2xl p-5 border-2 border-border/50 overflow-hidden"
          style={{ backgroundColor: 'hsl(var(--custom-ayah-card) / 0.85)' }}
        >
          <div
            className="rounded-xl text-center overflow-hidden border border-border/30"
            style={{ backgroundColor: '#e8dcc8' }}
          >
            {tajweedHtml ? (
              <p
                className="tajweed-text text-center inline-block"
                style={{
                  fontSize: `${2.1 * tajweedFontSize}rem`,
                  lineHeight: '2.8',
                  padding: '1rem',
                  maxWidth: '100%',
                  wordWrap: 'break-word',
                  overflowWrap: 'break-word',
                }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: sanitizeTajweedHTML(tajweedHtml) }}
              />
            ) : (
              <p
                className="arabic-text text-center inline-block opacity-70"
                style={{
                  fontSize: `${2.1 * tajweedFontSize}rem`,
                  lineHeight: '2.8',
                  padding: '1rem',
                  maxWidth: '100%',
                  color: '#1a1a1a',
                }}
                dir="rtl"
              >
                {plainArabic}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FontSizeSelector;
