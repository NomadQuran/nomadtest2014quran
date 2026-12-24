/**
 * Quranic Phonemizer (Hafs, Tajweed-aware)
 *
 * Turns Uthmanic Qur'anic text into a phoneme sequence that encodes the Tajweed
 * rules a reciter is expected to apply. Ported from the rule set described by
 * github.com/Hetchy/Quranic-Phonemizer and adapted to run in the browser.
 *
 * Everything here is pure text processing: no audio, no network, no AI. It
 * produces the "expected answer" that a recording can be compared against, and
 * doubles as a learning aid on its own.
 *
 * Hafs 'an 'Asim only — other recitations differ in several of these rules.
 */

export type TajweedRuleId =
  | 'qalqalah'
  | 'idgham_ghunnah'
  | 'idgham_no_ghunnah'
  | 'idgham_mutamathilayn'
  | 'iqlab'
  | 'ikhfa'
  | 'ikhfa_shafawi'
  | 'idhhar'
  | 'ghunnah'
  | 'tafkheem'
  | 'madd_tabee'
  | 'madd_munfasil'
  | 'madd_muttasil'
  | 'madd_lazim'
  | 'madd_iwad'
  | 'lam_shamsiyyah'
  | 'lam_qamariyyah'
  | 'waqf';

export interface TajweedRuleInfo {
  id: TajweedRuleId;
  name: string;
  /** Plain-language description shown to learners. */
  hint: string;
  /** How many counts the sound is held, when the rule is a length rule. */
  counts?: number | undefined;
}

export const TAJWEED_RULES: Record<TajweedRuleId, TajweedRuleInfo> = {
  qalqalah: { id: 'qalqalah', name: 'Qalqalah', hint: 'Bounce the letter crisply, without adding a vowel.' },
  idgham_ghunnah: { id: 'idgham_ghunnah', name: 'Idghām with ghunnah', hint: 'Merge the nūn into the next letter and hum for 2 counts.', counts: 2 },
  idgham_no_ghunnah: { id: 'idgham_no_ghunnah', name: 'Idghām without ghunnah', hint: 'Merge the nūn into the next letter with no humming.' },
  idgham_mutamathilayn: { id: 'idgham_mutamathilayn', name: 'Idghām mutamāthilayn', hint: 'Two identical letters meet — pronounce them as one stressed letter.' },
  iqlab: { id: 'iqlab', name: 'Iqlāb', hint: 'The nūn turns into a hidden mīm with humming for 2 counts.', counts: 2 },
  ikhfa: { id: 'ikhfa', name: 'Ikhfāʾ', hint: 'Hide the nūn and hum lightly for 2 counts.', counts: 2 },
  ikhfa_shafawi: { id: 'ikhfa_shafawi', name: 'Ikhfāʾ shafawī', hint: 'Hide the mīm at the lips and hum for 2 counts.', counts: 2 },
  idhhar: { id: 'idhhar', name: 'Idhhār', hint: 'Pronounce the nūn clearly with no humming.' },
  ghunnah: { id: 'ghunnah', name: 'Ghunnah', hint: 'Hum through the nose for 2 counts on the doubled nūn or mīm.', counts: 2 },
  tafkheem: { id: 'tafkheem', name: 'Tafkhīm', hint: 'Say the letter heavy and full, from the back of the mouth.' },
  madd_tabee: { id: 'madd_tabee', name: 'Madd ṭabīʿī', hint: 'Stretch the vowel for 2 counts.', counts: 2 },
  madd_munfasil: { id: 'madd_munfasil', name: 'Madd munfaṣil', hint: 'Stretch for about 4 counts — the hamzah starts the next word.', counts: 4 },
  madd_muttasil: { id: 'madd_muttasil', name: 'Madd muttaṣil', hint: 'Stretch for about 4 counts — the hamzah is in the same word.', counts: 4 },
  madd_lazim: { id: 'madd_lazim', name: 'Madd lāzim', hint: 'Stretch fully for 6 counts.', counts: 6 },
  madd_iwad: { id: 'madd_iwad', name: 'Madd ʿiwaḍ', hint: 'When stopping, the tanwīn becomes a 2-count stretch.', counts: 2 },
  lam_shamsiyyah: { id: 'lam_shamsiyyah', name: 'Lām shamsiyyah', hint: 'The lām is silent — stress the following letter.' },
  lam_qamariyyah: { id: 'lam_qamariyyah', name: 'Lām qamariyyah', hint: 'Pronounce the lām clearly.' },
  waqf: { id: 'waqf', name: 'Waqf', hint: 'A place to stop — drop the final vowel and pause.' },
};

