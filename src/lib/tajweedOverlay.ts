/**
 * Tajweed Overlay Engine
 *
 * Maps alquran.cloud tajweed bracket notation onto KFGQPC-encoded Arabic text
 * using base-letter alignment. The KFGQPC text is never altered; only color
 * spans are applied on top.
 *
 * Flow:
 *  1. Parse alquran.cloud bracket text to extract (rule, baseLetter) pairs.
 *  2. Walk through KFGQPC text character-by-character.
 *  3. When a KFGQPC base letter matches the next expected tajweed base letter,
 *     wrap that character (plus its trailing diacritics) in a <span class="RULE">.
 *  4. Characters not covered by any rule are emitted plain.
 */

const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';

// ── Bracket notation map ────────────────────────────────────────────────────
const RULE_MAP: Record<string, string> = {
  h: 'ham_wasl',
  l: 'laam_shamsiyah',
  n: 'ghunnah',
  m: 'madda_obligatory',
  p: 'madda_permissible',
  q: 'qalaqala',
  i: 'ikhafa',
  f: 'ikhafa_shafawi',
  d: 'idgham_ghunnah',
  g: 'idgham_wo_ghunnah',
  b: 'iqlab',
  s: 'slnt',
};

/** Unicode range for Arabic diacritical marks (harakat, tanween, shadda, etc.) */
function isDiacritic(ch: string): boolean {
  const cp = ch.codePointAt(0) || 0;
  // Combining marks: U+064B–U+065F (standard), U+0670 (superscript alef),
  // U+06D6–U+06ED (Quranic marks), U+0610–U+061A (honorifics),
  // U+08D3–U+08FF (extended Arabic combining), U+0657–U+065F
  return (
    (cp >= 0x064B && cp <= 0x065F) ||
    cp === 0x0670 ||
    (cp >= 0x06D6 && cp <= 0x06ED) ||
    (cp >= 0x0610 && cp <= 0x061A) ||
    (cp >= 0x08D3 && cp <= 0x08FF) ||
    // Small-letter marks used by KFGQPC
    cp === 0x06E1 || // sukun / small high dotless head
    cp === 0x06DF || // small high rounded zero
    cp === 0x06E0    // small high upright rectangular zero
  );
}

/** Strip all diacritics to get a base letter for alignment purposes. */
function baseLetterOf(ch: string): string {
  // Some chars are diacritics themselves; skip them
  if (isDiacritic(ch)) return '';
  return ch;
}

/** Normalise a base letter to a canonical form for matching across encodings. */
function normalise(ch: string): string {
  const cp = ch.codePointAt(0) || 0;
  // Map alef variants to plain alef
  if (cp === 0x0671 || cp === 0x0672 || cp === 0x0673 || cp === 0x0675) return '\u0627'; // ا
  // Map teh marbuta to heh
  if (cp === 0x0629) return '\u0647';
  // Map alef maqsura to yeh
  if (cp === 0x0649) return '\u064A';
  // Small waw / small yeh (Quranic orthography)
  if (cp === 0x06E5) return '\u0648';
  if (cp === 0x06E6) return '\u064A';
  // Tatweel (kashida) – skip entirely
  if (cp === 0x0640) return '';
  // Superscript alef
  if (cp === 0x0670) return '';
  // Madda-specific extending chars (ـٰ etc.)
  if (cp === 0x06E1) return '';
  return ch;
}

interface TajweedAnnotation {
  rule: string;     // CSS class name, e.g. 'ham_wasl'
  baseChar: string; // normalised base letter this annotation applies to
}

/**
 * Parse alquran.cloud bracket notation into an ordered list of annotations.
 *
 * Example input:  بِسْمِ [h:1[ٱ]للَّهِ
 * Produces: [{ rule:'ham_wasl', baseChar:'ا' }]
 */
