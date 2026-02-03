import { useLayoutEffect } from 'react';

// Import background images
import alhambraInterior from '@/assets/backgrounds/alhambra-interior.jpg';
import moroccanRiad from '@/assets/backgrounds/moroccan-riad.jpg';
import mosqueInterior from '@/assets/backgrounds/mosque-interior.jpg';
import oceanTide from '@/assets/backgrounds/ocean-tide.jpg';
import mountains from '@/assets/backgrounds/mountains.jpg';
import desertDunes from '@/assets/backgrounds/desert-dunes.jpg';
import jungle from '@/assets/backgrounds/jungle.jpg';
import cosmos from '@/assets/backgrounds/cosmos.jpg';

const backgroundImages: Record<string, string | null> = {
  none: null,
  alhambra: alhambraInterior,
  riad: moroccanRiad,
  mosque: mosqueInterior,
  ocean: oceanTide,
  mountains: mountains,
  desert: desertDunes,
  jungle: jungle,
  cosmos: cosmos,
};

const ThemeInitializer: React.FC = () => {
  // Use useLayoutEffect to apply before paint
  useLayoutEffect(() => {
    const root = document.documentElement;

    // Check if there's a pending background from the inline script
    const pendingBgId = root.dataset.pendingBg;
    const selectedBgId = pendingBgId || localStorage.getItem('app-background-image') || 'none';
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
  }, []);

  return null;
};

export default ThemeInitializer;
