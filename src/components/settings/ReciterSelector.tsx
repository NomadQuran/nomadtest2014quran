import React, { useMemo } from 'react';
import { Check, Mic } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';
import { cn } from '@/lib/utils';

const ReciterSelector: React.FC = () => {
  const { reciters, selectedReciter, setSelectedReciter } = useQuran();

  const grouped = useMemo(() => {
    const groups: Record<string, typeof reciters> = {};
    reciters.forEach((r) => {
      const style = r.style || 'Other';
      if (!groups[style]) groups[style] = [];
      groups[style].push(r);
    });
    // Show Murattal first, then Mujawwad, then any others
    const order = ['Murattal', 'Mujawwad'];
    return Object.entries(groups).sort(([a], [b]) => {
      const ai = order.indexOf(a), bi = order.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [reciters]);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
        <Mic className="w-4 h-4" />
        Reciter
      </h3>
      {grouped.map(([style, list]) => (
        <div key={style} className="space-y-2">
          <p className="text-xs font-semibold text-primary uppercase tracking-wider">{style}</p>
          {list.map((reciter) => (
            <button
              key={reciter.id}
              onClick={() => setSelectedReciter(reciter)}
              className={cn(
                "w-full flex items-center justify-between p-4 rounded-xl border transition-all duration-200",
                selectedReciter.id === reciter.id
                  ? "bg-primary/10 border-primary text-foreground"
                  : "bg-card border-border hover:border-primary/50"
              )}
            >
              <div className="text-left">
                <p className="font-medium">{reciter.name}</p>
              </div>
              {selectedReciter.id === reciter.id && (
                <Check className="w-5 h-5 text-primary" />
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
};

export default ReciterSelector;
