import React, { useEffect, useRef, useState } from 'react';
import { Palette, RotateCcw, Type, BookOpen, Square, Layers, Check, Sparkles, ImageIcon, X, LayoutGrid, Heading, FileText, ChevronDown, Grid3X3, Image, GraduationCap, Save, Trash2, Plus, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';
import HSLColorPicker from '@/components/settings/theme/HSLColorPicker';
import ThemePreview from '@/components/settings/theme/ThemePreview';
import ExportImportDialog from '@/components/settings/theme/ExportImportDialog';
import {
  loadLearnTheme,
  saveLearnTheme,
  resetLearnSurface,
  applyLearnPreset,
  parseLearnThemeFromJson,
  LEARN_THEME_PRESETS,
  DEFAULT_LEARN_THEME,
  type LearnTheme,
  type LearnSurfaceKey,
} from '@/lib/learnTheme';
import {
  loadMainPresets,
  saveMainPreset,
  deleteMainPreset,
  loadLearnPresets,
  saveLearnPreset,
  deleteLearnPreset,
  type MainCustomPreset,
} from '@/lib/customPresets';

// Import background images
import alhambraInterior from '@/assets/backgrounds/alhambra-interior.jpg';
import moroccanRiad from '@/assets/backgrounds/moroccan-riad.jpg';
import mosqueInterior from '@/assets/backgrounds/mosque-interior.jpg';
import oceanTide from '@/assets/backgrounds/ocean-tide.jpg';
import mountains from '@/assets/backgrounds/mountains.jpg';
import jungle from '@/assets/backgrounds/jungle.jpg';
import cosmos from '@/assets/backgrounds/cosmos.jpg';
import jungleWaterfall from '@/assets/backgrounds/jungle-waterfall.jpg';
import aerialShore from '@/assets/backgrounds/aerial-shore.jpg';
import sunsetClouds from '@/assets/backgrounds/sunset-clouds.jpg';
import palmMoon from '@/assets/backgrounds/palm-moon.jpg';
import desertMoon from '@/assets/backgrounds/desert-moon.jpg';
import nabawiArches from '@/assets/backgrounds/nabawi-arches.jpg';
import alhambraArchway from '@/assets/backgrounds/alhambra-archway.jpg';
import alhambraColumns from '@/assets/backgrounds/alhambra-columns.jpg';
import zelligeRiad from '@/assets/backgrounds/zellige-riad.jpg';
import domeInterior from '@/assets/backgrounds/dome-interior.jpg';
import courtyardFountain from '@/assets/backgrounds/courtyard-fountain.jpg';
import mihrabGolden from '@/assets/backgrounds/mihrab-golden.jpg';
import archesCorridor from '@/assets/backgrounds/arches-corridor.jpg';
import geometricCeiling from '@/assets/backgrounds/geometric-ceiling.jpg';

const backgroundImageOptions = [
  { id: 'none', name: 'None', src: null, isPattern: false },
  { id: 'pattern-mosaic', name: 'Diamonds', src: null, isPattern: true },
  { id: 'alhambra', name: 'Alhambra Palace', src: alhambraInterior, isPattern: false },
  { id: 'riad', name: 'Moroccan Riad', src: moroccanRiad, isPattern: false },
  { id: 'mosque', name: 'Mosque Interior', src: mosqueInterior, isPattern: false },
  { id: 'ocean', name: 'Ocean Tide', src: oceanTide, isPattern: false },
  { id: 'mountains', name: 'Mountains', src: mountains, isPattern: false },
  { id: 'jungle', name: 'Jungle', src: jungle, isPattern: false },
  { id: 'cosmos', name: 'Cosmos', src: cosmos, isPattern: false },
  { id: 'waterfall', name: 'Jungle Waterfall', src: jungleWaterfall, isPattern: false },
  { id: 'aerial-shore', name: 'Aerial Shore', src: aerialShore, isPattern: false },
  { id: 'sunset-clouds', name: 'Sunset Clouds', src: sunsetClouds, isPattern: false },
  { id: 'palm-moon', name: 'Palm Moon', src: palmMoon, isPattern: false },
  { id: 'desert-moon', name: 'Desert Moon', src: desertMoon, isPattern: false },
  { id: 'nabawi-arches', name: 'Nabawi Arches', src: nabawiArches, isPattern: false },
  { id: 'alhambra-archway', name: 'Alhambra Archway', src: alhambraArchway, isPattern: false },
  { id: 'alhambra-columns', name: 'Alhambra Columns', src: alhambraColumns, isPattern: false },
  { id: 'zellige-riad', name: 'Zellige Riad', src: zelligeRiad, isPattern: false },
  { id: 'dome-interior', name: 'Dome Interior', src: domeInterior, isPattern: false },
  { id: 'courtyard-fountain', name: 'Courtyard Fountain', src: courtyardFountain, isPattern: false },
  { id: 'mihrab-golden', name: 'Golden Mihrab', src: mihrabGolden, isPattern: false },
  { id: 'arches-corridor', name: 'Arches Corridor', src: archesCorridor, isPattern: false },
  { id: 'geometric-ceiling', name: 'Geometric Ceiling', src: geometricCeiling, isPattern: false },
];

const patternOptions = backgroundImageOptions.filter(bg => bg.isPattern);
const pictureOptions = backgroundImageOptions.filter(bg => bg.src !== null && !bg.isPattern);

const BG_IMAGE_KEY = 'app-background-image';

// Collapsible folder for background options
const BackgroundFolder: React.FC<{
  title: string;
  icon: React.ReactNode;
  count: number;
  hasActiveSelection: boolean;
  children: React.ReactNode;
}> = ({ title, icon, count, hasActiveSelection, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mb-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full flex items-center justify-between p-3 rounded-xl border transition-all",
          hasActiveSelection
            ? "border-primary/50 bg-primary/5"
            : "border-border hover:border-primary/30 bg-card"
        )}
      >
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center",
            hasActiveSelection ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
          )}>
            {icon}
          </div>
          <div className="text-left">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <p className="text-xs text-muted-foreground">{count} options</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasActiveSelection && (
            <div className="w-2 h-2 rounded-full bg-primary" />
          )}
          <ChevronDown className={cn(
            "w-4 h-4 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )} />
        </div>
      </button>
      {isOpen && (
        <div className="mt-2 p-3 rounded-xl border border-border bg-muted/20">
          {children}
        </div>
      )}
    </div>
  );
};

