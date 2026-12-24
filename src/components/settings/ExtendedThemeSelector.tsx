/**
 * Settings → Appearance entry point.
 *
 * Custom HSL color editing has been removed — color theming now lives entirely
 * in the global preset picker (ThemeSelector via `data-scheme`) and the Theme
 * Studio (granular per-element editor). This component only exposes:
 *   - Theme Studio launcher
 *   - Background image / pattern selector
 *   - Background overlay + ayah card opacity sliders
 *   - Solid white / beige card toggles
 */
import React, { useEffect, useState } from 'react';
import { Sparkles, ImageIcon, X, ChevronDown, Grid3X3, Image as ImageLucide, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';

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
import moroccanGreenDoor from '@/assets/backgrounds/moroccan-green-door.jpg';
import marrakechArches from '@/assets/backgrounds/marrakech-arches.jpg';
import pinkKasbahPalm from '@/assets/backgrounds/pink-kasbah-palm.jpg';
import SurahThemeEditor from '@/components/settings/SurahThemeEditor';

const ThemeStudioLauncher: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 p-4 rounded-2xl border border-primary/40 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent hover:from-primary/15 hover:via-primary/8 transition-all text-left"
      >
        <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">Open Theme Studio</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Color every element on the Surah page individually with a live preview
          </p>
        </div>
        <ChevronDown className="w-4 h-4 text-muted-foreground -rotate-90" />
      </button>
      <SurahThemeEditor open={open} onClose={() => setOpen(false)} />
    </>
  );
};

const backgroundImageOptions = [
  { id: 'none', name: 'None', src: null as string | null, isPattern: false },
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
  { id: 'moroccan-green-door', name: 'Moroccan Green Door', src: moroccanGreenDoor, isPattern: false },
  { id: 'marrakech-arches', name: 'Marrakech Arches', src: marrakechArches, isPattern: false },
  { id: 'pink-kasbah-palm', name: 'Pink Kasbah Palm', src: pinkKasbahPalm, isPattern: false },
];

const patternOptions = backgroundImageOptions.filter((bg) => bg.isPattern);
const pictureOptions = backgroundImageOptions.filter((bg) => bg.src !== null && !bg.isPattern);

const BG_IMAGE_KEY = 'app-background-image';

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
          'w-full flex items-center justify-between p-3 rounded-xl border transition-all',
          hasActiveSelection
            ? 'border-primary/50 bg-primary/5'
            : 'border-border hover:border-primary/30 bg-card',
        )}
      >
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            hasActiveSelection ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
          )}>{icon}</div>
          <div className="text-left">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <p className="text-xs text-muted-foreground">{count} options</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasActiveSelection && <div className="w-2 h-2 rounded-full bg-primary" />}
          <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
        </div>
      </button>
      {isOpen && <div className="mt-2 p-3 rounded-xl border border-border bg-muted/20">{children}</div>}
    </div>
  );
};

