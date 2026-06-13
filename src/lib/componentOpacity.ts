/**
 * Per-component opacity controls for the Theme Studio.
 *
 * Each component "section" (Surah card, Ayah card, Friend card, Quiz card, …)
 * exposes a CSS variable `--opacity-{key}`. Consumers either pick up the
 * opacity by carrying a `data-opc="{key}"` attribute (a global rule in
 * index.css applies the variable) or read the variable inline.
 *
 * State is persisted to localStorage and applied to :root on module load.
 */

export type OpacityKey =
  | 'surah-card'
  | 'surah-ayah'
  | 'surah-header'
  | 'learn-practice'
  | 'learn-review'
  | 'learn-surah'
  | 'learn-course'
  | 'learn-quiz'
  | 'learn-flash-front'
  | 'learn-flash-back'
  | 'learn-fill'
  | 'learn-recitation'
  | 'friends-friend'
  | 'friends-request'
  | 'friends-activity'
  | 'friends-challenge'
  | 'friends-league'
  | 'friends-chat';

export const OPACITY_KEYS: OpacityKey[] = [
  'surah-card', 'surah-ayah', 'surah-header',
  'learn-practice', 'learn-review', 'learn-surah', 'learn-course',
  'learn-quiz', 'learn-flash-front', 'learn-flash-back', 'learn-fill', 'learn-recitation',
  'friends-friend', 'friends-request', 'friends-activity',
  'friends-challenge', 'friends-league', 'friends-chat',
];

export type ComponentOpacityMap = Record<OpacityKey, number>;

export const DEFAULT_OPACITY_MAP: ComponentOpacityMap = OPACITY_KEYS.reduce(
  (acc, k) => { acc[k] = 1; return acc; },
  {} as ComponentOpacityMap
);

const STORAGE_KEY = 'component-opacity-v1';

export function loadOpacityMap(): ComponentOpacityMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OPACITY_MAP };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_OPACITY_MAP, ...parsed };
  } catch {
    return { ...DEFAULT_OPACITY_MAP };
  }
}

export function saveOpacityMap(m: ComponentOpacityMap) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(m)); } catch {}
}

export function applyOpacityMapToDom(m: ComponentOpacityMap) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const k of OPACITY_KEYS) {
    const v = m[k];
    root.style.setProperty(`--opacity-${k}`, String(typeof v === 'number' ? v : 1));
  }
}

export function resetOpacityMap(): ComponentOpacityMap {
  const next = { ...DEFAULT_OPACITY_MAP };
  saveOpacityMap(next);
  applyOpacityMapToDom(next);
  return next;
}

// Apply on import so pages render with the persisted opacities pre-paint.
if (typeof window !== 'undefined') {
  applyOpacityMapToDom(loadOpacityMap());
}
