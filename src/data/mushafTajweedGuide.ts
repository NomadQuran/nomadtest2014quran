import type { MushafType } from '@/lib/mushafCatalog';

/** Colour guide for the Mushaf reader. Swatches mirror the colours each edition actually draws on its pages. */
export interface TajweedGuideExample { ar: string; note?: string | undefined }
export interface TajweedGuidePoint { text: string; examples?: TajweedGuideExample[] | undefined }
export interface TajweedGuideRule {
  id: string;
  title: string;
  subtitle: string;
  color: string;
  /** Lighter swatch for the dark page colour, where the page itself lightens the ink. */
  darkColor?: string | undefined;
  colorName: string;
  /** Completes the sentence "The <colour> colour ...". */
  lead: string;
  points?: TajweedGuidePoint[] | undefined;
}

const shaddah: TajweedGuidePoint = {
  text: 'A Noon (ن) or Meem (م) that carries a shaddah is held with a nasal sound for two counts.',
  examples: [{ ar: 'فَإِنَّهُمْ' }],
};
const iqlab: TajweedGuidePoint = {
  text: 'Iqlab (turning): when Noon Sakinah or Tanween is followed by Baa (ب), it is read as a Meem with Ghunnah.',
  examples: [
    { ar: 'مِنْ بَعْدِ', note: 'Read as "mim ba‘d".' },
    { ar: 'سَمِيعٌ بَصِيرٌ', note: 'Read as "samee‘um baseer".' },
  ],
};
const ikhfa: TajweedGuidePoint = {
  text: 'Ikhfa (hiding): when Noon Sakinah or Tanween is followed by one of the fifteen letters ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك, the Noon is hidden — the tongue does not touch the roof of the mouth — and the sound continues through the nose.',
  examples: [{ ar: 'أَنْ تَخْشَوْهُ' }, { ar: 'كُتُبٌ قَيِّمَةٌ' }],
};
const idghamGhunnah: TajweedGuidePoint = {
  text: 'Idgham with Ghunnah (merging): when Noon Sakinah or Tanween is followed by ي, ن, م or و, it merges into that letter while the nasal sound remains.',
  examples: [
    { ar: 'مَنْ يَقُولُ', note: 'Read as "may-yaqool".' },
    { ar: 'رَحِيمٌ وَدُودٌ', note: 'Read as "raheemuw-wadood".' },
  ],
};
const ikhfaShafawi: TajweedGuidePoint = {
  text: 'Ikhfa Shafawi: when Meem Sakinah is followed by Baa (ب), the Meem is held lightly on the lips with a nasal sound.',
  examples: [{ ar: 'وَهُمْ بِالْآخِرَةِ' }],
};

const madd = {
  necessary: { id: 'madd-6', title: 'Madd: 6', subtitle: 'Necessary Prolongation', lead: 'marks a necessary prolongation, always held for 6 counts. This is Madd Laazim (مد لازم).', points: [{ text: 'Example:', examples: [{ ar: 'الضَّالِّينَ' }] }] },
  obligatory: { id: 'madd-4-5', title: 'Madd: 4 or 5', subtitle: 'Obligatory Prolongation', lead: 'marks an obligatory prolongation of 4 or 5 counts, where a long vowel meets a hamzah in the same word. This is Madd Wajib Muttasil (مد واجب متصل).', points: [{ text: 'Example:', examples: [{ ar: 'السَّمَاءِ' }] }] },
  permissible: { id: 'madd-2-4-6', title: 'Madd: 2, 4, or 6', subtitle: 'Permissible Prolongation', lead: 'marks a prolongation that may be held for 2, 4 or 6 counts, such as when stopping on a word. This is Madd ‘Aarid Lis-Sukoon (مد عارض للسكون).', points: [{ text: 'Example, when stopping at the end of:', examples: [{ ar: 'الْعَالَمِينَ' }] }] },
  normal: { id: 'madd-2', title: 'Madd: 2', subtitle: 'Normal Prolongation', lead: 'marks a natural prolongation of 2 counts. This is Madd Tabee‘i (مد طبيعي).', points: [{ text: 'Example:', examples: [{ ar: 'عَظِيمٌ' }] }] },
};
const qalqala = { id: 'qalqala', title: 'Qalqala', subtitle: 'Echoing Sound', lead: 'marks the letters of Qalqala (ق ط ب ج د) when they carry a sukoon. They are released with a slight bounce, strongest when stopping at the end of a verse.', points: [{ text: 'Example:', examples: [{ ar: 'أَحَدْ' }] }] };
const silent = { id: 'silent', title: 'Silent', subtitle: 'Unannounced Pronunciation', lead: 'marks letters that are written but not sounded, and letters that merge fully into the next one.', points: [{ text: 'The ل is silent in the first example, and the ن merges into the ل in the second:', examples: [{ ar: 'الشَّمْس' }, { ar: 'كَأَنْ لَمْ' }] }] };