/* ------------------------------------------------------------------ *
 * Phoneme inventory (71 symbols)
 * ------------------------------------------------------------------ */

/** Base consonants. Uppercase marks the emphatic (mufakhkham) counterparts. */
const CONSONANTS = {
  '\u0621': 'ʔ', '\u0622': 'ʔ', '\u0623': 'ʔ', '\u0624': 'ʔ', '\u0625': 'ʔ', '\u0626': 'ʔ',
  '\u0628': 'b', '\u062A': 't', '\u062B': 'θ', '\u062C': 'j', '\u062D': 'ḥ', '\u062E': 'x',
  '\u062F': 'd', '\u0630': 'ð', '\u0631': 'r', '\u0632': 'z', '\u0633': 's', '\u0634': 'ʃ',
  '\u0635': 'ṣ', '\u0636': 'ḍ', '\u0637': 'ṭ', '\u0638': 'ẓ', '\u0639': 'ʕ', '\u063A': 'ɣ',
  '\u0641': 'f', '\u0642': 'q', '\u0643': 'k', '\u0644': 'l', '\u0645': 'm', '\u0646': 'n',
  '\u0647': 'h', '\u0648': 'w', '\u064A': 'y', '\u0629': 'h', '\u0649': 'ā',
  '\u0640': '',
} as const satisfies Record<string, string>;

const ALIF = '\u0627';
const ALIF_MAQSURA = '\u0649';
/** Plain alif, alif waṣla and the superscript forms all behave as one carrier. */
const ALIF_FORMS = new Set([ALIF, '\u0671', ALIF_MAQSURA]);
const HARAKAT = {
  FATHA: '\u064E', KASRA: '\u0650', DAMMA: '\u064F', SUKUN: '\u0652',
  SHADDA: '\u0651', FATHATAN: '\u064B', KASRATAN: '\u064D', DAMMATAN: '\u064C',
  DAGGER_ALIF: '\u0670', MADDAH: '\u0653', SMALL_ALIF: '\u06E6',
  SMALL_WAW: '\u06E5', SMALL_YEH: '\u06E6', HIGH_ROUNDED_ZERO: '\u06DF',
  HIGH_MEEM: '\u06E2', LOW_MEEM: '\u06ED',
} as const;

const DIACRITICS = new Set<string>([
  ...Object.values(HARAKAT),
  '\u0654', '\u0655', '\u0656', '\u0657', '\u0658', '\u065C', '\u0674', '\u06E1',
  '\u06DA', '\u06D6', '\u06D7', '\u06D8', '\u06D9', '\u06DB', '\u06DC', '\u06DD',
  '\u06DE', '\u06E0', '\u06E3', '\u06E4', '\u06E7', '\u06E8', '\u06EA', '\u06EB', '\u06EC',
]);

/** Marks that signal a permitted or required stop. */
const WAQF_MARKS = new Set(['\u06D6', '\u06D7', '\u06D8', '\u06D9', '\u06DA', '\u06DB', '\u06DC', '\u06DD']);

/** Emphatic letters — always recited with tafkhīm. */
const TAFKHEEM_LETTERS = new Set(['\u062E', '\u0635', '\u0636', '\u0637', '\u0638', '\u0642', '\u063A']);

/** Letters that bounce when silent. */
const QALQALAH_LETTERS = new Set(['\u0642', '\u0637', '\u0628', '\u062C', '\u062F']);

