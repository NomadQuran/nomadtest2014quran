import raw from './quranWords.generated.json';
import type { QuranWord, QuranWordUnit } from '@/types/quranWords';

export const quranWords: QuranWord[] = raw as QuranWord[];

const PARTS: { part: QuranWord['part']; label: string; units: number }[] = [
  { part: 'particles', label: 'Particles & pronouns', units: 5 },
  { part: 'nouns', label: 'Common nouns', units: 7 },
  { part: 'verbs', label: 'Verbs', units: 6 },
];

export const quranWordUnits: QuranWordUnit[] = PARTS.flatMap(({ part, label, units }) => {
  const words = quranWords.filter(w => w.part === part);
  if (!words.length) return [];
  const size = Math.ceil(words.length / units);
  const out: QuranWordUnit[] = [];
  for (let i = 0; i < words.length; i += size) {
    out.push({ id: `${part}-${out.length + 1}`, title: `${label} ${out.length + 1}`, part, words: words.slice(i, i + size) });
  }
  return out;
});
