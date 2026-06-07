import React from 'react';
import { Palette } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';

const TajweedThemeSelector: React.FC = () => {
  const { tajweedTheme, useTajweed, tajweedColorMode } = useQuran();

  if (!useTajweed) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        <p className="text-sm">Enable Tajweed Script to see color legend</p>
      </div>
    );
  }

  const isDark = tajweedColorMode === 'dark';
  const palette = isDark ? tajweedTheme.darkColors : tajweedTheme.colors;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
          <Palette className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">Tajweed Color Legend</p>
          <p className="text-sm text-muted-foreground">
            Dar Al-Marefa · {isDark ? 'Dark' : 'Light'} palette
          </p>
        </div>
      </div>

      <div className="p-4 bg-muted/30 rounded-xl">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <LegendItem color={palette.silent} label="Silent Letter" />
          <LegendItem color={palette.maddNormal} label="Normal Madd (2)" />
          <LegendItem color={palette.maddPermissible} label="Separated Madd (2/4/6)" />
          <LegendItem color={palette.maddObligatory} label="Connected Madd (4/5)" />
          <LegendItem color={palette.maddNecessary} label="Necessary Madd (6)" />
          <LegendItem color={palette.ghunnah} label="Ghunna / Ikhfa'" />
          <LegendItem color={palette.qalqalah} label="Qalqala (Echo)" />
          <LegendItem color={palette.tafkhim} label="Tafkhim (Heavy)" />
        </div>
      </div>
    </div>
  );
};

const LegendItem: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <div className="flex items-center gap-2">
    <div
      className="w-3 h-3 rounded-full flex-shrink-0"
      style={{ backgroundColor: color }}
    />
    <span className="text-muted-foreground truncate">{label}</span>
  </div>
);

export default TajweedThemeSelector;