/** Nūn sākinah / tanwīn behaviour. */
const IDGHAM_GHUNNAH_LETTERS = new Set(['\u064A', '\u0646', '\u0645', '\u0648']);
const IDGHAM_NO_GHUNNAH_LETTERS = new Set(['\u0644', '\u0631']);
const IDHHAR_LETTERS = new Set(['\u0621', '\u0623', '\u0624', '\u0625', '\u0626', '\u0647', '\u0639', '\u062D', '\u063A', '\u062E']);
const IKHFA_LETTERS = new Set([
  '\u062A', '\u062B', '\u062C', '\u062F', '\u0630', '\u0632', '\u0633', '\u0634',
  '\u0635', '\u0636', '\u0637', '\u0638', '\u0641', '\u0642', '\u0643',
]);

/** Sun letters — the definite-article lām assimilates into them. */
const SUN_LETTERS = new Set([
  '\u062A', '\u062B', '\u062F', '\u0630', '\u0631', '\u0632', '\u0633', '\u0634',
  '\u0635', '\u0636', '\u0637', '\u0638', '\u0644', '\u0646',
]);

/**
 * The complete symbol inventory, used for validation and for the legend UI.
 * 32 consonants + emphatic variants + vowels + length marks + nasal symbols.
 */
export const PHONEME_INVENTORY: readonly string[] = [
  // plain consonants
  'ʔ', 'b', 't', 'θ', 'j', 'ḥ', 'x', 'd', 'ð', 'r', 'z', 's', 'ʃ', 'ṣ', 'ḍ', 'ṭ', 'ẓ',
  'ʕ', 'ɣ', 'f', 'q', 'k', 'l', 'm', 'n', 'h', 'w', 'y',
  // emphatic (tafkhīm) variants
  'Rˤ', 'Lˤ', 'Bˤ', 'Mˤ', 'Nˤ',
  // doubled (shadda) variants
  'bː', 'tː', 'dː', 'rː', 'sː', 'lː', 'mː', 'nː', 'yː', 'wː', 'qː', 'kː', 'ðː', 'θː', 'ʃː', 'ṣː', 'ḍː', 'ṭː', 'ẓː', 'ʕː', 'hː', 'ʔː', 'zː', 'fː', 'jː', 'ḥː', 'xː', 'ɣː',
  // vowels and lengths
  'a', 'i', 'u', 'ā', 'ī', 'ū', 'ā4', 'ī4', 'ū4', 'ā6', 'ī6', 'ū6',
  // nasal / special
  'ŋ', 'm̃', 'ñ', 'Q', '·', '#',
];

export interface PhonemeSegment {
  symbol: string;
  /** Rules that apply at this segment. */
  rules: TajweedRuleId[];
}

export interface PhonemizedWord {
  /** Original word text, diacritics intact. */
  text: string;
  /** Word index within the ayah. */
  index: number;
  segments: PhonemeSegment[];
  /** Flat phoneme list for alignment. */
  phonemes: string[];
  /** Distinct rules occurring in this word. */
  rules: TajweedRuleId[];
}

export interface PhonemizedAyah {
  surah: number;
  ayah: number;
  words: PhonemizedWord[];
  phonemes: string[];
  rules: TajweedRuleId[];
}

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

const isDiacritic = (ch: string) => DIACRITICS.has(ch);
const isLetter = (ch: string) => ch in CONSONANTS || ch === ALIF;

interface Unit {
  letter: string;
  marks: string[];
  wordIndex: number;
}

/** Split text into letters with their attached marks, keeping word boundaries. */
function tokenize(text: string): { units: Unit[]; words: string[] } {
  const words = text.split(/\s+/).filter(Boolean);
  const units: Unit[] = [];
  words.forEach((word, wordIndex) => {
    const chars = Array.from(word);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (!isLetter(ch!)) continue;
      const marks: string[] = [];
      let j = i + 1;
      while (j < chars.length && (isDiacritic(chars[j]!) || !isLetter(chars[j]!))) {
        if (isDiacritic(chars[j]!)) marks.push(chars[j]!);
        j++;
      }
      units.push({ letter: ch!, marks, wordIndex });
      i = j - 1;
    }
  });
  return { units, words };
}