const BackgroundOption: React.FC<{
  bg: typeof backgroundImageOptions[0];
  isSelected: boolean;
  onSelect: (id: string) => void;
}> = ({ bg, isSelected, onSelect }) => (
  <button
    onClick={() => onSelect(bg.id)}
    className={cn(
      'relative rounded-xl border-2 transition-all overflow-hidden',
      bg.isPattern ? 'aspect-square' : 'aspect-[3/4]',
      isSelected ? 'border-primary ring-2 ring-primary/20' : 'border-border hover:border-primary/50',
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

const ExtendedThemeSelector: React.FC = () => {
  const { isAuthenticated, updateSettings } = useProfile();

  const [selectedBackground, setSelectedBackground] = useState<string>(
    () => (typeof window !== 'undefined' ? localStorage.getItem(BG_IMAGE_KEY) || 'mosque' : 'mosque'),
  );
  const [overlayOpacity, setOverlayOpacity] = useState<number>(
    () => (typeof window !== 'undefined' ? parseFloat(localStorage.getItem('app-background-opacity') || '0.6') : 0.6),
  );
  const [ayahCardOpacity, setAyahCardOpacity] = useState<number>(
    () => (typeof window !== 'undefined' ? parseFloat(localStorage.getItem('ayah-card-opacity') || '0.85') : 0.85),
  );
  const [solidWhiteCard, setSolidWhiteCard] = useState<boolean>(
    () => (typeof window !== 'undefined' ? localStorage.getItem('ayah-card-solid-white') === 'true' : false),
  );
  const [solidBeigeCard, setSolidBeigeCard] = useState<boolean>(
    () => (typeof window !== 'undefined' ? localStorage.getItem('ayah-card-solid-beige') === 'true' : false),
  );

  const handleBackgroundChange = async (bgId: string) => {
    setSelectedBackground(bgId);
    localStorage.setItem(BG_IMAGE_KEY, bgId);
    if (isAuthenticated) updateSettings({ background_image: bgId } as any);

    const selectedBg = backgroundImageOptions.find((bg) => bg.id === bgId);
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
      root.style.setProperty('--app-background-overlay', '0');
    }
    toast.success(`Background ${bgId === 'none' ? 'removed' : 'applied'}`);
  };

  const handleOpacityChange = (value: number[]) => {
    const opacity = value[0];
    setOverlayOpacity(opacity!);
    localStorage.setItem('app-background-opacity', String(opacity));
    if (isAuthenticated) updateSettings({ background_opacity: opacity } as any);
    if (selectedBackground !== 'none') {
      document.documentElement.style.setProperty('--app-background-overlay', String(opacity));
    }
  };

  useEffect(() => {
    const selectedBg = backgroundImageOptions.find((bg) => bg.id === selectedBackground);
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
      root.style.setProperty('--app-background-overlay', '0');
    }
  }, [selectedBackground, overlayOpacity]);

  return (
    <div className="space-y-6">
      <ThemeStudioLauncher />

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

        <button
          onClick={() => handleBackgroundChange('none')}
          className={cn(
            'w-full relative rounded-xl border-2 transition-all overflow-hidden h-14 mb-3 flex items-center justify-center gap-2',
            selectedBackground === 'none'
              ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
              : 'border-border hover:border-primary/50 bg-muted/30',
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

        <BackgroundFolder
          title="Patterns"
          icon={<Grid3X3 className="w-4 h-4" />}
          count={patternOptions.length}
          hasActiveSelection={patternOptions.some((bg) => bg.id === selectedBackground)}
        >
          <div className="grid grid-cols-2 gap-2">
            {patternOptions.map((bg) => (
              <BackgroundOption key={bg.id} bg={bg} isSelected={selectedBackground === bg.id} onSelect={handleBackgroundChange} />
            ))}
          </div>
        </BackgroundFolder>

        <BackgroundFolder
          title="Pictures"
          icon={<ImageLucide className="w-4 h-4" />}
          count={pictureOptions.length}
          hasActiveSelection={pictureOptions.some((bg) => bg.id === selectedBackground)}
        >
          <div className="grid grid-cols-2 gap-3">
            {pictureOptions.map((bg) => (
              <BackgroundOption key={bg.id} bg={bg} isSelected={selectedBackground === bg.id} onSelect={handleBackgroundChange} />
            ))}
          </div>
        </BackgroundFolder>

        {selectedBackground !== 'none' && (
          <div className="mt-4 p-4 rounded-xl border border-border bg-muted/30">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-sm font-medium">Overlay Opacity</Label>
              <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                {Math.round(overlayOpacity * 100)}%
              </span>
            </div>
            <Slider value={[overlayOpacity]} onValueChange={handleOpacityChange} min={0} max={0.95} step={0.05} className="w-full" />
            <p className="text-xs text-muted-foreground mt-2">Lower = more visible background, Higher = better readability</p>
          </div>
        )}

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
                setAyahCardOpacity(v!);
                localStorage.setItem('ayah-card-opacity', String(v));
              }}
              min={0.3}
              max={1}
              step={0.05}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground mt-2">Lower = more transparent with blur, Higher = more solid</p>
          </div>
        )}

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
                if (checked) {
                  setSolidBeigeCard(false);
                  localStorage.setItem('ayah-card-solid-beige', 'false');
                  document.documentElement.dataset["solidBeigeCard"] = '0';
                }
                localStorage.setItem('ayah-card-solid-white', String(checked));
                document.documentElement.dataset["solidWhiteCard"] = checked ? '1' : '0';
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
                if (checked) {
                  setSolidWhiteCard(false);
                  localStorage.setItem('ayah-card-solid-white', 'false');
                  document.documentElement.dataset["solidWhiteCard"] = '0';
                }
                localStorage.setItem('ayah-card-solid-beige', String(checked));
                document.documentElement.dataset["solidBeigeCard"] = checked ? '1' : '0';
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExtendedThemeSelector;