// Single background option tile
const BackgroundOption: React.FC<{
  bg: typeof backgroundImageOptions[0];
  isSelected: boolean;
  onSelect: (id: string) => void;
}> = ({ bg, isSelected, onSelect }) => (
  <button
    onClick={() => onSelect(bg.id)}
    className={cn(
      "relative rounded-xl border-2 transition-all overflow-hidden",
      bg.isPattern ? "aspect-square" : "aspect-[3/4]",
      isSelected
        ? "border-primary ring-2 ring-primary/20"
        : "border-border hover:border-primary/50"
    )}
  >
    {bg.src ? (
      <img src={bg.src} alt={bg.name} className="w-full h-full object-cover" />
    ) : bg.isPattern ? (
      <div className="w-full h-full" style={{
        backgroundColor: 'hsl(var(--custom-background))',
        backgroundImage: 'linear-gradient(135deg, hsl(var(--muted) / 0.2) 25%, transparent 25%), linear-gradient(225deg, hsl(var(--muted) / 0.2) 25%, transparent 25%), linear-gradient(315deg, hsl(var(--muted) / 0.2) 25%, transparent 25%), linear-gradient(45deg, hsl(var(--muted) / 0.2) 25%, transparent 25%)',
        backgroundSize: '16px 16px',
      }} />
    ) : null}
    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
      <p className="text-white text-[10px] font-medium text-center">{bg.name}</p>
    </div>
    {isSelected && (
      <div className="absolute top-1.5 right-1.5 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
        <Check className="w-3 h-3 text-primary-foreground" />
      </div>
    )}
  </button>
);