const NEW_MADINA: TajweedGuideRule[] = [
  { ...madd.necessary, color: '#c8102e', colorName: 'dark red' },
  { ...madd.obligatory, color: '#d3248a', colorName: 'pink' },
  { ...madd.permissible, color: '#f27010', colorName: 'orange' },
  { ...madd.normal, color: '#d0b576', colorName: 'gold' },
  { id: 'ghunnah', title: 'Ghunnah', subtitle: 'Nasalization', color: '#259f5c', colorName: 'green', lead: 'marks Ghunnah, a sound that resonates from the nose for two counts. It occurs in several cases:', points: [shaddah, iqlab, ikhfa, idghamGhunnah, ikhfaShafawi] },
  { ...qalqala, color: '#24abde', colorName: 'light blue' },
  { id: 'tafkhim', title: 'Tafkhim', subtitle: 'Emphatic Pronunciation of Heavy Letters', color: '#1f5f8b', darkColor: '#6fa8dc', colorName: 'dark blue', lead: 'marks letters read with a heavy, full sound, such as a Ra’ (ر) pronounced with tafkhim. The elevated letters خ ص ض غ ط ق ظ are always heavy.', points: [{ text: 'Examples:', examples: [{ ar: 'الْحَرَامِ' }, { ar: 'خَالِدِينَ' }, { ar: 'الصَّالِحَاتِ' }, { ar: 'الْمُسْتَقِيمَ' }] }] },
  { ...silent, color: '#939393', darkColor: '#7a7a7a', colorName: 'grey' },
];

const MADANI_1441: TajweedGuideRule[] = [
  { ...madd.necessary, color: '#000ebc', darkColor: '#6f7bff', colorName: 'darkest blue' },
  { ...madd.obligatory, color: '#2144c1', darkColor: '#5f86ff', colorName: 'deep blue' },
  { ...madd.permissible, color: '#4050ff', colorName: 'bright blue' },
  { ...madd.normal, color: '#537fff', colorName: 'light blue' },
  { id: 'ghunnah', title: 'Ghunnah', subtitle: 'Nasalization', color: '#ff7e1e', colorName: 'orange', lead: 'marks Ghunnah, a sound that resonates from the nose for two counts.', points: [shaddah] },
  { id: 'ikhfa', title: 'Ikhfa', subtitle: 'Hiding', color: '#9400a8', colorName: 'purple', lead: 'marks a hidden Noon or Meem, read through the nose.', points: [ikhfa, ikhfaShafawi] },
  { id: 'iqlab', title: 'Iqlab', subtitle: 'Turning', color: '#26bffd', colorName: 'sky blue', lead: 'marks a Noon that is read as a Meem.', points: [iqlab] },
  { id: 'idgham', title: 'Idgham', subtitle: 'Merging', color: '#169777', colorName: 'green', lead: 'marks a letter that merges into the one after it.', points: [idghamGhunnah] },
  { ...qalqala, color: '#dd0008', colorName: 'red' },
  { ...silent, color: '#aaaaaa', darkColor: '#777777', colorName: 'grey' },
];

export function tajweedGuideFor(edition: MushafType): TajweedGuideRule[] {
  return edition === 'madani_1441' ? MADANI_1441 : NEW_MADINA;
}
