import React from 'react';
import { Type } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { useQuran } from '@/context/QuranContext';

const FontSizeSelector: React.FC = () => {
  const { arabicFontSize, setArabicFontSize, tajweedFontSize, setTajweedFontSize } = useQuran();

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
          بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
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
        <p
          className="tajweed-text text-center p-3 bg-muted/30 rounded-xl"
          style={{ fontSize: `${2.1 * tajweedFontSize}rem`, lineHeight: '2.8' }}
          dir="rtl"
        >
          بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
        </p>
      </div>
    </div>
  );
};

export default FontSizeSelector;