export interface CustomTheme {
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

const themePresets: { id: string; name: string; description: string; colors: CustomTheme }[] = [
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
      surahCard: '150 35% 12%',
      surahHeader: '160 84% 50%',
      surahHeaderText: '150 40% 6%',
      foreground: '150 20% 92%',
      arabicText: '150 20% 92%',
      translationText: '150 15% 70%',
      transliterationText: '160 30% 60%',
      muted: '150 25% 15%',
      mutedForeground: '150 15% 55%',
      border: '150 25% 18%',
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
      surahCard: '210 45% 13%',
      surahHeader: '199 89% 60%',
      surahHeaderText: '210 50% 7%',
      foreground: '200 20% 92%',
      arabicText: '200 20% 92%',
      translationText: '200 15% 70%',
      transliterationText: '199 40% 60%',
      muted: '210 30% 16%',
      mutedForeground: '200 15% 55%',
      border: '210 30% 18%',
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
      surahCard: '270 40% 14%',
      surahHeader: '263 70% 70%',
      surahHeaderText: '270 45% 8%',
      foreground: '270 20% 92%',
      arabicText: '270 20% 92%',
      translationText: '270 15% 70%',
      transliterationText: '263 40% 65%',
      muted: '270 30% 16%',
      mutedForeground: '270 15% 55%',
      border: '270 30% 20%',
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
      surahCard: '35 45% 12%',
      surahHeader: '45 96% 55%',
      surahHeaderText: '35 50% 6%',
      foreground: '40 20% 92%',
      arabicText: '40 20% 92%',
      translationText: '40 15% 70%',
      transliterationText: '45 40% 60%',
      muted: '35 30% 15%',
      mutedForeground: '35 15% 55%',
      border: '35 30% 18%',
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
      surahCard: '140 40% 12%',
      surahHeader: '142 71% 55%',
      surahHeaderText: '140 45% 6%',
      foreground: '140 20% 92%',
      arabicText: '140 20% 92%',
      translationText: '140 15% 70%',
      transliterationText: '142 40% 60%',
      muted: '140 30% 15%',
      mutedForeground: '140 15% 55%',
      border: '140 30% 18%',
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
      surahCard: '222 42% 14%',
      surahHeader: '217 91% 65%',
      surahHeaderText: '222 47% 8%',
      foreground: '210 20% 92%',
      arabicText: '210 20% 92%',
      translationText: '210 15% 70%',
      transliterationText: '217 40% 65%',
      muted: '222 30% 16%',
      mutedForeground: '210 15% 55%',
      border: '222 30% 20%',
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
      surahCard: '350 40% 13%',
      surahHeader: '350 89% 65%',
      surahHeaderText: '350 45% 7%',
      foreground: '350 20% 92%',
      arabicText: '350 20% 92%',
      translationText: '350 15% 70%',
      transliterationText: '350 40% 65%',
      muted: '350 30% 16%',
      mutedForeground: '350 15% 55%',
      border: '350 30% 18%',
    }
  },
  {
    id: 'slate-grey',
    name: 'Slate Grey',
    description: 'Cool grey monochrome',
    colors: {
      primary: '215 25% 63%',
      secondary: '215 16% 47%',
      accent: '215 20% 55%',
      background: '220 20% 7%',
      card: '220 15% 13%',
      ayahCard: '220 15% 15%',
      surahCard: '220 15% 13%',
      surahHeader: '215 25% 63%',
      surahHeaderText: '220 20% 7%',
      foreground: '220 10% 92%',
      arabicText: '220 10% 92%',
      translationText: '220 8% 70%',
      transliterationText: '215 15% 60%',
      muted: '220 12% 16%',
      mutedForeground: '220 8% 55%',
      border: '220 12% 20%',
    }
  },
  {
    id: 'burnt-orange',
    name: 'Burnt Orange',
    description: 'Warm orange sunset',
    colors: {
      primary: '25 95% 53%',
      secondary: '21 90% 48%',
      accent: '25 90% 50%',
      background: '20 55% 6%',
      card: '20 45% 12%',
      ayahCard: '20 45% 14%',
      surahCard: '20 45% 12%',
      surahHeader: '25 95% 53%',
      surahHeaderText: '20 55% 6%',
      foreground: '25 20% 92%',
      arabicText: '25 20% 92%',
      translationText: '25 15% 70%',
      transliterationText: '25 40% 60%',
      muted: '20 30% 15%',
      mutedForeground: '20 15% 55%',
      border: '20 30% 18%',
    }
  },
  {
    id: 'earth-brown',
    name: 'Earth Brown',
    description: 'Rich earthy brown',
    colors: {
      primary: '33 30% 50%',
      secondary: '30 30% 41%',
      accent: '33 35% 48%',
      background: '35 40% 7%',
      card: '35 30% 13%',
      ayahCard: '35 30% 15%',
      surahCard: '35 30% 13%',
      surahHeader: '33 30% 50%',
      surahHeaderText: '35 40% 7%',
      foreground: '35 15% 92%',
      arabicText: '35 15% 92%',
      translationText: '35 10% 70%',
      transliterationText: '33 25% 58%',
      muted: '35 22% 15%',
      mutedForeground: '35 10% 55%',
      border: '35 22% 20%',
    }
  },
  {
    id: 'warm-beige',
    name: 'Warm Beige',
    description: 'Soft warm beige',
    colors: {
      primary: '30 40% 72%',
      secondary: '30 35% 64%',
      accent: '30 38% 68%',
      background: '35 25% 8%',
      card: '35 20% 14%',
      ayahCard: '35 20% 16%',
      surahCard: '35 20% 14%',
      surahHeader: '30 40% 72%',
      surahHeaderText: '35 25% 8%',
      foreground: '35 15% 92%',
      arabicText: '35 15% 92%',
      translationText: '35 10% 70%',
      transliterationText: '30 25% 62%',
      muted: '35 18% 16%',
      mutedForeground: '35 10% 55%',
      border: '35 18% 20%',
    }
  },
  {
    id: 'nude-green',
    name: 'Sage Cream',
    description: 'Soft muted sage with creamy tones',
    colors: {
      primary: '135 18% 48%',
      secondary: '140 14% 38%',
      accent: '135 16% 42%',
      background: '140 18% 8%',
      card: '140 15% 13%',
      ayahCard: '140 14% 15%',
      surahCard: '140 15% 13%',
      surahHeader: '135 18% 48%',
      surahHeaderText: '40 30% 92%',
      foreground: '40 25% 88%',
      arabicText: '40 25% 88%',
      translationText: '40 15% 62%',
      transliterationText: '135 14% 55%',
      muted: '140 12% 16%',
      mutedForeground: '40 15% 55%',
      border: '140 12% 18%',
    }
  },
  {
    id: 'nude-blue',
    name: 'Dusty Blue',
    description: 'Muted dusty blue with creamy tones',
    colors: {
      primary: '207 22% 52%',
      secondary: '207 18% 42%',
      accent: '207 20% 46%',
      background: '210 16% 8%',
      card: '210 14% 13%',
      ayahCard: '210 13% 15%',
      surahCard: '210 14% 13%',
      surahHeader: '207 22% 52%',
      surahHeaderText: '38 25% 92%',
      foreground: '38 22% 88%',
      arabicText: '38 22% 88%',
      translationText: '38 12% 62%',
      transliterationText: '207 16% 55%',
      muted: '210 12% 16%',
      mutedForeground: '38 12% 55%',
      border: '210 12% 18%',
    }
  },
  {
    id: 'nude-yellow',
    name: 'Honey Cream',
    description: 'Soft muted honey with creamy tones',
    colors: {
      primary: '38 35% 48%',
      secondary: '38 28% 38%',
      accent: '38 30% 42%',
      background: '38 20% 8%',
      card: '38 18% 13%',
      ayahCard: '38 16% 15%',
      surahCard: '38 18% 13%',
      surahHeader: '38 35% 48%',
      surahHeaderText: '42 30% 92%',
      foreground: '42 28% 88%',
      arabicText: '42 28% 88%',
      translationText: '42 15% 62%',
      transliterationText: '38 22% 55%',
      muted: '38 14% 16%',
      mutedForeground: '42 15% 55%',
      border: '38 14% 18%',
    }
  },
  {
    id: 'nude-orange',
    name: 'Apricot Blush',
    description: 'Muted apricot with creamy tones',
    colors: {
      primary: '20 30% 50%',
      secondary: '20 24% 40%',
      accent: '20 26% 44%',
      background: '20 18% 8%',
      card: '20 16% 13%',
      ayahCard: '20 14% 15%',
      surahCard: '20 16% 13%',
      surahHeader: '20 30% 50%',
      surahHeaderText: '35 25% 92%',
      foreground: '35 22% 88%',
      arabicText: '35 22% 88%',
      translationText: '35 12% 62%',
      transliterationText: '20 20% 55%',
      muted: '20 12% 16%',
      mutedForeground: '35 12% 55%',
      border: '20 12% 18%',
    }
  },
  {
    id: 'nude-pink',
    name: 'Rose Petal',
    description: 'Soft dusty rose with creamy tones',
    colors: {
      primary: '345 20% 52%',
      secondary: '345 16% 42%',
      accent: '345 18% 46%',
      background: '345 14% 8%',
      card: '345 12% 13%',
      ayahCard: '345 11% 15%',
      surahCard: '345 12% 13%',
      surahHeader: '345 20% 52%',
      surahHeaderText: '20 22% 92%',
      foreground: '20 20% 88%',
      arabicText: '20 20% 88%',
      translationText: '20 12% 62%',
      transliterationText: '345 14% 55%',
      muted: '345 10% 16%',
      mutedForeground: '20 12% 55%',
      border: '345 10% 18%',
    }
  },
  {
    id: 'nude-brown',
    name: 'Mocha Cream',
    description: 'Warm muted mocha with creamy tones',
    colors: {
      primary: '25 18% 45%',
      secondary: '25 14% 36%',
      accent: '25 16% 40%',
      background: '25 18% 8%',
      card: '25 16% 13%',
      ayahCard: '25 14% 15%',
      surahCard: '25 16% 13%',
      surahHeader: '25 18% 45%',
      surahHeaderText: '35 25% 92%',
      foreground: '35 22% 88%',
      arabicText: '35 22% 88%',
      translationText: '35 12% 62%',
      transliterationText: '25 14% 52%',
      muted: '25 12% 16%',
      mutedForeground: '35 12% 55%',
      border: '25 12% 18%',
    }
  },
  {
    id: 'nude-beige',
    name: 'Almond Silk',
    description: 'Muted almond beige with creamy tones',
    colors: {
      primary: '32 22% 50%',
      secondary: '32 18% 40%',
      accent: '32 20% 44%',
      background: '32 16% 8%',
      card: '32 14% 13%',
      ayahCard: '32 12% 15%',
      surahCard: '32 14% 13%',
      surahHeader: '32 22% 50%',
      surahHeaderText: '38 25% 92%',
      foreground: '38 22% 88%',
      arabicText: '38 22% 88%',
      translationText: '38 12% 62%',
      transliterationText: '32 16% 55%',
      muted: '32 10% 16%',
      mutedForeground: '38 12% 55%',
      border: '32 10% 18%',
    }
  },
  {
    id: 'nude-grey',
    name: 'Dove Grey',
    description: 'Soft muted grey with warm tones',
    colors: {
      primary: '0 0% 50%',
      secondary: '0 0% 40%',
      accent: '0 0% 44%',
      background: '30 6% 8%',
      card: '30 5% 13%',
      ayahCard: '30 4% 15%',
      surahCard: '30 5% 13%',
      surahHeader: '0 0% 50%',
      surahHeaderText: '30 12% 92%',
      foreground: '30 10% 88%',
      arabicText: '30 10% 88%',
      translationText: '30 6% 62%',
      transliterationText: '0 0% 55%',
      muted: '30 4% 16%',
      mutedForeground: '30 6% 55%',
      border: '30 4% 18%',
    }
  },
  {
    id: 'nude-baby-blue',
    name: 'Cloud Blue',
    description: 'Gentle muted baby blue with creamy tones',
    colors: {
      primary: '198 25% 55%',
      secondary: '198 20% 45%',
      accent: '198 22% 48%',
      background: '200 14% 8%',
      card: '200 12% 13%',
      ayahCard: '200 11% 15%',
      surahCard: '200 12% 13%',
      surahHeader: '198 25% 55%',
      surahHeaderText: '38 22% 92%',
      foreground: '38 20% 88%',
      arabicText: '38 20% 88%',
      translationText: '38 10% 62%',
      transliterationText: '198 18% 55%',
      muted: '200 10% 16%',
      mutedForeground: '38 10% 55%',
      border: '200 10% 18%',
    }
  },
  {
    id: 'nude-purple',
    name: 'Lavender Mist',
    description: 'Soft muted lavender with creamy tones',
    colors: {
      primary: '268 18% 50%',
      secondary: '268 14% 40%',
      accent: '268 16% 44%',
      background: '270 12% 8%',
      card: '270 10% 13%',
      ayahCard: '270 9% 15%',
      surahCard: '270 10% 13%',
      surahHeader: '268 18% 50%',
      surahHeaderText: '30 20% 92%',
      foreground: '30 18% 88%',
      arabicText: '30 18% 88%',
      translationText: '30 10% 62%',
      transliterationText: '268 14% 55%',
      muted: '270 8% 16%',
      mutedForeground: '30 10% 55%',
      border: '270 8% 18%',
    }
  },
];