const hasMark = (u: Unit, m: string) => u.marks.includes(m);
const isSilent = (u: Unit) =>
  hasMark(u, HARAKAT.SUKUN) ||
  (u.marks.length === 0 && u.letter !== ALIF);

const vowelOf = (u: Unit): 'a' | 'i' | 'u' | null => {
  if (hasMark(u, HARAKAT.FATHA) || hasMark(u, HARAKAT.FATHATAN)) return 'a';
  if (hasMark(u, HARAKAT.KASRA) || hasMark(u, HARAKAT.KASRATAN)) return 'i';
  if (hasMark(u, HARAKAT.DAMMA) || hasMark(u, HARAKAT.DAMMATAN)) return 'u';
  return null;
};

const tanweenOf = (u: Unit): 'a' | 'i' | 'u' | null => {
  if (hasMark(u, HARAKAT.FATHATAN)) return 'a';
  if (hasMark(u, HARAKAT.KASRATAN)) return 'i';
  if (hasMark(u, HARAKAT.DAMMATAN)) return 'u';
  return null;
};

const emphatic = (symbol: string, letter: string) =>
  TAFKHEEM_LETTERS.has(letter) ? symbol : symbol;

/* ------------------------------------------------------------------ *
 * Core phonemizer
 * ------------------------------------------------------------------ */

