export interface QuranWord {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  root: string;
  frequency: number;
  part: 'particles' | 'nouns' | 'verbs';
  reference: [number, number];
}
export interface QuranWordUnit { id: string; title: string; part: QuranWord['part']; words: QuranWord[]; }