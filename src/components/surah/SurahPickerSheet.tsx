import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Search, Check } from 'lucide-react';
import { surahList } from '@/data/surahs';
import { cn } from '@/lib/utils';

interface SurahPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedSurah: number;
  /** Optional lower bound — useful for the End Surah picker (must be ≥ start). */
  minSurah?: number;
  onSelect: (surahNumber: number) => void;
  title?: string;
}

const SurahPickerSheet: React.FC<SurahPickerSheetProps> = ({
  open,
  onOpenChange,
  selectedSurah,
  minSurah = 1,
  onSelect,
  title = 'Select Surah',
}) => {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surahList.filter((s) => {
      if (s.number < minSurah) return false;
      if (!q) return true;
      return (
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation?.toLowerCase().includes(q) ||
        String(s.number) === q ||
        String(s.number).startsWith(q)
      );
    });
  }, [query, minSurah]);

  // Reset query and scroll to selected when reopened
  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => {
        const el = listRef.current?.querySelector<HTMLElement>(`[data-surah="${selectedSurah}"]`);
        el?.scrollIntoView({ block: 'center' });
      });
    }
  }, [open, selectedSurah]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] flex flex-col p-0">
        <SheetHeader className="px-4 pt-4 pb-2">
          <SheetTitle className="text-foreground">{title}</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              autoFocus={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or number"
              className="pl-9 bg-muted/40 border-border/50"
            />
          </div>
        </div>
        <div ref={listRef} className="flex-1 overflow-y-auto scrollbar-hide px-2 pb-4">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No surahs match "{query}"</p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((s) => {
                const isSelected = s.number === selectedSurah;
                return (
                  <li key={s.number}>
                    <button
                      type="button"
                      data-surah={s.number}
                      onClick={() => { onSelect(s.number); onOpenChange(false); }}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                        isSelected ? 'bg-primary/15' : 'hover:bg-muted/50',
                      )}
                    >
                      <span className={cn(
                        'shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold',
                        isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                      )}>
                        {s.number}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {s.englishName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {s.englishNameTranslation} • {s.numberOfAyahs} verses
                        </p>
                      </div>
                      <span className="font-arabic text-lg text-foreground/80">{s.name}</span>
                      {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default SurahPickerSheet;