function parseBracketAnnotations(bracketText: string): TajweedAnnotation[] {
  const annotations: TajweedAnnotation[] = [];
  const pattern = /\[([a-z])(?::\d+)?\[([^\]]*)\]/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(bracketText)) !== null) {
    const ruleCode = match[1];
    const content = match[2];
    const cssClass = RULE_MAP[ruleCode];
    if (!cssClass) continue;

    // Extract base letters from the content (which may include diacritics)
    for (const ch of content) {
      const base = normalise(baseLetterOf(ch));
      if (base) {
        annotations.push({ rule: cssClass, baseChar: base });
      }
    }
  }

  return annotations;
}

/**
 * Tafkhim (heavy) letters — always heavy regardless of context.
 * خ ص ض غ ط ق ظ
 */
const ALWAYS_HEAVY = new Set(['\u062E', '\u0635', '\u0636', '\u063A', '\u0637', '\u0642', '\u0638']);

/** Check if Ra is heavy based on following diacritics. */
function isRaHeavy(text: string, raIndex: number): boolean {
  // Look at characters after Ra for diacritics
  let i = raIndex + 1;
  let hasShadda = false;
  while (i < text.length && isDiacritic(text[i])) {
    const cp = text[i].codePointAt(0) || 0;
    if (cp === 0x0651) hasShadda = true; // shadda
    // Fatha, damma, fathatan, dammatan, superscript alef → heavy
    if (cp === 0x064E || cp === 0x064F || cp === 0x064B || cp === 0x064C || cp === 0x0670) {
      return true;
    }
    // Kasra, kasratan → light
    if (cp === 0x0650 || cp === 0x064D) {
      return false;
    }
    i++;
  }
  // If shadda found but no clear vowel after, default to heavy
  if (hasShadda) return true;
  // Default: heavy (most Quranic contexts)
  return true;
}

// ── Cache ───────────────────────────────────────────────────────────────────
const tajweedCache = new Map<string, string[]>();  // surah:ayah → bracket texts
let fetchPromises = new Map<number, Promise<string[] | null>>();

/**
 * Fetch alquran.cloud tajweed edition for a whole surah.
 * Returns an array indexed by (ayahNumber - 1) of bracket-notation strings.
 */