function phonemizeUnits(units: Unit[], words: string[]): PhonemizedWord[] {
  const perWord: PhonemeSegment[][] = words.map(() => []);
  /** Letters already absorbed by a preceding merge (idghām). */
  const merged = new Set<number>();

  const push = (wordIndex: number, symbol: string, rules: TajweedRuleId[] = []) => {
    if (!symbol) return;
    perWord[wordIndex]?.push({ symbol, rules });
  };

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const next = units[i + 1];
    const prev = units[i - 1];
    const w = u!.wordIndex;
    const isLastOfAyah = i === units.length - 1;
    const isWordEnd = !next || next.wordIndex !== w;

    // Consonant already merged into the previous letter: only its vowel remains.
    if (merged.has(i)) {
      const v = vowelOf(u!);
      if (v) push(w, v);
      if (isLastOfAyah) push(w, '#', ['waqf']);
      continue;
    }

    /* Long vowels: alif / waw / yaa acting as madd letters ------------- */
    const isMaddAlif =
      (u!.letter === ALIF || u!.letter === '\u0671' || u!.letter === ALIF_MAQSURA) &&
      !vowelOf(u!) && prev && vowelOf(prev) === 'a';
    const isDaggerAlif = prev && hasMark(prev, HARAKAT.DAGGER_ALIF);
    const isMaddWaw = u!.letter === '\u0648' && isSilent(u!) && prev && vowelOf(prev) === 'u';
    const isMaddYaa =
      (u!.letter === '\u064A' || u!.letter === ALIF_MAQSURA) &&
      isSilent(u!) && prev && vowelOf(prev) === 'i';

    if (isMaddAlif || isMaddWaw || isMaddYaa) {
      const base = isMaddAlif ? 'ā' : isMaddWaw ? 'ū' : 'ī';
      // Length depends on what follows the madd letter.
      let symbol = base;
      const rules: TajweedRuleId[] = [];
      const followsHamzaSameWord = next && next.wordIndex === w && 'ʔ' === CONSONANTS[next.letter as keyof typeof CONSONANTS];
      const followsHamzaNextWord = next && next.wordIndex !== w && 'ʔ' === CONSONANTS[next.letter as keyof typeof CONSONANTS];
      const followsSukunOrShadda = next && (isSilent(next) || hasMark(next, HARAKAT.SHADDA));

      if (hasMark(u!, HARAKAT.MADDAH) || (followsSukunOrShadda && next && next.wordIndex === w)) {
        symbol = `${base}6`;
        rules.push('madd_lazim');
      } else if (followsHamzaSameWord) {
        symbol = `${base}4`;
        rules.push('madd_muttasil');
      } else if (followsHamzaNextWord) {
        symbol = `${base}4`;
        rules.push('madd_munfasil');
      } else {
        rules.push('madd_tabee');
      }
      push(w, symbol, rules);
      continue;
    }

    // A bare alif with no preceding fatha (e.g. alif waṣl) is silent.
    if (ALIF_FORMS.has(u!.letter) && !vowelOf(u!)) continue;

    /* The consonant itself --------------------------------------------- */
    const base = CONSONANTS[u!.letter as keyof typeof CONSONANTS] ?? '';
    if (!base) continue;

    const rules: TajweedRuleId[] = [];
    const doubled = hasMark(u!, HARAKAT.SHADDA);
    let symbol = doubled ? `${base}ː` : base;

    if (TAFKHEEM_LETTERS.has(u!.letter)) rules.push('tafkheem');

    /* Definite-article lām --------------------------------------------- */
    if (u!.letter === '\u0644' && prev && ALIF_FORMS.has(prev.letter) && !vowelOf(prev) && next) {
      if (SUN_LETTERS.has(next.letter)) {
        rules.push('lam_shamsiyyah');
        continue; // silent lām, the next letter carries the stress
      }
      rules.push('lam_qamariyyah');
    }

    /* Ghunnah on doubled nūn / mīm ------------------------------------- */
    if (doubled && (u!.letter === '\u0646' || u!.letter === '\u0645')) {
      rules.push('ghunnah');
      symbol = u!.letter === '\u0646' ? 'ñ' : 'm̃';
      push(w, symbol, rules);
      const v = vowelOf(u!);
      if (v) push(w, v);
      continue;
    }

    /* Nūn sākinah and tanwīn ------------------------------------------- */
    const tanween = tanweenOf(u!);
    const nunSakin = u!.letter === '\u0646' && isSilent(u!) && !doubled;
    const nasalSource = nunSakin || !!tanween;

    if (nasalSource) {
      const target = next?.letter;
      const stopping = !target || (isWordEnd && isLastOfAyah && !!tanween);
      if (tanween && !stopping) {
        // the short vowel of the tanwīn is pronounced before the nūn sound
        push(w, tanween);
      }
      if (stopping) {
        // Stopping on a tanwīn: madd ʿiwaḍ (fathatan) or plain stop.
        if (tanween === 'a') push(w, 'ā', ['madd_iwad']);
        else if (tanween) push(w, tanween);
        push(w, '#', ['waqf']);
        continue;
      }
      if (target === '\u0628') {
        push(w, 'm̃', ['iqlab']);
        continue;
      }
      if (IDGHAM_GHUNNAH_LETTERS.has(target)) {
        push(w, 'ñ', ['idgham_ghunnah']);
        continue;
      }
      if (IDGHAM_NO_GHUNNAH_LETTERS.has(target)) {
        // fully merged, no nasal residue
        if (perWord[w]!.length) perWord[w]![perWord[w]!.length - 1]!.rules.push('idgham_no_ghunnah');
        continue;
      }
      if (IKHFA_LETTERS.has(target)) {
        push(w, 'ŋ', ['ikhfa']);
        continue;
      }
      if (IDHHAR_LETTERS.has(target)) {
        push(w, 'n', ['idhhar']);
        continue;
      }
      push(w, 'n');
      continue;
    }

    /* Mīm sākinah ------------------------------------------------------ */
    if (u!.letter === '\u0645' && isSilent(u!) && next) {
      if (next.letter === '\u0628') {
        push(w, 'm̃', ['ikhfa_shafawi']);
        continue;
      }
      if (next.letter === '\u0645') {
        push(w, 'm̃', ['idgham_mutamathilayn', 'ghunnah']);
        continue;
      }
    }

    /* Identical letters meeting across a boundary ---------------------- */
    if (isSilent(u!) && next && next.letter === u!.letter && !QALQALAH_LETTERS.has(u!.letter)) {
      rules.push('idgham_mutamathilayn');
      push(w, `${base}ː`, rules);
      merged.add(i + 1); // the second letter is absorbed; only its vowel is left
      continue;
    }

    /* Qalqalah --------------------------------------------------------- */
    if (QALQALAH_LETTERS.has(u!.letter) && (isSilent(u!) || (isWordEnd && isLastOfAyah))) {
      rules.push('qalqalah');
      push(w, symbol, rules);
      push(w, 'Q', ['qalqalah']);
      continue;
    }

    push(w, emphatic(symbol, u!.letter), rules);

    /* The vowel riding on this consonant ------------------------------- */
    const v = vowelOf(u!);
    if (v && !tanween) {
      const followedByMadd =
        next &&
        next.wordIndex === w &&
        ((v === 'a' && (next.letter === ALIF || hasMark(u!, HARAKAT.DAGGER_ALIF))) ||
          (v === 'u' && next.letter === '\u0648' && isSilent(next)) ||
          (v === 'i' && next.letter === '\u064A' && isSilent(next)));
      if (!followedByMadd) push(w, v);
    }
    if (hasMark(u!, HARAKAT.DAGGER_ALIF) && !isDaggerAlif) push(w, 'ā', ['madd_tabee']);

    /* Waqf marks ------------------------------------------------------- */
    if (u!.marks.some((m) => WAQF_MARKS.has(m))) push(w, '·', ['waqf']);
    if (isLastOfAyah) push(w, '#', ['waqf']);
  }

  return words.map((text, index) => {
    const segments = perWord[index] ?? [];
    const rules = Array.from(new Set(segments.flatMap((s) => s.rules)));
    return { text, index, segments, phonemes: segments.map((s) => s.symbol), rules };
  });
}

