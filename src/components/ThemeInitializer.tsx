import { useLayoutEffect, useEffect, useState } from 'react';

// CSS pattern definitions
export const cssPatterns: Record<string, { image: string; size: string }> = {
  'pattern-star-lattice': {
    image: `repeating-linear-gradient(0deg, transparent, transparent 28px, hsl(var(--muted) / 0.15) 28px, hsl(var(--muted) / 0.15) 29px), repeating-linear-gradient(60deg, transparent, transparent 28px, hsl(var(--muted) / 0.15) 28px, hsl(var(--muted) / 0.15) 29px), repeating-linear-gradient(120deg, transparent, transparent 28px, hsl(var(--muted) / 0.15) 28px, hsl(var(--muted) / 0.15) 29px)`,
    size: 'auto',
  },
  'pattern-diamond-trellis': {
    image: `repeating-linear-gradient(45deg, transparent, transparent 22px, hsl(var(--muted) / 0.18) 22px, hsl(var(--muted) / 0.18) 23px), repeating-linear-gradient(-45deg, transparent, transparent 22px, hsl(var(--muted) / 0.18) 22px, hsl(var(--muted) / 0.18) 23px)`,
    size: 'auto',
  },
  'pattern-mosaic': {
    image: `linear-gradient(135deg, hsl(var(--muted) / 0.12) 25%, transparent 25%), linear-gradient(225deg, hsl(var(--muted) / 0.12) 25%, transparent 25%), linear-gradient(315deg, hsl(var(--muted) / 0.12) 25%, transparent 25%), linear-gradient(45deg, hsl(var(--muted) / 0.12) 25%, transparent 25%)`,
    size: '32px 32px',
  },
};

// Map of background IDs to their dynamic import functions
const backgroundImportMap: Record<string, () => Promise<{ default: string }>> = {
  alhambra: () => import('@/assets/backgrounds/alhambra-interior.jpg'),
  riad: () => import('@/assets/backgrounds/moroccan-riad.jpg'),
  mosque: () => import('@/assets/backgrounds/mosque-interior.jpg'),
  ocean: () => import('@/assets/backgrounds/ocean-tide.jpg'),
  mountains: () => import('@/assets/backgrounds/mountains.jpg'),
  desert: () => import('@/assets/backgrounds/desert-dunes.jpg'),
  jungle: () => import('@/assets/backgrounds/jungle.jpg'),
  cosmos: () => import('@/assets/backgrounds/cosmos.jpg'),
  monstera: () => import('@/assets/backgrounds/monstera-leaf.jpg'),
  'tropical-plant': () => import('@/assets/backgrounds/tropical-plant.jpg'),
  waterfall: () => import('@/assets/backgrounds/jungle-waterfall.jpg'),
  'aerial-shore': () => import('@/assets/backgrounds/aerial-shore.jpg'),
  sahara: () => import('@/assets/backgrounds/sahara-dunes.jpg'),
  'sunset-clouds': () => import('@/assets/backgrounds/sunset-clouds.jpg'),
  'palm-moon': () => import('@/assets/backgrounds/palm-moon.jpg'),
  'arch-palms': () => import('@/assets/backgrounds/arch-palms.jpg'),
  coconuts: () => import('@/assets/backgrounds/coconuts.jpg'),
  'desert-moon': () => import('@/assets/backgrounds/desert-moon.jpg'),
  'nabawi-arches': () => import('@/assets/backgrounds/nabawi-arches.jpg'),
  'alhambra-archway': () => import('@/assets/backgrounds/alhambra-archway.jpg'),
  'alhambra-columns': () => import('@/assets/backgrounds/alhambra-columns.jpg'),
  'zellige-riad': () => import('@/assets/backgrounds/zellige-riad.jpg'),
  'dome-interior': () => import('@/assets/backgrounds/dome-interior.jpg'),
  'courtyard-fountain': () => import('@/assets/backgrounds/courtyard-fountain.jpg'),
  'mihrab-golden': () => import('@/assets/backgrounds/mihrab-golden.jpg'),
  'arches-corridor': () => import('@/assets/backgrounds/arches-corridor.jpg'),
  'geometric-ceiling': () => import('@/assets/backgrounds/geometric-ceiling.jpg'),
};

