import React from 'react';
import { BookText, AlignLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface WordByWordToggleProps {
  isWordByWord: boolean;
  onToggle: () => void;
  disabled?: boolean | undefined;
}

const WordByWordToggle: React.FC<WordByWordToggleProps> = ({
  isWordByWord,
  onToggle,
  disabled = false,
}) => {
  return (
    <Button
      variant={isWordByWord ? "default" : "secondary"}
      size="sm"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "gap-2 transition-all",
        isWordByWord ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
      )}
    >
      {isWordByWord ? (
        <>
          <BookText className="w-4 h-4" />
          <span className="hidden sm:inline">Word by Word</span>
          <span className="sm:hidden">WBW</span>
        </>
      ) : (
        <>
          <AlignLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Verse View</span>
          <span className="sm:hidden">Verse</span>
        </>
      )}
    </Button>
  );
};

export default WordByWordToggle;
