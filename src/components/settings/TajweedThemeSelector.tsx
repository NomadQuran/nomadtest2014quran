import React from 'react';
import { Palette, Check } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';
import { cn } from '@/lib/utils';

const TajweedThemeSelector: React.FC = () => {
  const { tajweedTheme, setTajweedTheme, tajweedThemes, useTajweed } = useQuran();

  if (!useTajweed) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        <p className="text-sm">Enable Tajweed Script to customize colors</p>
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
          <p className="font-medium">Tajweed Color Theme</p>
          <p className="text-sm text-muted-foreground">
            Choose your preferred color scheme
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {tajweedThemes.map((theme) => (
          <button
            key={theme.id}
            onClick={() => setTajweedTheme(theme)}
            className={cn(
              "w-full p-3 rounded-xl border text-left transition-all duration-200",
              tajweedTheme.id === theme.id
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border hover:border-primary/50 hover:bg-muted/50"
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{theme.name}</span>
                {tajweedTheme.id === theme.id && (
                  <Check className="w-4 h-4 text-primary" />
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mb-3">{theme.description}</p>
            
            {/* Color preview - show the 8 distinct legend colors */}
            <div className="flex flex-wrap gap-1.5">
              <ColorDot color={theme.colors.silent} label="Silent Letter" />
              <ColorDot color={theme.colors.maddNormal} label="Normal Madd" />
              <ColorDot color={theme.colors.maddPermissible} label="Separated Madd" />
              <ColorDot color={theme.colors.maddObligatory} label="Connected Madd" />
              <ColorDot color={theme.colors.ghunnah} label="Ghunna/Ikhfa" />
              <ColorDot color={theme.colors.qalqalah} label="Qalqalah" />
              <ColorDot color={theme.colors.tafkhim} label="Tafkhim" />
            </div>
          </button>
        ))}
      </div>

      {/* Tajweed Legend */}
      <div className="mt-4 p-4 bg-muted/30 rounded-xl">
        <p className="text-xs font-medium mb-3 text-muted-foreground">Color Legend</p>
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

const ColorDot: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <div
    className="w-5 h-5 rounded-full border border-border/50 shadow-sm"
    style={{ backgroundColor: color }}
    title={label}
  />
);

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
