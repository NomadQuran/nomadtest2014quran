import React, { useEffect, useState } from 'react';
import { Palette, RotateCcw, Type, BookOpen, Square, Layers, Sun, Moon, Monitor, Check, ChevronDown, ChevronUp, Sparkles, ImageIcon, X } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Slider } from '@/components/ui/slider';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';

// Import background images
import alhambraInterior from '@/assets/backgrounds/alhambra-interior.jpg';
import moroccanRiad from '@/assets/backgrounds/moroccan-riad.jpg';
import mosqueInterior from '@/assets/backgrounds/mosque-interior.jpg';
import oceanTide from '@/assets/backgrounds/ocean-tide.jpg';
import mountains from '@/assets/backgrounds/mountains.jpg';
import desertDunes from '@/assets/backgrounds/desert-dunes.jpg';
import jungle from '@/assets/backgrounds/jungle.jpg';
import cosmos from '@/assets/backgrounds/cosmos.jpg';
import monsteraLeaf from '@/assets/backgrounds/monstera-leaf.jpg';
import tropicalPlant from '@/assets/backgrounds/tropical-plant.jpg';
import jungleWaterfall from '@/assets/backgrounds/jungle-waterfall.jpg';
import aerialShore from '@/assets/backgrounds/aerial-shore.jpg';
import saharaDunes from '@/assets/backgrounds/sahara-dunes.jpg';
import sunsetClouds from '@/assets/backgrounds/sunset-clouds.jpg';
import palmMoon from '@/assets/backgrounds/palm-moon.jpg';
import archPalms from '@/assets/backgrounds/arch-palms.jpg';
import coconuts from '@/assets/backgrounds/coconuts.jpg';
import desertMoon from '@/assets/backgrounds/desert-moon.jpg';
import nabawiArches from '@/assets/backgrounds/nabawi-arches.jpg';
import alhambraArchway from '@/assets/backgrounds/alhambra-archway.jpg';
import alhambraColumns from '@/assets/backgrounds/alhambra-columns.jpg';
import zelligeRiad from '@/assets/backgrounds/zellige-riad.jpg';


// Background image options
const backgroundImageOptions = [
  { id: 'none', name: 'None', src: null, isPattern: false },
  { id: 'pattern-diamonds', name: 'Diamonds', src: null, isPattern: true },
  { id: 'pattern-chevrons', name: 'Chevrons', src: null, isPattern: true },
  { id: 'pattern-dots', name: 'Dots', src: null, isPattern: true },
  { id: 'pattern-crosses', name: 'Grid', src: null, isPattern: true },
  { id: 'alhambra', name: 'Alhambra Palace', src: alhambraInterior, isPattern: false },
  { id: 'riad', name: 'Moroccan Riad', src: moroccanRiad, isPattern: false },
  { id: 'mosque', name: 'Mosque Interior', src: mosqueInterior, isPattern: false },
  { id: 'ocean', name: 'Ocean Tide', src: oceanTide, isPattern: false },
  { id: 'mountains', name: 'Mountains', src: mountains, isPattern: false },
  { id: 'desert', name: 'Desert Dunes', src: desertDunes, isPattern: false },
  { id: 'jungle', name: 'Jungle', src: jungle, isPattern: false },
  { id: 'cosmos', name: 'Cosmos', src: cosmos, isPattern: false },
  { id: 'monstera', name: 'Monstera Leaf', src: monsteraLeaf, isPattern: false },
  { id: 'tropical-plant', name: 'Tropical Plant', src: tropicalPlant, isPattern: false },
  { id: 'waterfall', name: 'Jungle Waterfall', src: jungleWaterfall, isPattern: false },
  { id: 'aerial-shore', name: 'Aerial Shore', src: aerialShore, isPattern: false },
  { id: 'sahara', name: 'Sahara Dunes', src: saharaDunes, isPattern: false },
  { id: 'sunset-clouds', name: 'Sunset Clouds', src: sunsetClouds, isPattern: false },
  { id: 'palm-moon', name: 'Palm Moon', src: palmMoon, isPattern: false },
  { id: 'arch-palms', name: 'Arch & Palms', src: archPalms, isPattern: false },
  { id: 'coconuts', name: 'Coconuts', src: coconuts, isPattern: false },
  { id: 'desert-moon', name: 'Desert Moon', src: desertMoon, isPattern: false },
  { id: 'nabawi-arches', name: 'Nabawi Arches', src: nabawiArches, isPattern: false },
  { id: 'alhambra-archway', name: 'Alhambra Archway', src: alhambraArchway, isPattern: false },
  { id: 'alhambra-columns', name: 'Alhambra Columns', src: alhambraColumns, isPattern: false },
  { id: 'zellige-riad', name: 'Zellige Riad', src: zelligeRiad, isPattern: false },
];