async function fetchAlQuranCloudTajweed(surahNumber: number): Promise<string[] | null> {
  const cacheKey = `surah-${surahNumber}`;
  const cached = tajweedCache.get(cacheKey);
  if (cached) return cached;

  if (fetchPromises.has(surahNumber)) {
    return fetchPromises.get(surahNumber)!;
  }

  const promise = (async () => {
    try {
      const res = await fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/quran-tajweed`);
      if (!res.ok) return null;
      const json = await res.json();
      const ayahs = json?.data?.ayahs;
      if (!Array.isArray(ayahs)) return null;

      // Build array indexed by numberInSurah
      const maxAyah = ayahs.reduce((max: number, a: any) => Math.max(max, a.numberInSurah || 0), 0);
      const result = new Array<string>(maxAyah).fill('');
      for (const a of ayahs) {
        if (a.numberInSurah >= 1 && a.numberInSurah <= maxAyah) {
          result[a.numberInSurah - 1] = a.text || '';
        }
      }

      tajweedCache.set(cacheKey, result);
      fetchPromises.delete(surahNumber);
      return result;
    } catch (err) {
      console.warn('alquran.cloud tajweed fetch failed:', err);
      fetchPromises.delete(surahNumber);
      return null;
    }
  })();

  fetchPromises.set(surahNumber, promise);
  return promise;
}

/**
 * Escape HTML entities in plain text segments.
 */
function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Apply tajweed color spans onto KFGQPC text using base-letter alignment.
 *
 * @param kfgqpcText  Plain KFGQPC-encoded Arabic string
 * @param bracketText alquran.cloud tajweed bracket notation string
 * @returns HTML string with <span class="RULE"> wrapping relevant chars
 */
export function applyTajweedOverlay(kfgqpcText: string, bracketText: string): string {
  if (!kfgqpcText || !bracketText) return escapeHtml(kfgqpcText || '');

  const annotations = parseBracketAnnotations(bracketText);
  if (annotations.length === 0) {
    // No bracket rules found; still apply tafkhim
    return applyTafkhimOnly(kfgqpcText);
  }

  let annotIdx = 0;
  const chars = [...kfgqpcText]; // handle multi-codepoint
  let html = '';
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const base = normalise(baseLetterOf(ch));

    if (!base) {
      // Diacritic or invisible char — append as-is
      html += escapeHtml(ch);
      i++;
      continue;
    }

    // Collect the character + all its trailing diacritics as one "cluster"
    let cluster = ch;
    let j = i + 1;
    while (j < chars.length && isDiacritic(chars[j])) {
      cluster += chars[j];
      j++;
    }

    // Try to match against current annotation
    let matched = false;
    if (annotIdx < annotations.length) {
      const ann = annotations[annotIdx];
      if (base === ann.baseChar) {
        html += `<span class="${ann.rule}">${escapeHtml(cluster)}</span>`;
        annotIdx++;
        matched = true;
      }
    }

    if (!matched) {
      // Check tafkhim for always-heavy letters
      const rawBase = baseLetterOf(ch);
      if (rawBase && ALWAYS_HEAVY.has(rawBase)) {
        html += `<span class="tafkhim">${escapeHtml(cluster)}</span>`;
      } else if (rawBase === '\u0631') {
        // Ra — context-dependent
        if (isRaHeavy(kfgqpcText, kfgqpcText.indexOf(ch, i > 0 ? i : 0))) {
          html += `<span class="tafkhim">${escapeHtml(cluster)}</span>`;
        } else {
          html += escapeHtml(cluster);
        }
      } else {
        html += escapeHtml(cluster);
      }
    }

    i = j;
  }

  return html;
}

/**
 * Apply only tafkhim spans (for when no bracket data is available).
 */
function applyTafkhimOnly(kfgqpcText: string): string {
  const chars = [...kfgqpcText];
  let html = '';
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const base = baseLetterOf(ch);

    if (!base || isDiacritic(ch)) {
      html += escapeHtml(ch);
      i++;
      continue;
    }

    // Collect cluster
    let cluster = ch;
    let j = i + 1;
    while (j < chars.length && isDiacritic(chars[j])) {
      cluster += chars[j];
      j++;
    }

    if (ALWAYS_HEAVY.has(base)) {
      html += `<span class="tafkhim">${escapeHtml(cluster)}</span>`;
    } else if (base === '\u0631' && isRaHeavy(kfgqpcText, i)) {
      html += `<span class="tafkhim">${escapeHtml(cluster)}</span>`;
    } else {
      html += escapeHtml(cluster);
    }

    i = j;
  }

  return html;
}

/**
 * Pre-fetch tajweed bracket data for a surah (call early).
 */
export function prefetchTajweedData(surahNumber: number): void {
  fetchAlQuranCloudTajweed(surahNumber).catch(() => {});
}

/**
 * Get the bracket-notation text for a specific ayah.
 * Returns null if data isn't available yet.
 */
export async function getTajweedBracketText(
  surahNumber: number,
  ayahNumber: number
): Promise<string | null> {
  const data = await fetchAlQuranCloudTajweed(surahNumber);
  if (!data || ayahNumber < 1 || ayahNumber > data.length) return null;
  return data[ayahNumber - 1];
}

/**
 * Build tajweed HTML for an entire surah's worth of KFGQPC ayahs.
 * Returns a Map of ayahNumber → HTML string.
 */
export async function buildTajweedForSurah(
  surahNumber: number,
  kfgqpcAyahs: { verse: number; text: string }[]
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const bracketData = await fetchAlQuranCloudTajweed(surahNumber);

  for (const ayah of kfgqpcAyahs) {
    const bracketText = bracketData && ayah.verse >= 1 && ayah.verse <= bracketData.length
      ? bracketData[ayah.verse - 1]
      : null;
    result.set(ayah.verse, applyTajweedOverlay(ayah.text, bracketText || ''));
  }

  return result;
}
