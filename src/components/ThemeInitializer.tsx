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
import nabawiCorridor from '@/assets/backgrounds/nabawi-corridor.jpg';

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
  'nabawi-corridor': nabawiCorridor,
};

const applyBackground = () => {
  const root = document.documentElement;
  const pendingBgId = root.dataset.pendingBg;
  const selectedBgId = pendingBgId || localStorage.getItem('app-background-image') || 'mosque';
  const overlayOpacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
  const bgSrc = backgroundImages[selectedBgId];

  if (bgSrc) {
    root.style.setProperty('--app-background-image', `url(${bgSrc})`);
    root.style.setProperty('--app-background-overlay', String(overlayOpacity));
  } else {
    root.style.setProperty('--app-background-image', 'none');
    root.style.setProperty('--app-background-overlay', '0');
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
