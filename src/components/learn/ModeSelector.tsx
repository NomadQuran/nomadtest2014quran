import React from 'react';
import { Shuffle, Layers, Volume2, ListChecks, PenLine, Mic, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation' | 'tajweed';

interface ModeSelectorProps {
  selected: GameMode;
  onChange: (mode: GameMode) => void;
}

const modes: { id: GameMode; label: string; icon: React.ReactNode; description: string }[] = [
  { id: 'mixed', label: 'Mixed', icon: <Shuffle className="w-5 h-5" />, description: 'All modes randomly' },
  { id: 'flashcard', label: 'Flashcards', icon: <Layers className="w-5 h-5" />, description: 'Classic flip cards' },
  { id: 'audio', label: 'Audio Quiz', icon: <Volume2 className="w-5 h-5" />, description: 'Listen & identify' },
  { id: 'choice', label: 'Multiple Choice', icon: <ListChecks className="w-5 h-5" />, description: 'Pick the translation' },
  { id: 'fillblank', label: 'Fill Blank', icon: <PenLine className="w-5 h-5" />, description: 'Complete the verse' },
  { id: 'recitation', label: 'Recitation', icon: <Mic className="w-5 h-5" />, description: 'Read aloud' },
  { id: 'tajweed', label: 'Tajweed', icon: <Palette className="w-5 h-5" />, description: 'Identify rules' },
];

const ModeSelector: React.FC<ModeSelectorProps> = ({ selected, onChange }) => {
  return (
    <div className="grid grid-cols-2 gap-3">
      {modes.map((mode) => (
        <button
          key={mode.id}
          onClick={() => onChange(mode.id)}
          className={cn(
            "flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left",
            selected === mode.id 
              ? "border-primary bg-primary/10" 
              : "border-border hover:border-primary/50"
          )}
        >
          <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center",
            selected === mode.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            {mode.icon}
          </div>
          <div>
            <p className="font-medium text-sm">{mode.label}</p>
            <p className="text-xs text-muted-foreground">{mode.description}</p>
          </div>
        </button>
      ))}
    </div>
  );
};

export default ModeSelector;