const BG_IMAGE_KEY = 'app-background-image';
// Complete theme presets with all colors - Immersive dark themes
const themePresets = [
  {
    id: 'emerald-gold',
    name: 'Emerald Night',
    description: 'Deep emerald with gold accents',
    colors: {
      primary: '160 84% 50%',
      secondary: '38 70% 50%',
      accent: '38 80% 55%',
      background: '150 40% 6%',
      card: '150 35% 12%',
      ayahCard: '150 35% 14%',
      foreground: '150 20% 92%',
      arabicText: '150 20% 92%',
      translationText: '150 15% 70%',
      transliterationText: '160 30% 60%',
      muted: '150 25% 15%',
      mutedForeground: '150 15% 55%',
    }
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Depths',
    description: 'Deep blue immersive theme',
    colors: {
      primary: '199 89% 60%',
      secondary: '199 89% 48%',
      accent: '199 89% 48%',
      background: '210 50% 7%',
      card: '210 45% 13%',
      ayahCard: '210 45% 15%',
      foreground: '200 20% 92%',
      arabicText: '200 20% 92%',
      translationText: '200 15% 70%',
      transliterationText: '199 40% 60%',
      muted: '210 30% 16%',
      mutedForeground: '200 15% 55%',
    }
  },
  {
    id: 'royal-purple',
    name: 'Royal Violet',
    description: 'Rich purple immersive theme',
    colors: {
      primary: '263 70% 70%',
      secondary: '263 70% 58%',
      accent: '263 70% 58%',
      background: '270 45% 8%',
      card: '270 40% 14%',
      ayahCard: '270 40% 16%',
      foreground: '270 20% 92%',
      arabicText: '270 20% 92%',
      translationText: '270 15% 70%',
      transliterationText: '263 40% 65%',
      muted: '270 30% 16%',
      mutedForeground: '270 15% 55%',
    }
  },
  {
    id: 'warm-brown',
    name: 'Amber Glow',
    description: 'Warm amber night theme',
    colors: {
      primary: '45 96% 55%',
      secondary: '38 92% 50%',
      accent: '38 92% 50%',
      background: '35 50% 6%',
      card: '35 45% 12%',
      ayahCard: '35 45% 14%',
      foreground: '40 20% 92%',
      arabicText: '40 20% 92%',
      translationText: '40 15% 70%',
      transliterationText: '45 40% 60%',
      muted: '35 30% 15%',
      mutedForeground: '35 15% 55%',
    }
  },
  {
    id: 'forest-green',
    name: 'Forest Night',
    description: 'Deep forest immersive theme',
    colors: {
      primary: '142 71% 55%',
      secondary: '142 71% 45%',
      accent: '142 71% 45%',
      background: '140 45% 6%',
      card: '140 40% 12%',
      ayahCard: '140 40% 14%',
      foreground: '140 20% 92%',
      arabicText: '140 20% 92%',
      translationText: '140 15% 70%',
      transliterationText: '142 40% 60%',
      muted: '140 30% 15%',
      mutedForeground: '140 15% 55%',
    }
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    description: 'Deep midnight immersive theme',
    colors: {
      primary: '217 91% 65%',
      secondary: '217 91% 55%',
      accent: '217 91% 55%',
      background: '222 47% 8%',
      card: '222 42% 14%',
      ayahCard: '222 42% 16%',
      foreground: '210 20% 92%',
      arabicText: '210 20% 92%',
      translationText: '210 15% 70%',
      transliterationText: '217 40% 65%',
      muted: '222 30% 16%',
      mutedForeground: '210 15% 55%',
    }
  },
  {
    id: 'rose-gold',
    name: 'Rose Gold',
    description: 'Elegant rose gold theme',
    colors: {
      primary: '350 89% 65%',
      secondary: '350 84% 55%',
      accent: '350 84% 55%',
      background: '350 45% 7%',
      card: '350 40% 13%',
      ayahCard: '350 40% 15%',
      foreground: '350 20% 92%',
      arabicText: '350 20% 92%',
      translationText: '350 15% 70%',
      transliterationText: '350 40% 65%',
      muted: '350 30% 16%',
      mutedForeground: '350 15% 55%',
    }
  },
  {
    id: 'slate-grey',
    name: 'Slate Grey',
    description: 'Cool grey monochrome theme',
    colors: {
      primary: '215 25% 63%',
      secondary: '215 16% 47%',
      accent: '215 20% 55%',
      background: '220 20% 7%',
      card: '220 15% 13%',
      ayahCard: '220 15% 15%',
      foreground: '220 10% 92%',
      arabicText: '220 10% 92%',
      translationText: '220 8% 70%',
      transliterationText: '215 15% 60%',
      muted: '220 12% 16%',
      mutedForeground: '220 8% 55%',
    }
  },
  {
    id: 'burnt-orange',
    name: 'Burnt Orange',
    description: 'Warm orange sunset theme',
    colors: {
      primary: '25 95% 53%',
      secondary: '21 90% 48%',
      accent: '25 90% 50%',
      background: '20 55% 6%',
      card: '20 45% 12%',
      ayahCard: '20 45% 14%',
      foreground: '25 20% 92%',
      arabicText: '25 20% 92%',
      translationText: '25 15% 70%',
      transliterationText: '25 40% 60%',
      muted: '20 30% 15%',
      mutedForeground: '20 15% 55%',
    }
  },
  {
    id: 'earth-brown',
    name: 'Earth Brown',
    description: 'Rich earthy brown theme',
    colors: {
      primary: '33 30% 50%',
      secondary: '30 30% 41%',
      accent: '33 35% 48%',
      background: '35 40% 7%',
      card: '35 30% 13%',
      ayahCard: '35 30% 15%',
      foreground: '35 15% 92%',
      arabicText: '35 15% 92%',
      translationText: '35 10% 70%',
      transliterationText: '33 25% 58%',
      muted: '35 22% 15%',
      mutedForeground: '35 10% 55%',
    }
  },
  {
    id: 'warm-beige',
    name: 'Warm Beige',
    description: 'Soft warm beige theme',
    colors: {
      primary: '30 40% 72%',
      secondary: '30 35% 64%',
      accent: '30 38% 68%',
      background: '35 25% 8%',
      card: '35 20% 14%',
      ayahCard: '35 20% 16%',
      foreground: '35 15% 92%',
      arabicText: '35 15% 92%',
      translationText: '35 10% 70%',
      transliterationText: '30 25% 62%',
      muted: '35 18% 16%',
      mutedForeground: '35 10% 55%',
    }
  },
];