const defaultTheme: CustomTheme = (themePresets.find(p => p.id === 'nude-green') ?? themePresets[0]).colors;

const STORAGE_KEY = 'unified-theme-colors';

// Migrate old theme data that lacks new fields
const migrateTheme = (stored: any): CustomTheme => {
  const base = defaultTheme;
  return {
    ...base,
    ...stored,
    surahCard: stored.surahCard || stored.card || base.surahCard,
    surahHeader: stored.surahHeader || stored.primary || base.surahHeader,
    surahHeaderText: stored.surahHeaderText || stored.background || base.surahHeaderText,
    border: stored.border || base.border,
  };
};

const ExtendedThemeSelector: React.FC = () => {
  const { isAuthenticated, updateSettings } = useProfile();
  
  const [customTheme, setCustomTheme] = useState<CustomTheme>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          return migrateTheme(JSON.parse(stored));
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

  const [ayahCardOpacity, setAyahCardOpacity] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      return parseFloat(localStorage.getItem('ayah-card-opacity') || '0.85');
    }
    return 0.85;
  });

  const [solidWhiteCard, setSolidWhiteCard] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ayah-card-solid-white') === 'true';
    }
    return false;
  });

  const [solidBeigeCard, setSolidBeigeCard] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ayah-card-solid-beige') === 'true';
    }
    return false;
  });

  const [learnTheme, setLearnTheme] = useState<LearnTheme>(() => loadLearnTheme());
  const learnThemeHydratedRef = useRef(false);

  // Unified user-saved presets — each snapshot captures BOTH the main color
  // theme and the Learn-card theme so a preset fully restores the look.
  interface UnifiedPresetBundle {
    theme: CustomTheme;
    learn: LearnTheme;
  }
  const [mainPresets, setMainPresets] = useState<MainCustomPreset<UnifiedPresetBundle>[]>(
    () => loadMainPresets<UnifiedPresetBundle>(),
  );
  const [mainPresetName, setMainPresetName] = useState('');

  const handleSaveMainPreset = () => {
    if (!mainPresetName.trim()) {
      toast.error('Give your preset a name');
      return;
    }
    const bundle: UnifiedPresetBundle = { theme: customTheme, learn: learnTheme };
    const next = saveMainPreset<UnifiedPresetBundle>(mainPresetName, bundle);
    setMainPresets(next);
    setMainPresetName('');
    toast.success('Preset saved');
  };

  const handleApplyMainPreset = (preset: MainCustomPreset<UnifiedPresetBundle>) => {
    // Backward-compat: older saved presets stored a bare CustomTheme directly.
    const raw = preset.theme as unknown;
    if (raw && typeof raw === 'object' && 'theme' in raw && 'learn' in raw) {
      const bundle = raw as UnifiedPresetBundle;
      setCustomTheme(bundle.theme);
      setLearnTheme(bundle.learn);
      saveLearnTheme(bundle.learn);
    } else {
      setCustomTheme(raw as CustomTheme);
    }
    toast.success(`Applied "${preset.name}"`);
  };

  const handleDeleteMainPreset = (id: string, name: string) => {
    const next = deleteMainPreset(id) as MainCustomPreset<UnifiedPresetBundle>[];
    setMainPresets(next);
    toast.success(`Removed "${name}"`);
  };


  // Export / Import dialog state
  const [mainExportOpen, setMainExportOpen] = useState(false);
  const [learnExportOpen, setLearnExportOpen] = useState(false);

  // Validate an arbitrary parsed JSON value as a CustomTheme. All HSL color
  // fields must be present as strings; missing fields fall back to defaults
  // (so we accept partial themes from older exports).
  const validateMainTheme = (parsed: unknown): CustomTheme | null => {
    if (!parsed || typeof parsed !== 'object') return null;
    const v = parsed as Record<string, unknown>;
    const hasAnyKey = ['primary', 'background', 'card', 'foreground', 'arabicText'].some(
      (k) => typeof v[k] === 'string'
    );
    if (!hasAnyKey) return null;
    const merged: CustomTheme = { ...defaultTheme };
    (Object.keys(defaultTheme) as (keyof CustomTheme)[]).forEach((k) => {
      if (typeof v[k as string] === 'string') {
        (merged as unknown as Record<string, string>)[k as string] = v[k as string] as string;
      }
    });
    return merged;
  };

  useEffect(() => {
    saveLearnTheme(learnTheme);

    // Skip cloud write on first mount (initial hydrate from localStorage)
    if (!learnThemeHydratedRef.current) {
      learnThemeHydratedRef.current = true;
      return;
    }

    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      // updateSettings accepts arbitrary profile fields; cast for new column
      updateSettings({ learn_card_theme: learnTheme as any } as any);
    }, 600);
    return () => clearTimeout(t);
  }, [learnTheme, isAuthenticated, updateSettings]);

  const updateLearnColor = (
    surface: LearnSurfaceKey,
    field: 'card' | 'arabic' | 'translation',
    value: string,
  ) => {
    setLearnTheme((prev) => ({
      ...prev,
      [surface]: { ...prev[surface], [field]: value },
    }));
  };

  const resetLearnSurfaceColors = (surface: LearnSurfaceKey) => {
    setLearnTheme((prev) => resetLearnSurface(prev, surface));
    toast.success('Reset learn card colors');
  };

  // Apply all theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    
    root.style.setProperty('--primary', customTheme.primary);
    root.style.setProperty('--secondary', customTheme.secondary);
    root.style.setProperty('--accent', customTheme.accent);
    root.style.setProperty('--background', customTheme.background);
    root.style.setProperty('--card', customTheme.card);
    root.style.setProperty('--foreground', customTheme.foreground);
    root.style.setProperty('--muted', customTheme.muted);
    root.style.setProperty('--muted-foreground', customTheme.mutedForeground);
    root.style.setProperty('--border', customTheme.border);
    root.style.setProperty('--input', customTheme.border);
    
    root.style.setProperty('--custom-background', customTheme.background);
    root.style.setProperty('--custom-card', customTheme.card);
    root.style.setProperty('--custom-ayah-card', customTheme.ayahCard);
    root.style.setProperty('--custom-surah-card', customTheme.surahCard);
    root.style.setProperty('--custom-surah-header', customTheme.surahHeader);
    root.style.setProperty('--custom-surah-header-text', customTheme.surahHeaderText);
    root.style.setProperty('--custom-arabic-text', customTheme.arabicText);
    root.style.setProperty('--custom-translation-text', customTheme.translationText);
    root.style.setProperty('--custom-transliteration-text', customTheme.transliterationText);
    
    root.style.setProperty('--popover', customTheme.card);
    root.style.setProperty('--popover-foreground', customTheme.foreground);
    root.style.setProperty('--card-foreground', customTheme.foreground);
    root.style.setProperty('--ring', customTheme.primary);
    root.dataset.solidWhiteCard = localStorage.getItem('ayah-card-solid-white') === 'true' ? '1' : '0';
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customTheme));
    
    if (isAuthenticated) {
      updateSettings({ custom_theme_colors: JSON.parse(JSON.stringify(customTheme)) } as any);
    }
  }, [customTheme]);

  const handleBackgroundChange = async (bgId: string) => {
    setSelectedBackground(bgId);
    localStorage.setItem(BG_IMAGE_KEY, bgId);
    
    if (isAuthenticated) {
      updateSettings({ background_image: bgId } as any);
    }
    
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
    // Update data-scheme so CSS-defined variables (--gold, --destructive, --primary-foreground, gradients, etc.) switch correctly
    document.documentElement.setAttribute('data-scheme', preset.id);
    localStorage.setItem('color-scheme', preset.id);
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

  // Element-based color categories for custom editor
  const elementCategories = [
    {
      id: 'page',
      title: 'Page & General',
      icon: <LayoutGrid className="w-4 h-4" />,
      colors: [
        { key: 'background' as const, label: 'Page Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'primary' as const, label: 'Primary Color', icon: <Sparkles className="w-4 h-4 text-muted-foreground" /> },
        { key: 'secondary' as const, label: 'Secondary Color', icon: <Palette className="w-4 h-4 text-muted-foreground" /> },
        { key: 'accent' as const, label: 'Accent Color', icon: <Palette className="w-4 h-4 text-muted-foreground" /> },
        { key: 'foreground' as const, label: 'Main Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'muted' as const, label: 'Muted Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'mutedForeground' as const, label: 'Muted Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'border' as const, label: 'Borders', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
    {
      id: 'surah-list',
      title: 'Surah Cards',
      icon: <FileText className="w-4 h-4" />,
      colors: [
        { key: 'surahCard' as const, label: 'Card Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'card' as const, label: 'General Card', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
    {
      id: 'surah-header',
      title: 'Surah Header',
      icon: <Heading className="w-4 h-4" />,
      colors: [
        { key: 'surahHeader' as const, label: 'Header Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'surahHeaderText' as const, label: 'Header Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
    {
      id: 'ayah',
      title: 'Ayah Cards',
      icon: <BookOpen className="w-4 h-4" />,
      colors: [
        { key: 'ayahCard' as const, label: 'Card Background', icon: <Square className="w-4 h-4 text-muted-foreground" /> },
        { key: 'arabicText' as const, label: 'Arabic Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'translationText' as const, label: 'Translation Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
        { key: 'transliterationText' as const, label: 'Transliteration Text', icon: <Type className="w-4 h-4 text-muted-foreground" /> },
      ]
    },
  ];

  return (
    <div className="space-y-6">

      {/* Background Selector */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            <ImageIcon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-medium">Background</p>
            <p className="text-sm text-muted-foreground">Patterns & photography</p>
          </div>
        </div>

        {/* None option */}
        <button
          onClick={() => handleBackgroundChange('none')}
          className={cn(
            "w-full relative rounded-xl border-2 transition-all overflow-hidden h-14 mb-3 flex items-center justify-center gap-2",
            selectedBackground === 'none'
              ? "border-primary ring-2 ring-primary/20 bg-primary/5"
              : "border-border hover:border-primary/50 bg-muted/30"
          )}
        >
          <X className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">No Background</span>
          {selectedBackground === 'none' && (
            <div className="absolute top-2 right-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
              <Check className="w-3 h-3 text-primary-foreground" />
            </div>
          )}
        </button>

        {/* Patterns folder */}
        <BackgroundFolder
          title="Patterns"
          icon={<Grid3X3 className="w-4 h-4" />}
          count={patternOptions.length}
          hasActiveSelection={patternOptions.some(bg => bg.id === selectedBackground)}
        >
          <div className="grid grid-cols-2 gap-2">
            {patternOptions.map((bg) => (
              <BackgroundOption
                key={bg.id}
                bg={bg}
                isSelected={selectedBackground === bg.id}
                onSelect={handleBackgroundChange}
              />
            ))}
          </div>
        </BackgroundFolder>

        {/* Pictures folder */}
        <BackgroundFolder
          title="Pictures"
          icon={<Image className="w-4 h-4" />}
          count={pictureOptions.length}
          hasActiveSelection={pictureOptions.some(bg => bg.id === selectedBackground)}
        >
          <div className="grid grid-cols-2 gap-3">
            {pictureOptions.map((bg) => (
              <BackgroundOption
                key={bg.id}
                bg={bg}
                isSelected={selectedBackground === bg.id}
                onSelect={handleBackgroundChange}
              />
            ))}
          </div>
        </BackgroundFolder>
        
        {/* Opacity Slider */}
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
              Lower = more visible background, Higher = better readability
            </p>
           </div>
        )}

        {/* Ayah Card Opacity Slider */}
        {selectedBackground !== 'none' && !solidWhiteCard && !solidBeigeCard && (
          <div className="mt-4 p-4 rounded-xl border border-border bg-muted/30">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-sm font-medium">Ayah Card Opacity</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                {Math.round(ayahCardOpacity * 100)}%
              </span>
            </div>
            <Slider
              value={[ayahCardOpacity]}
              onValueChange={([v]) => {
                setAyahCardOpacity(v);
                localStorage.setItem('ayah-card-opacity', String(v));
              }}
              min={0.3}
              max={1}
              step={0.05}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Lower = more transparent with blur, Higher = more solid
            </p>
          </div>
        )}

        {/* Solid card options */}
        <div className="mt-4 p-4 rounded-xl border border-border bg-muted/30">

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50">
            <div>
              <Label className="text-sm font-medium">Solid White Background</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Use a fully white card background</p>
            </div>
            <Switch
              checked={solidWhiteCard}
              onCheckedChange={(checked) => {
                setSolidWhiteCard(checked);
                if (checked) { setSolidBeigeCard(false); localStorage.setItem('ayah-card-solid-beige', 'false'); document.documentElement.dataset.solidBeigeCard = '0'; }
                localStorage.setItem('ayah-card-solid-white', String(checked));
                document.documentElement.dataset.solidWhiteCard = checked ? '1' : '0';
              }}
            />
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
            <div>
              <Label className="text-sm font-medium">Solid Beige Background</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Use a light beige card background</p>
            </div>
            <Switch
              checked={solidBeigeCard}
              onCheckedChange={(checked) => {
                setSolidBeigeCard(checked);
                if (checked) { setSolidWhiteCard(false); localStorage.setItem('ayah-card-solid-white', 'false'); document.documentElement.dataset.solidWhiteCard = '0'; }
                localStorage.setItem('ayah-card-solid-beige', String(checked));
                document.documentElement.dataset.solidBeigeCard = checked ? '1' : '0';
              }}
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Theme Colors */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center">
              <Layers className="w-5 h-5 text-secondary-foreground" />
            </div>
            <div>
              <p className="font-medium">Theme Colors</p>
              <p className="text-sm text-muted-foreground">Full control over every element</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setMainExportOpen(true)}>
              <Upload className="w-4 h-4 mr-1" />
              Share
            </Button>
            <Button variant="ghost" size="sm" onClick={resetToDefault}>
              <RotateCcw className="w-4 h-4 mr-1" />
              Reset
            </Button>
          </div>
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
          <div className="space-y-4">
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
                    <p className="text-xs font-medium">{preset.name}</p>
                    {JSON.stringify(customTheme) === JSON.stringify(preset.colors) && (
                      <Check className="w-3.5 h-3.5 text-primary" />
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-2">{preset.description}</p>
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${preset.colors.primary})` }} />
                    <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${preset.colors.background})` }} />
                    <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${preset.colors.surahHeader})` }} />
                    <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${preset.colors.ayahCard})` }} />
                    <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${preset.colors.arabicText})` }} />
                  </div>
                </button>
              ))}
            </div>

            <Separator />

            {/* My saved presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">My Presets</h4>
                <span className="text-[10px] text-muted-foreground">{mainPresets.length} saved</span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Save the current colors as a named preset you can apply later.
              </p>
              <div className="flex gap-2">
                <Input
                  value={mainPresetName}
                  onChange={(e) => setMainPresetName(e.target.value)}
                  placeholder="e.g. My Sunset"
                  maxLength={32}
                  className="h-9 text-xs"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSaveMainPreset(); } }}
                />
                <Button size="sm" onClick={handleSaveMainPreset} className="h-9 shrink-0">
                  <Save className="w-3.5 h-3.5 mr-1" />
                  Save
                </Button>
              </div>

              {mainPresets.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic py-2">
                  No saved presets yet. Tweak colors in the Custom tab, then save here.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {mainPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className={cn(
                        "p-3 rounded-xl border text-left transition-all",
                        JSON.stringify(customTheme) === JSON.stringify(preset.theme)
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      )}
                    >
                      {(() => {
                        // Backward-compat: older entries are bare CustomTheme objects.
                        const raw = preset.theme as unknown as { theme?: CustomTheme } & CustomTheme;
                        const main: CustomTheme = (raw && typeof raw === 'object' && 'theme' in raw && raw.theme)
                          ? raw.theme
                          : (raw as CustomTheme);
                        const isActive = JSON.stringify(customTheme) === JSON.stringify(main);
                        return (
                          <button
                            type="button"
                            onClick={() => handleApplyMainPreset(preset)}
                            className="block w-full text-left"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-xs font-medium truncate pr-1">{preset.name}</p>
                              {isActive && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                            </div>
                            <div className="flex gap-1 mb-2">
                              <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${main.primary})` }} />
                              <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${main.background})` }} />
                              <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${main.surahHeader})` }} />
                              <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${main.ayahCard})` }} />
                              <div className="w-4 h-4 rounded-full border border-border/50" style={{ backgroundColor: `hsl(${main.arabicText})` }} />
                            </div>
                          </button>
                        );
                      })()}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteMainPreset(preset.id, preset.name)}
                        className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <Tabs defaultValue="page" className="w-full">
            <TabsList className="w-full grid grid-cols-5 h-auto bg-muted/50 border border-border rounded-xl p-0.5 mb-3">
              {elementCategories.map((cat) => (
                <TabsTrigger
                  key={cat.id}
                  value={cat.id}
                  className="flex flex-col items-center gap-0.5 py-2 px-1 text-[10px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  {cat.icon}
                  <span className="leading-tight">{cat.title.split(' ')[0]}</span>
                </TabsTrigger>
              ))}
              <TabsTrigger
                value="learn"
                className="flex flex-col items-center gap-0.5 py-2 px-1 text-[10px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <GraduationCap className="w-4 h-4" />
                <span className="leading-tight">Learn</span>
              </TabsTrigger>
            </TabsList>

            {elementCategories.map((category) => (
              <TabsContent key={category.id} value={category.id} className="mt-0">
                <ScrollArea className="h-[400px] pr-2">
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      {category.title}
                    </h4>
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
                </ScrollArea>
              </TabsContent>
            ))}

            <TabsContent value="learn" className="mt-0">
              <ScrollArea className="h-[400px] pr-2">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground leading-relaxed flex-1">
                      Customize colors for the Learn-page cards independently from the main theme. Changes apply to Quiz, Practice, and Review surfaces.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLearnExportOpen(true)}
                      className="h-8 shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5 mr-1" />
                      Share
                    </Button>
                  </div>

                  {/* Curated presets */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">Presets</h4>
                    <p className="text-[10px] text-muted-foreground">Apply a curated combo to all three surfaces in one tap.</p>
                    <div className="grid grid-cols-2 gap-2">
                      {LEARN_THEME_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            const next = applyLearnPreset(preset.id);
                            setLearnTheme(next);
                            toast.success(`Applied ${preset.name}`);
                          }}
                          className="flex items-center gap-2 rounded-lg border border-border bg-card/50 hover:bg-card transition-colors px-2.5 py-2 text-left"
                        >
                          <span
                            className="w-6 h-6 rounded-md border border-border shrink-0"
                            style={{ backgroundColor: `hsl(${preset.swatch})` }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-medium text-foreground truncate">{preset.name}</span>
                            <span className="block text-[9px] text-muted-foreground truncate">{preset.description}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  {/* User-saved Learn presets */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">My Learn Presets</h4>
                      <span className="text-[10px] text-muted-foreground">{learnPresets.length} saved</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Save the current Learn-card colors (all 3 surfaces) as a named preset.
                    </p>
                    <div className="flex gap-2">
                      <Input
                        value={learnPresetName}
                        onChange={(e) => setLearnPresetName(e.target.value)}
                        placeholder="e.g. My Cream Cards"
                        maxLength={32}
                        className="h-9 text-xs"
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSaveLearnPreset(); } }}
                      />
                      <Button size="sm" onClick={handleSaveLearnPreset} className="h-9 shrink-0">
                        <Save className="w-3.5 h-3.5 mr-1" />
                        Save
                      </Button>
                    </div>

                    {learnPresets.length === 0 ? (
                      <p className="text-[10px] text-muted-foreground italic py-2">
                        No saved Learn presets yet. Adjust the colors below, then save here.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {learnPresets.map((preset) => {
                          const isActive = JSON.stringify(learnTheme) === JSON.stringify(preset.theme);
                          return (
                            <div
                              key={preset.id}
                              className={cn(
                                "flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                                isActive ? "border-primary bg-primary/5" : "border-border bg-card/50",
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => handleApplyLearnPreset(preset)}
                                className="flex items-center gap-2 flex-1 min-w-0 text-left"
                              >
                                <div className="flex gap-0.5 shrink-0">
                                  <span className="w-4 h-6 rounded-l border border-border" style={{ backgroundColor: `hsl(${preset.theme.quiz.card})` }} />
                                  <span className="w-4 h-6 border-y border-border" style={{ backgroundColor: `hsl(${preset.theme.practice.card})` }} />
                                  <span className="w-4 h-6 rounded-r border border-border" style={{ backgroundColor: `hsl(${preset.theme.review.card})` }} />
                                </div>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[11px] font-medium text-foreground truncate">{preset.name}</span>
                                  <span className="block text-[9px] text-muted-foreground">Quiz · Practice · Review</span>
                                </span>
                                {isActive && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                              </button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteLearnPreset(preset.id, preset.name)}
                                className="h-7 w-7 p-0 shrink-0 text-muted-foreground hover:text-destructive"
                                aria-label={`Delete ${preset.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <Separator />

                  {([
                    { key: 'quiz' as const, title: 'Quiz Cards', subtitle: 'Multiple choice, audio, fill-in-blank' },
                    { key: 'practice' as const, title: 'Practice Card', subtitle: 'Recitation read-and-listen' },
                    { key: 'review' as const, title: 'Review Card', subtitle: 'Flashcard front (Ayah Review)' },
                  ]).map((surface) => (
                    <div key={surface.key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                            {surface.title}
                          </h4>
                          <p className="text-[10px] text-muted-foreground">{surface.subtitle}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => resetLearnSurfaceColors(surface.key)}
                          className="h-7 px-2 text-[10px]"
                        >
                          <RotateCcw className="w-3 h-3 mr-1" />
                          Reset
                        </Button>
                      </div>
                      <HSLColorPicker
                        label="Card Background"
                        icon={<Square className="w-4 h-4 text-muted-foreground" />}
                        value={learnTheme[surface.key].card}
                        onChange={(value) => updateLearnColor(surface.key, 'card', value)}
                      />
                      <HSLColorPicker
                        label="Arabic Text"
                        icon={<Type className="w-4 h-4 text-muted-foreground" />}
                        value={learnTheme[surface.key].arabic}
                        onChange={(value) => updateLearnColor(surface.key, 'arabic', value)}
                      />
                      <HSLColorPicker
                        label="Translation Text"
                        icon={<Type className="w-4 h-4 text-muted-foreground" />}
                        value={learnTheme[surface.key].translation}
                        onChange={(value) => updateLearnColor(surface.key, 'translation', value)}
                      />
                      <Separator className="my-2" />
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        )}
      </div>

      <Separator />

      {/* Live Preview */}
      <ThemePreview theme={customTheme} />

      {/* Export / Import dialogs */}
      <ExportImportDialog
        open={mainExportOpen}
        onOpenChange={setMainExportOpen}
        data={customTheme}
        validate={(parsed) => validateMainTheme(parsed)}
        onImport={(snapshot) => setCustomTheme(snapshot as CustomTheme)}
        filename="nomad-theme"
        title="Export / Import theme"
        description="Copy or download your full color setup, or paste a snippet to apply someone else's."
      />
      <ExportImportDialog
        open={learnExportOpen}
        onOpenChange={setLearnExportOpen}
        data={learnTheme}
        validate={(parsed) => parseLearnThemeFromJson(parsed)}
        onImport={(snapshot) => {
          const next = snapshot as LearnTheme;
          setLearnTheme(next);
          saveLearnTheme(next);
        }}
        filename="nomad-learn-theme"
        title="Export / Import Learn theme"
        description="Share your Learn-card colors (Quiz, Practice, Review) as a snippet."
      />
    </div>
  );
};

export default ExtendedThemeSelector;
