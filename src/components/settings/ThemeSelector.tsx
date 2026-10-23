import React from 'react';
import { Moon, Sun, Monitor, Palette, Check } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { colorSchemes } from '@/data/colorSchemes';
import { useProfile } from '@/context/ProfileContext';
import { clearInlineThemeStyles } from '@/lib/themeUtils';
import { useQuran } from '@/context/QuranContext';

const ThemeSelector: React.FC = () => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { isAuthenticated, updateSettings } = useProfile();
  const { tajweedColorMode, setTajweedColorMode } = useQuran();
  const [colorScheme, setColorScheme] = React.useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('color-scheme') || 'nude-green';
    }
    return 'nude-green';
  });

  const handleSchemeChange = (schemeId: string) => {
    // Clear any inline custom theme overrides so data-scheme CSS takes effect
    clearInlineThemeStyles();
    // Sepia is a light background: switch Tajweed colours to match automatically
    if (schemeId === 'sepia' && tajweedColorMode !== 'light') setTajweedColorMode('light');
    else if (schemeId !== 'sepia' && colorScheme === 'sepia' && tajweedColorMode !== 'dark') setTajweedColorMode('dark');
    setColorScheme(schemeId);
    localStorage.setItem('color-scheme', schemeId);
    document.documentElement.setAttribute('data-scheme', schemeId);
    if (isAuthenticated) {
      updateSettings({ color_scheme: schemeId, custom_theme_colors: null });
    }
  };

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    if (isAuthenticated) {
      updateSettings({ theme_mode: newTheme });
    }
  };

  React.useEffect(() => {
    document.documentElement.setAttribute('data-scheme', colorScheme);
  }, [colorScheme]);

  const modes = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      {/* Dark Mode Toggle */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            {resolvedTheme === 'dark' ? (
              <Moon className="w-5 h-5 text-primary" />
            ) : (
              <Sun className="w-5 h-5 text-primary" />
            )}
          </div>
          <div>
            <p className="font-medium">Appearance</p>
            <p className="text-sm text-muted-foreground">
              Choose light, dark, or system theme
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {modes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => handleThemeChange(mode.id)}
              className={cn(
                "flex flex-col items-center gap-2 p-3 rounded-xl border transition-all",
                theme === mode.id
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border hover:border-primary/50"
              )}
            >
              <mode.icon className="w-5 h-5" />
              <span className="text-xs font-medium">{mode.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Color Scheme Selection */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center">
            <Palette className="w-5 h-5 text-secondary-foreground" />
          </div>
          <div>
            <p className="font-medium">Color Scheme</p>
            <p className="text-sm text-muted-foreground">
              Pick your preferred color palette
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {colorSchemes.map((scheme) => (
            <button
              key={scheme.id}
              onClick={() => handleSchemeChange(scheme.id)}
              className={cn(
                "p-3 rounded-xl border text-left transition-all",
                colorScheme === scheme.id
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-primary/50"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{scheme.name}</span>
                {colorScheme === scheme.id && (
                  <Check className="w-4 h-4 text-primary" />
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-2">
                {scheme.description}
              </p>
              {/* Color preview */}
              <div className="flex gap-1">
                <div
                  className="w-6 h-6 rounded-full border border-border/50"
                  style={{ backgroundColor: scheme.preview.primary }}
                />
                <div
                  className="w-6 h-6 rounded-full border border-border/50"
                  style={{ backgroundColor: scheme.preview.secondary }}
                />
                <div
                  className="w-6 h-6 rounded-full border border-border/50"
                  style={{ backgroundColor: scheme.preview.background }}
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ThemeSelector;
