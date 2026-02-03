import React from 'react';
import { Check, Mic } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';
import { cn } from '@/lib/utils';

const ReciterSelector: React.FC = () => {
  const { reciters, selectedReciter, setSelectedReciter } = useQuran();

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
        <Mic className="w-4 h-4" />
        Reciter
      </h3>
      <div className="space-y-2">
        {reciters.map((reciter) => (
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
              {reciter.style && (
                <p className="text-sm text-muted-foreground">{reciter.style}</p>
              )}
            </div>
            {selectedReciter.id === reciter.id && (
              <Check className="w-5 h-5 text-primary" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ReciterSelector;
