/**
 * Resolve CSS custom properties that hold HSL triplets (e.g. "135 18% 48%")
 * or that reference such triplets via `var(...)` chains, into concrete
 * "H S% L%" strings by round-tripping through a probe element.
 *
 * Used by the Theme Studio so that when the user opens the editor without
 * having saved a custom theme yet, the initial swatches reflect the currently
 * active color scheme instead of the hard-coded green defaults.
 */

function rgbToHslTriplet(r: number, g: number, b: number): string {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      case bn: h = (rn - gn) / d + 4; break;
    }
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function resolveVarsToHslTriplets<K extends string>(
  varMap: Record<K, string | string[]>,
): Record<K, string> {
  const out = {} as Record<K, string>;
  if (typeof window === 'undefined' || typeof document === 'undefined') return out;
  const probe = document.createElement('div');
  probe.style.position = 'absolute';
  probe.style.pointerEvents = 'none';
  probe.style.visibility = 'hidden';
  probe.style.width = '0';
  probe.style.height = '0';
  document.body.appendChild(probe);
  try {
    (Object.keys(varMap) as K[]).forEach((key) => {
      const rawVar = varMap[key];
      const cssVar = Array.isArray(rawVar) ? rawVar[0] : rawVar;
      probe.style.color = `hsl(var(${cssVar}))`;
      const c = getComputedStyle(probe).color;
      const m = c.match(/-?\d+(\.\d+)?/g);
      if (m && m.length >= 3) {
        out[key] = rgbToHslTriplet(+m[0], +m[1]!, +m[2]!);
      }
    });
  } finally {
    document.body.removeChild(probe);
  }
  return out;
}
