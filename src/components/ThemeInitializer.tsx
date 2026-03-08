import { useLayoutEffect, useEffect, useState } from 'react';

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
import domeInterior from '@/assets/backgrounds/dome-interior.jpg';
import courtyardFountain from '@/assets/backgrounds/courtyard-fountain.jpg';
import mihrabGolden from '@/assets/backgrounds/mihrab-golden.jpg';
import archesCorridor from '@/assets/backgrounds/arches-corridor.jpg';
import geometricCeiling from '@/assets/backgrounds/geometric-ceiling.jpg';

// CSS pattern definitions
export const cssPatterns: Record<string, { image: string; size: string }> = {
  'pattern-diamonds': {
    image: `repeating-linear-gradient(45deg, transparent, transparent 18px, hsl(var(--muted) / 0.25) 18px, hsl(var(--muted) / 0.25) 19px), repeating-linear-gradient(-45deg, transparent, transparent 18px, hsl(var(--muted) / 0.25) 18px, hsl(var(--muted) / 0.25) 19px)`,
    size: 'auto',
  },
  'pattern-chevrons': {
    image: `linear-gradient(135deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(225deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(315deg, hsl(var(--muted) / 0.18) 25%, transparent 25%), linear-gradient(45deg, hsl(var(--muted) / 0.18) 25%, transparent 25%)`,
    size: '40px 40px',
  },
  'pattern-dots': {
    image: `radial-gradient(circle, hsl(var(--muted) / 0.3) 2px, transparent 2px)`,
    size: '24px 24px',
  },
  'pattern-crosses': {
    image: `linear-gradient(hsl(var(--muted) / 0.2) 1.5px, transparent 1.5px), linear-gradient(90deg, hsl(var(--muted) / 0.2) 1.5px, transparent 1.5px)`,
    size: '32px 32px',
  },
};

export const backgroundImages: Record<string, string | null> = {
  none: null,
  alhambra: alhambraInterior,
  riad: moroccanRiad,
  mosque: mosqueInterior,
  ocean: oceanTide,
  mountains: mountains,
  desert: desertDunes,
  jungle: jungle,
  cosmos: cosmos,
  monstera: monsteraLeaf,
  'tropical-plant': tropicalPlant,
  waterfall: jungleWaterfall,
  'aerial-shore': aerialShore,
  sahara: saharaDunes,
  'sunset-clouds': sunsetClouds,
  'palm-moon': palmMoon,
  'arch-palms': archPalms,
  coconuts: coconuts,
  'desert-moon': desertMoon,
  'nabawi-arches': nabawiArches,
  'alhambra-archway': alhambraArchway,
  'alhambra-columns': alhambraColumns,
  'zellige-riad': zelligeRiad,
  'dome-interior': domeInterior,
  'courtyard-fountain': courtyardFountain,
  'mihrab-golden': mihrabGolden,
  'arches-corridor': archesCorridor,
  'geometric-ceiling': geometricCeiling,
};

const applyBackground = () => {
  const root = document.documentElement;
  const pendingBgId = root.dataset.pendingBg;
  const selectedBgId = pendingBgId || localStorage.getItem('app-background-image') || 'mosque';
  const overlayOpacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');

  // Check if it's a CSS pattern
  const pattern = cssPatterns[selectedBgId];
  if (pattern) {
    root.style.setProperty('--app-background-image', pattern.image);
    root.style.setProperty('--app-background-size', pattern.size);
    root.style.setProperty('--app-background-repeat', 'repeat');
    root.style.setProperty('--app-background-overlay', '0');
  } else {
    const bgSrc = backgroundImages[selectedBgId];
    if (bgSrc) {
      root.style.setProperty('--app-background-image', `url(${bgSrc})`);
      root.style.setProperty('--app-background-overlay', String(overlayOpacity));
    } else {
      root.style.setProperty('--app-background-image', 'none');
      root.style.setProperty('--app-background-overlay', '0');
    }
    root.style.setProperty('--app-background-size', 'cover');
    root.style.setProperty('--app-background-repeat', 'no-repeat');
  }

  // Clean up the pending marker
  delete root.dataset.pendingBg;
};

// Apply immediately on module load (before React mounts)
applyBackground();

const ThemeInitializer: React.FC = () => {
  const [, setMounted] = useState(false);

  // Also apply in useLayoutEffect to catch any changes
  useLayoutEffect(() => {
    applyBackground();
    document.documentElement.dataset.solidWhiteCard = localStorage.getItem('ayah-card-solid-white') === 'true' ? '1' : '0';
    document.documentElement.dataset.solidBeigeCard = localStorage.getItem('ayah-card-solid-beige') === 'true' ? '1' : '0';
    setMounted(true);
  }, []);

  // Listen for storage changes (in case settings change in another tab)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'app-background-image' || e.key === 'app-background-opacity') {
        applyBackground();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return null;
};

export default ThemeInitializer;
