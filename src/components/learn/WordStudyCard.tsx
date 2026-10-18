import { BookOpen, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { QuranWord } from '@/types/quranWords';

interface Props { word: QuranWord; revealed: boolean; onReveal: () => void; }
export default function WordStudyCard({ word, revealed, onReveal }: Props) {
  return (
    <div className="min-h-[290px] rounded-lg border border-border/60 bg-card/60 backdrop-blur-xl flex flex-col items-center justify-center px-5 py-7 text-center shadow-soft">
      <p className="text-xs text-muted-foreground mb-5">Quranic word</p>
      <p lang="ar" dir="rtl" className="font-dua text-5xl leading-loose text-foreground break-words max-w-full">{word.arabic}</p>
      <p className="text-sm text-muted-foreground mt-1">{word.transliteration}</p>
      <div className="min-h-[90px] flex flex-col justify-center items-center mt-4 w-full">
        {revealed ? <div className="animate-fade-in space-y-2"><p className="text-lg font-semibold text-foreground">{word.meaning}</p><p className="text-xs text-muted-foreground">{word.frequency.toLocaleString()} occurrences{word.root ? ` · Root: ${word.root}` : ''}</p></div> : <Button variant="secondary" onClick={onReveal}><RotateCcw className="h-4 w-4 mr-2" />Reveal meaning</Button>}
      </div>
      <p className="flex items-center gap-1 text-xs text-muted-foreground mt-3"><BookOpen className="w-3 h-3" />{word.reference[0]}:{word.reference[1]}</p>
    </div>
  );
}