// Cache loaded images to avoid re-importing
const loadedImages: Record<string, string> = {};

// Exported for settings pages that need the full list of IDs
export const backgroundImages: Record<string, string | null> = {
  none: null,
  ...Object.fromEntries(Object.keys(backgroundImportMap).map(k => [k, k])), // placeholder keys
};

const applyPatternOrClear = (selectedBgId: string, overlayOpacity: number) => {
  const root = document.documentElement;
  const pattern = cssPatterns[selectedBgId];
  if (pattern) {
    root.style.setProperty('--app-background-image', pattern.image);
    root.style.setProperty('--app-background-size', pattern.size);
    root.style.setProperty('--app-background-repeat', 'repeat');
    root.style.setProperty('--app-background-overlay', '0');
    return true;
  }
  if (selectedBgId === 'none' || !backgroundImportMap[selectedBgId]) {
    root.style.setProperty('--app-background-image', 'none');
    root.style.setProperty('--app-background-overlay', '0');
    root.style.setProperty('--app-background-size', 'cover');
    root.style.setProperty('--app-background-repeat', 'no-repeat');
    return true;
  }
  return false;
};

const loadAndApplyBackground = async (selectedBgId: string, overlayOpacity: number) => {
  const root = document.documentElement;

  // Handle patterns and "none" synchronously
  if (applyPatternOrClear(selectedBgId, overlayOpacity)) {
    delete root.dataset.pendingBg;
    return;
  }

  // Check cache first
  if (loadedImages[selectedBgId]) {
    root.style.setProperty('--app-background-image', `url(${loadedImages[selectedBgId]})`);
    root.style.setProperty('--app-background-overlay', String(overlayOpacity));
    root.style.setProperty('--app-background-size', 'cover');
    root.style.setProperty('--app-background-repeat', 'no-repeat');
    delete root.dataset.pendingBg;
    return;
  }

  // Dynamic import
  try {
    const mod = await backgroundImportMap[selectedBgId]();
    loadedImages[selectedBgId] = mod.default;
    root.style.setProperty('--app-background-image', `url(${mod.default})`);
    root.style.setProperty('--app-background-overlay', String(overlayOpacity));
    root.style.setProperty('--app-background-size', 'cover');
    root.style.setProperty('--app-background-repeat', 'no-repeat');
  } catch {
    root.style.setProperty('--app-background-image', 'none');
    root.style.setProperty('--app-background-overlay', '0');
  }
  delete root.dataset.pendingBg;
};

// Apply initial background on module load (non-blocking)
const initBgId = document.documentElement.dataset.pendingBg || localStorage.getItem('app-background-image') || 'mosque';
const initOpacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
loadAndApplyBackground(initBgId, initOpacity);

const ThemeInitializer: React.FC = () => {
  const [, setMounted] = useState(false);

  useLayoutEffect(() => {
    const bgId = localStorage.getItem('app-background-image') || 'mosque';
    const opacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
    loadAndApplyBackground(bgId, opacity);
    document.documentElement.dataset.solidWhiteCard = localStorage.getItem('ayah-card-solid-white') === 'true' ? '1' : '0';
    document.documentElement.dataset.solidBeigeCard = localStorage.getItem('ayah-card-solid-beige') === 'true' ? '1' : '0';
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'app-background-image' || e.key === 'app-background-opacity') {
        const bgId = localStorage.getItem('app-background-image') || 'mosque';
        const opacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
        loadAndApplyBackground(bgId, opacity);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return null;
};

// Export for settings page to trigger background change
export const applyBackground = (bgId?: string) => {
  const id = bgId || localStorage.getItem('app-background-image') || 'mosque';
  const opacity = parseFloat(localStorage.getItem('app-background-opacity') || '0.6');
  loadAndApplyBackground(id, opacity);
};

export default ThemeInitializer;
