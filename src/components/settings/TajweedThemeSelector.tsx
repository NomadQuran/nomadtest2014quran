import React from 'react';
import { Palette } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';

const TajweedThemeSelector: React.FC = () => {
  const { tajweedTheme, useTajweed } = useQuran();

  if (!useTajweed) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        <p className="text-sm">Enable Tajweed Script to see color legend</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
          <Palette className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">Tajweed Color Legend</p>
          <p className="text-sm text-muted-foreground">
            Dar Al-Marefa color scheme
          </p>
        </div>
      </div>

      <div className="p-4 bg-muted/30 rounded-xl">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <LegendItem color={tajweedTheme.colors.silent} label="Silent Letter" />
          <LegendItem color={tajweedTheme.colors.maddNormal} label="Normal Madd (2)" />
          <LegendItem color={tajweedTheme.colors.maddPermissible} label="Separated Madd (2/4/6)" />
          <LegendItem color={tajweedTheme.colors.maddObligatory} label="Connected Madd (4/5)" />
          <LegendItem color={tajweedTheme.colors.maddNecessary} label="Necessary Madd (6)" />
          <LegendItem color={tajweedTheme.colors.ghunnah} label="Ghunna / Ikhfa'" />
          <LegendItem color={tajweedTheme.colors.qalqalah} label="Qalqala (Echo)" />
          <LegendItem color={tajweedTheme.colors.tafkhim} label="Tafkhim (Heavy)" />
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