/* ------------------------------------------------------------------ *
 * Public API + cache
 * ------------------------------------------------------------------ */

const cache = new Map<string, PhonemizedAyah>();
const CACHE_LIMIT = 600;

/** Phonemize a single ayah of Uthmanic text. Results are memoised. */
export function phonemizeAyah(text: string, surah = 0, ayah = 0): PhonemizedAyah {
  const key = `${surah}:${ayah}:${text.length}:${text.slice(0, 24)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const { units, words } = tokenize(normalizeText(text));
  const phonemizedWords = phonemizeUnits(units, words);
  const result: PhonemizedAyah = {
    surah,
    ayah,
    words: phonemizedWords,
    phonemes: phonemizedWords.flatMap((w) => w.phonemes),
    rules: Array.from(new Set(phonemizedWords.flatMap((w) => w.rules))),
  };

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, result);
  return result;
}

/** Strip ayah-number glyphs, pause markers rendered as text, and stray marks. */
export function normalizeText(text: string): string {
  return text
    .replace(/[\u06DD\u08E2]/g, ' ')
    .replace(/[\u0660-\u0669]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Phonemize text that carries no (or partial) diacritics — the usual shape of a
 * speech-to-text transcript. Only the consonant/long-vowel skeleton is
 * trustworthy here, so length and nasal rules are not asserted.
 */
export function phonemizeTranscript(text: string): string[] {
  const clean = normalizeText(text).replace(/[^\u0621-\u064A\u0670\u0651\s]/g, '');
  const out: string[] = [];
  for (const ch of clean) {
    if (ch === ' ') continue;
    if (ch === ALIF) { out.push('ā'); continue; }
    const sym = CONSONANTS[ch as keyof typeof CONSONANTS];
    if (sym) out.push(sym);
  }
  return out;
}

/** Collapse a phoneme to the class used when comparing against a transcript. */
export function phonemeClass(symbol: string): string {
  if (symbol === '#' || symbol === '·' || symbol === 'Q') return '';
  const base = symbol.replace(/[ː46]/g, '').replace('ˤ', '');
  if (base === 'ñ' || base === 'ŋ') return 'n';
  if (base === 'm̃') return 'm';
  // Speech transcripts rarely carry harakat, so short vowels are not compared
  // and long vowels collapse onto their carrier letters.
  if (base === 'a' || base === 'i' || base === 'u') return '';
  if (base === 'ī') return 'y';
  if (base === 'ū') return 'w';
  return base;
}
