/**
 * Mushaf Page View — QCF V2 (plain) per-page font loader.
 *
 * Mirrors the @font-face strategy used by tajweedOverlay.ts but for the
 * uncolored V2 mushaf glyph fonts. Each page uses a different font file.
 */

const V2_BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v2/woff2';

const loaded = new Set<string>();
const registered = new Set<string>();
const pending = new Map<string, Promise<string>>();

export function mushafFontFamily(pageNumber: number): string {
  return `p${pageNumber}-v2`;
}

function ensureFaceStyle(pageNumber: number): string {
  const family = mushafFontFamily(pageNumber);
  if (registered.has(family) || typeof document === 'undefined') return family;
  const url = `${V2_BASE}/p${pageNumber}.woff2`;

  let styleEl = document.getElementById('mushaf-v2-font-styles') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'mushaf-v2-font-styles';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent += `\n@font-face { font-family: '${family}'; src: url('${url}') format('woff2'); font-display: block; }`;
  registered.add(family);
  return family;
}

export async function ensureMushafFont(pageNumber: number): Promise<string> {
  const family = mushafFontFamily(pageNumber);
  if (loaded.has(family)) return family;

  const existing = pending.get(family);
  if (existing) return existing;

  ensureFaceStyle(pageNumber);

  const promise = (async () => {
    try {
      const url = `${V2_BASE}/p${pageNumber}.woff2`;
      const face = new FontFace(family, `url('${url}')`);
      face.display = 'block';
      await face.load();
      (document as any).fonts.add(face);
      loaded.add(family);
    } catch (err) {
      console.error(`Failed to load QCF V2 font for page ${pageNumber}:`, err);
    } finally {
      pending.delete(family);
    }
    return family;
  })();

  pending.set(family, promise);
  return promise;
}
