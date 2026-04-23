import React, { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useQuran } from '@/context/QuranContext';
import { buildTajweedForSurah } from '@/lib/tajweedOverlay';
import { sanitizeTajweedHTML } from '@/lib/sanitize';

const BISMILLAH_PLAIN = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

const FontSizeSelector: React.FC = () => {
  const { arabicFontSize, setArabicFontSize, tajweedFontSize, setTajweedFontSize } = useQuran();
  const [tajweedHtml, setTajweedHtml] = useState<string>('');

  // Load QCF V4 tajweed HTML for surah 1, ayah 1 (Bismillah) so the
  // preview shows the actual color font instead of plain fallback text.
  useEffect(() => {
    let cancelled = false;
    buildTajweedForSurah(1, [])
      .then((map) => {
        if (cancelled) return;
        const html = map.get(1);
        if (html) setTajweedHtml(html);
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

      {/* Plain Arabic */}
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
        <p
          className="arabic-text text-center p-3 bg-muted/30 rounded-xl"
          style={{ fontSize: `${2 * arabicFontSize}rem`, lineHeight: '2.6' }}
          dir="rtl"
        >
          {BISMILLAH_PLAIN}
        </p>
      </div>

      {/* Tajweed */}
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
        {tajweedHtml ? (
          <p
            className="tajweed-text text-center p-3 bg-muted/30 rounded-xl"
            style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: '2.8' }}
            dir="rtl"
            dangerouslySetInnerHTML={{ __html: sanitizeTajweedHTML(tajweedHtml) }}
          />
        ) : (
          <p
            className="arabic-text text-center p-3 bg-muted/30 rounded-xl opacity-70"
            style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: '2.8' }}
            dir="rtl"
          >
            {BISMILLAH_PLAIN}
          </p>
        )}
      </div>
    </div>
  );
};

export default FontSizeSelector;