interface CustomTheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  card: string;
  ayahCard: string;
  foreground: string;
  arabicText: string;
  translationText: string;
  transliterationText: string;
  muted: string;
  mutedForeground: string;
}

interface HSLColor {
  h: number;
  s: number;
  l: number;
}

const defaultTheme: CustomTheme = themePresets.find(p => p.id === 'emerald-gold')?.colors || themePresets[0].colors;

const STORAGE_KEY = 'unified-theme-colors';

// Parse HSL string to object
const parseHSL = (hslString: string): HSLColor => {
  const parts = hslString.split(' ');
  return {
    h: parseInt(parts[0]) || 0,
    s: parseInt(parts[1]) || 0,
    l: parseInt(parts[2]) || 50,
  };
};

// Convert HSL object to string
const hslToString = (hsl: HSLColor): string => {
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`;
};

// HSL Color Picker Component with three sliders
interface HSLColorPickerProps {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
}

const HSLColorPicker: React.FC<HSLColorPickerProps> = ({ label, icon, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const hsl = parseHSL(value);

  const updateHue = (newHue: number[]) => {
    onChange(hslToString({ ...hsl, h: newHue[0] }));
  };

  const updateSaturation = (newSat: number[]) => {
    onChange(hslToString({ ...hsl, s: newSat[0] }));
  };

  const updateLightness = (newLight: number[]) => {
    onChange(hslToString({ ...hsl, l: newLight[0] }));
  };

  const hueGradient = `linear-gradient(to right, 
    hsl(0, ${hsl.s}%, ${hsl.l}%), 
    hsl(60, ${hsl.s}%, ${hsl.l}%), 
    hsl(120, ${hsl.s}%, ${hsl.l}%), 
    hsl(180, ${hsl.s}%, ${hsl.l}%), 
    hsl(240, ${hsl.s}%, ${hsl.l}%), 
    hsl(300, ${hsl.s}%, ${hsl.l}%), 
    hsl(360, ${hsl.s}%, ${hsl.l}%)
  )`;

  const satGradient = `linear-gradient(to right, 
    hsl(${hsl.h}, 0%, ${hsl.l}%), 
    hsl(${hsl.h}, 100%, ${hsl.l}%)
  )`;

  const lightGradient = `linear-gradient(to right, 
    hsl(${hsl.h}, ${hsl.s}%, 0%), 
    hsl(${hsl.h}, ${hsl.s}%, 50%), 
    hsl(${hsl.h}, ${hsl.s}%, 100%)
  )`;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/50 transition-all bg-card">
          <div className="flex items-center gap-3">
            <div 
              className="w-10 h-10 rounded-lg border-2 border-border shadow-sm"
              style={{ backgroundColor: `hsl(${value})` }}
            />
            <div className="text-left">
              <div className="flex items-center gap-2">
                {icon}
                <span className="font-medium text-sm">{label}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                H: {hsl.h}° S: {hsl.s}% L: {hsl.l}%
              </span>
            </div>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 p-4 rounded-xl border border-border bg-muted/30 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Hue</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{hsl.h}°</span>
            </div>
            <div className="relative">
              <div 
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: hueGradient }}
              />
              <Slider
                value={[hsl.h]}
                onValueChange={updateHue}
                min={0}
                max={360}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Saturation</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{hsl.s}%</span>
            </div>
            <div className="relative">
              <div 
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: satGradient }}
              />
              <Slider
                value={[hsl.s]}
                onValueChange={updateSaturation}
                min={0}
                max={100}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Lightness</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{hsl.l}%</span>
            </div>
            <div className="relative">
              <div 
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: lightGradient }}
              />
              <Slider
                value={[hsl.l]}
                onValueChange={updateLightness}
                min={0}
                max={100}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

const ExtendedThemeSelector: React.FC = () => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { isAuthenticated, updateSettings } = useProfile();
  
  const [customTheme, setCustomTheme] = useState<CustomTheme>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {
          return defaultTheme;
        }
      }
    }
    return defaultTheme;
  });
  
  const [activeSection, setActiveSection] = useState<'presets' | 'custom'>('presets');
  
  const [selectedBackground, setSelectedBackground] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(BG_IMAGE_KEY) || 'mosque';
    }
    return 'mosque';
  });
  
  const [overlayOpacity, setOverlayOpacity] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      return parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
    }
    return 0.6;
  });

  // Apply all theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    
    // Core theme colors
    root.style.setProperty('--primary', customTheme.primary);
    root.style.setProperty('--secondary', customTheme.secondary);
    root.style.setProperty('--accent', customTheme.accent);
    root.style.setProperty('--background', customTheme.background);
    root.style.setProperty('--card', customTheme.card);
    root.style.setProperty('--foreground', customTheme.foreground);
    root.style.setProperty('--muted', customTheme.muted);
    root.style.setProperty('--muted-foreground', customTheme.mutedForeground);
    
    // Reading-specific colors
    root.style.setProperty('--custom-background', customTheme.background);
    root.style.setProperty('--custom-card', customTheme.card);
    root.style.setProperty('--custom-ayah-card', customTheme.ayahCard);
    root.style.setProperty('--custom-arabic-text', customTheme.arabicText);
    root.style.setProperty('--custom-translation-text', customTheme.translationText);
    root.style.setProperty('--custom-transliteration-text', customTheme.transliterationText);
    
    // Derived colors
    root.style.setProperty('--popover', customTheme.card);
    root.style.setProperty('--popover-foreground', customTheme.foreground);
    root.style.setProperty('--card-foreground', customTheme.foreground);
    root.style.setProperty('--ring', customTheme.primary);
    
    // Save to localStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customTheme));
    
    // Sync custom colors to profile
    if (isAuthenticated) {
      updateSettings({ custom_theme_colors: JSON.parse(JSON.stringify(customTheme)) } as any);
    }
  }, [customTheme]);

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    if (isAuthenticated) {
      updateSettings({ theme_mode: newTheme });
    }
  };

  const handleBackgroundChange = async (bgId: string) => {
    setSelectedBackground(bgId);
    localStorage.setItem(BG_IMAGE_KEY, bgId);
    
    // Sync to profile
    if (isAuthenticated) {
      updateSettings({ background_image: bgId } as any);
    }
    
    // Apply the background to the document
    const selectedBg = backgroundImageOptions.find(bg => bg.id === bgId);
    const root = document.documentElement;
    
    if (selectedBg?.isPattern) {
      const { cssPatterns } = await import('@/components/ThemeInitializer');
      const pattern = cssPatterns[bgId];
      if (pattern) {
        root.style.setProperty('--app-background-image', pattern.image);
        root.style.setProperty('--app-background-size', pattern.size);
        root.style.setProperty('--app-background-repeat', 'repeat');
        root.style.setProperty('--app-background-overlay', '0');
      }
    } else if (selectedBg && selectedBg.src) {
      root.style.setProperty('--app-background-image', `url(${selectedBg.src})`);
      root.style.setProperty('--app-background-size', 'cover');
      root.style.setProperty('--app-background-repeat', 'no-repeat');
      root.style.setProperty('--app-background-overlay', String(overlayOpacity));
    } else {
      root.style.setProperty('--app-background-image', 'none');
      root.style.setProperty('--app-background-size', 'cover');
      root.style.setProperty('--app-background-repeat', 'no-repeat');
      root.style.setProperty('--app-background-overlay', '0');
    }
    
    toast.success(`Background ${bgId === 'none' ? 'removed' : 'applied'}`);
  };

  const handleOpacityChange = (value: number[]) => {
    const opacity = value[0];
    setOverlayOpacity(opacity);
    localStorage.setItem('app-background-opacity', String(opacity));
    
    // Sync to profile
    if (isAuthenticated) {
      updateSettings({ background_opacity: opacity } as any);
    }
    
    const root = document.documentElement;
    if (selectedBackground !== 'none') {
      root.style.setProperty('--app-background-overlay', String(opacity));
    }
  };

  // Apply background on mount
  useEffect(() => {
    const selectedBg = backgroundImageOptions.find(bg => bg.id === selectedBackground);
    const root = document.documentElement;
    
    if (selectedBg?.isPattern) {
      import('@/components/ThemeInitializer').then(({ cssPatterns }) => {
        const pattern = cssPatterns[selectedBackground];
        if (pattern) {
          root.style.setProperty('--app-background-image', pattern.image);
          root.style.setProperty('--app-background-size', pattern.size);
          root.style.setProperty('--app-background-repeat', 'repeat');
          root.style.setProperty('--app-background-overlay', '0');
        }
      });
    } else if (selectedBg && selectedBg.src) {
      root.style.setProperty('--app-background-image', `url(${selectedBg.src})`);
      root.style.setProperty('--app-background-size', 'cover');
      root.style.setProperty('--app-background-repeat', 'no-repeat');
      root.style.setProperty('--app-background-overlay', String(overlayOpacity));
    } else {
      root.style.setProperty('--app-background-image', 'none');
      root.style.setProperty('--app-background-size', 'cover');
      root.style.setProperty('--app-background-repeat', 'no-repeat');
      root.style.setProperty('--app-background-overlay', '0');
    }
  }, [selectedBackground, overlayOpacity]);

  const applyPreset = (preset: typeof themePresets[0]) => {
    setCustomTheme(preset.colors);
    if (isAuthenticated) {
      updateSettings({ color_scheme: preset.id });
    }
    toast.success(`Applied "${preset.name}" theme`);
  };

  const updateCustomColor = (key: keyof CustomTheme, value: string) => {
    setCustomTheme(prev => ({ ...prev, [key]: value }));
  };

  const resetToDefault = () => {
    setCustomTheme(defaultTheme);
    toast.success('Theme reset to default');
  };

  const modes = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'Auto', icon: Monitor },
  ];

  // Color categories for custom section
  const colorCategories = [
    {
      title: 'Brand Colors',
      colors: [
        { key: 'primary' as const, label: 'Primary Color', icon: <Sparkles className="w-4 h-4 text-muted-foreground" /> },
        { key: 'secondary' as const, label: 'Secondary Color', icon: <Palette className="w-4 h-4 text-muted-foreground" /> },
        { key: 'accent' as const, label: 'Accent Color', icon: <Palette className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
    {
      title: 'Backgrounds',
      colors: [
        { key: 'background' as const, label: 'Page Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'card' as const, label: 'Card Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'ayahCard' as const, label: 'Ayah Card', icon: <BookOpen className="w-4 h-4 text-muted-foreground" /> },
        { key: 'muted' as const, label: 'Muted Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
    {
      title: 'Text Colors',
      colors: [
        { key: 'foreground' as const, label: 'Main Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'arabicText' as const, label: 'Arabic Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'translationText' as const, label: 'Translation', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'transliterationText' as const, label: 'Transliteration', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'mutedForeground' as const, label: 'Muted Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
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
            <p className="text-sm text-muted-foreground">Light, dark, or system</p>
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

      <Separator />

      {/* Background Image Selector */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            <ImageIcon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-medium">Background Image</p>
            <p className="text-sm text-muted-foreground">Beautiful Islamic architecture</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {backgroundImageOptions.map((bg) => (
            <button
              key={bg.id}
              onClick={() => handleBackgroundChange(bg.id)}
              className={cn(
                "relative rounded-xl border-2 transition-all overflow-hidden aspect-[3/4]",
                selectedBackground === bg.id
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border hover:border-primary/50"
              )}
            >
              {bg.src ? (
                <img 
                  src={bg.src} 
                  alt={bg.name}
                  className="w-full h-full object-cover"
                />
              ) : bg.isPattern ? (
                <div className={cn(
                  "w-full h-full",
                  bg.id === 'pattern-diamonds' && "bg-muted/50",
                  bg.id === 'pattern-chevrons' && "bg-muted/50",
                  bg.id === 'pattern-dots' && "bg-muted/50",
                  bg.id === 'pattern-crosses' && "bg-muted/50",
                )} style={{
                  backgroundColor: 'hsl(var(--custom-background))',
                  backgroundImage: bg.id === 'pattern-diamonds' 
                    ? 'repeating-linear-gradient(45deg, transparent, transparent 8px, hsl(var(--muted) / 0.25) 8px, hsl(var(--muted) / 0.25) 9px), repeating-linear-gradient(-45deg, transparent, transparent 8px, hsl(var(--muted) / 0.25) 8px, hsl(var(--muted) / 0.25) 9px)'
                    : bg.id === 'pattern-chevrons'
                    ? 'linear-gradient(135deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(225deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(315deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(45deg, hsl(var(--muted) / 0.18) 25%, transparent 25%)'
                    : bg.id === 'pattern-dots'
                    ? 'radial-gradient(circle, hsl(var(--muted) / 0.3) 2px, transparent 2px)'
                    : 'linear-gradient(hsl(var(--muted) / 0.2) 1.5px, transparent 1.5px), linear-gradient(90deg, hsl(var(--muted) / 0.2) 1.5px, transparent 1.5px)',
                  backgroundSize: bg.id === 'pattern-chevrons' ? '20px 20px' : bg.id === 'pattern-dots' ? '12px 12px' : bg.id === 'pattern-crosses' ? '16px 16px' : 'auto',
                }} />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                  <X className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                <p className="text-white text-xs font-medium text-center">{bg.name}</p>
              </div>
              {selectedBackground === bg.id && (
                <div className="absolute top-2 right-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                  <Check className="w-4 h-4 text-primary-foreground" />
                </div>
              )}
            </button>
          ))}
        </div>
        
        {/* Opacity Slider - Only show when background is selected */}
        {selectedBackground !== 'none' && (
          <div className="mt-4 p-4 rounded-xl border border-border bg-muted/30">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-sm font-medium">Overlay Opacity</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                {Math.round(overlayOpacity * 100)}%
              </span>
            </div>
            <Slider
              value={[overlayOpacity]}
              onValueChange={handleOpacityChange}
              min={0}
              max={0.95}
              step={0.05}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Lower = more visible background, Higher = better text readability
            </p>
          </div>
        )}
      </div>

      <Separator />

      {/* Unified Theme Customization */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center">
              <Layers className="w-5 h-5 text-secondary-foreground" />
            </div>
            <div>
              <p className="font-medium">Theme Colors</p>
              <p className="text-sm text-muted-foreground">Customize your experience</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={resetToDefault}>
            <RotateCcw className="w-4 h-4 mr-1" />
            Reset
          </Button>
        </div>

        {/* Presets / Custom Toggle */}
        <div className="flex gap-2 mb-4">
          <Button
            variant={activeSection === 'presets' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveSection('presets')}
            className="flex-1"
          >
            Presets
          </Button>
          <Button
            variant={activeSection === 'custom' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveSection('custom')}
            className="flex-1"
          >
            Custom
          </Button>
        </div>

        {activeSection === 'presets' ? (
          <div className="grid grid-cols-2 gap-2">
            {themePresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => applyPreset(preset)}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all hover:border-primary/50",
                  JSON.stringify(customTheme) === JSON.stringify(preset.colors)
                    ? "border-primary bg-primary/5"
                    : "border-border"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium">{preset.name}</p>
                  {JSON.stringify(customTheme) === JSON.stringify(preset.colors) && (
                    <Check className="w-4 h-4 text-primary" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-2">{preset.description}</p>
                <div className="flex gap-1">
                  <div
                    className="w-5 h-5 rounded-full border border-border/50"
                    style={{ backgroundColor: `hsl(${preset.colors.primary})` }}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-border/50"
                    style={{ backgroundColor: `hsl(${preset.colors.secondary})` }}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-border/50"
                    style={{ backgroundColor: `hsl(${preset.colors.background})` }}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-border/50"
                    style={{ backgroundColor: `hsl(${preset.colors.arabicText})` }}
                  />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <ScrollArea className="h-[500px] pr-2">
            <div className="space-y-6">
              {colorCategories.map((category) => (
                <div key={category.title}>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {category.title}
                  </h4>
                  <div className="space-y-2">
                    {category.colors.map((color) => (
                      <HSLColorPicker
                        key={color.key}
                        label={color.label}
                        icon={color.icon}
                        value={customTheme[color.key]}
                        onChange={(value) => updateCustomColor(color.key, value)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Live Preview */}
      <div className="rounded-xl border border-border p-4" style={{ backgroundColor: `hsl(${customTheme.background})` }}>
        <div className="flex items-center gap-2 mb-3">
          <div 
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: `hsl(${customTheme.primary})` }}
          />
          <p className="text-xs" style={{ color: `hsl(${customTheme.mutedForeground})` }}>Live Preview</p>
        </div>
        <div 
          className="rounded-lg p-3 mb-2 border" 
          style={{ 
            backgroundColor: `hsl(${customTheme.ayahCard})`,
            borderColor: `hsl(${customTheme.muted})`
          }}
        >
          <p 
            className="font-arabic text-xl text-right leading-loose mb-2"
            style={{ color: `hsl(${customTheme.arabicText})` }}
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <p 
            className="text-sm mb-1"
            style={{ color: `hsl(${customTheme.translationText})` }}
          >
            In the name of Allah, the Most Gracious, the Most Merciful.
          </p>
          <p 
            className="text-xs italic"
            style={{ color: `hsl(${customTheme.transliterationText})` }}
          >
            Bismillahir rahmanir raheem
          </p>
        </div>
        <div className="flex gap-2 mt-3">
          <div 
            className="px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ 
              backgroundColor: `hsl(${customTheme.primary})`,
              color: `hsl(${customTheme.background})`
            }}
          >
            Primary Button
          </div>
          <div 
            className="px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ 
              backgroundColor: `hsl(${customTheme.secondary})`,
              color: `hsl(${customTheme.background})`
            }}
          >
            Secondary
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExtendedThemeSelector;
