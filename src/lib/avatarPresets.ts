// Centralized avatar preset registry.
// Avatars must be resolved at render time because Vite bundles assets with
// content-hashed filenames that change every deploy. Storing the hashed path
// in the database (e.g. `/assets/mosque-twilight-ChEqwK8o.jpg`) leads to 404s
// on the next build. Instead we store a stable id (`preset:mosque-twilight`)
// or detect the id inside any legacy URL, and look up the current bundled src.

import cherryBlossoms from '@/assets/avatars/cherry-blossoms.jpg';
import oceanSunset from '@/assets/avatars/ocean-sunset.jpg';
import lavenderFields from '@/assets/avatars/lavender-fields.jpg';
import redRose from '@/assets/avatars/red-rose.jpg';
import mountainLake from '@/assets/avatars/mountain-lake.jpg';
import jasmine from '@/assets/avatars/jasmine.jpg';
import desertSunrise from '@/assets/avatars/desert-sunrise.jpg';
import forestLight from '@/assets/avatars/forest-light.jpg';
import colorTeal from '@/assets/avatars/color-teal.jpg';
import colorTerracotta from '@/assets/avatars/color-terracotta.jpg';
import colorSage from '@/assets/avatars/color-sage.jpg';
import mountainsGolden from '@/assets/avatars/mountains-golden.jpg';
import mountainsMisty from '@/assets/avatars/mountains-misty.jpg';
import desertGolden from '@/assets/avatars/desert-golden.jpg';
import desertOasis from '@/assets/avatars/desert-oasis.jpg';
import mosqueTwilight from '@/assets/avatars/mosque-twilight.jpg';
import mosqueGolden from '@/assets/avatars/mosque-golden.jpg';
import seaTurquoise from '@/assets/avatars/sea-turquoise.jpg';
import seaSunset from '@/assets/avatars/sea-sunset.jpg';
import boatDhow from '@/assets/avatars/boat-dhow.jpg';

export interface AvatarPreset {
  id: string;
  src: string;
  label: string;
}

export const PRESET_AVATARS: AvatarPreset[] = [
  { id: 'color-teal', src: colorTeal, label: 'Teal' },
  { id: 'color-terracotta', src: colorTerracotta, label: 'Terracotta' },
  { id: 'color-sage', src: colorSage, label: 'Sage' },
  { id: 'cherry-blossoms', src: cherryBlossoms, label: 'Cherry Blossoms' },
  { id: 'ocean-sunset', src: oceanSunset, label: 'Ocean Sunset' },
  { id: 'lavender-fields', src: lavenderFields, label: 'Lavender Fields' },
  { id: 'red-rose', src: redRose, label: 'Red Rose' },
  { id: 'mountain-lake', src: mountainLake, label: 'Mountain Lake' },
  { id: 'jasmine', src: jasmine, label: 'Jasmine' },
  { id: 'desert-sunrise', src: desertSunrise, label: 'Desert Sunrise' },
  { id: 'forest-light', src: forestLight, label: 'Forest Light' },
  { id: 'mountains-golden', src: mountainsGolden, label: 'Golden Mountains' },
  { id: 'mountains-misty', src: mountainsMisty, label: 'Misty Mountains' },
  { id: 'desert-golden', src: desertGolden, label: 'Golden Desert' },
  { id: 'desert-oasis', src: desertOasis, label: 'Desert Oasis' },
  { id: 'mosque-twilight', src: mosqueTwilight, label: 'Mosque Twilight' },
  { id: 'mosque-golden', src: mosqueGolden, label: 'Golden Mosque' },
  { id: 'sea-turquoise', src: seaTurquoise, label: 'Turquoise Sea' },
  { id: 'sea-sunset', src: seaSunset, label: 'Sea Sunset' },
  { id: 'boat-dhow', src: boatDhow, label: 'Dhow Boat' },
];

const presetById = new Map(PRESET_AVATARS.map((p) => [p.id, p]));

/**
 * Resolve a stored avatar value to a usable image URL.
 *
 * Accepts:
 *  - `preset:<id>` (preferred new format)
 *  - Legacy hashed asset paths like `/assets/mosque-twilight-XXX.jpg`
 *  - Any external URL (Supabase storage, https://...) — returned as-is
 *  - null / undefined — returns undefined
 */
export function resolveAvatarUrl(stored: string | null | undefined): string | undefined {
  if (!stored) return undefined;

  if (stored.startsWith('preset:')) {
    const id = stored.slice('preset:'.length);
    return presetById.get(id)?.src;
  }

  // External URL — pass through.
  if (stored.startsWith('http://') || stored.startsWith('https://') || stored.startsWith('data:') || stored.startsWith('blob:')) {
    return stored;
  }

  // Legacy bundled path — try to recover the preset id from the filename.
  // Sort longest first so e.g. `desert-sunrise` matches before `desert`.
  const ids = [...presetById.keys()].sort((a, b) => b.length - a.length);
  for (const id of ids) {
    if (stored.includes(id)) {
      return presetById.get(id)?.src;
    }
  }

  return stored;
}

/** Stable storage value for a given preset id. */
export function presetStorageValue(id: string): string {
  return `preset:${id}`;
}

/** Detect the preset id inside any stored avatar value (legacy or new). */
export function detectPresetId(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (stored.startsWith('preset:')) {
    const id = stored.slice('preset:'.length);
    return presetById.has(id) ? id : null;
  }
  for (const p of PRESET_AVATARS) {
    if (stored.includes(p.id)) return p.id;
  }
  return null;
}
