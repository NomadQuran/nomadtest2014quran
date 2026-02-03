import React from 'react';
import { X, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ModeSelector from './ModeSelector';

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';

interface QuizModeSelectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (mode: GameMode) => void;
  title: string;
  subtitle?: string;
}

const QuizModeSelectionDialog: React.FC<QuizModeSelectionDialogProps> = ({
  isOpen,
  onClose,
  onStart,
  title,
  subtitle,
}) => {
  const [selectedMode, setSelectedMode] = React.useState<GameMode>('mixed');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-end sm:items-center sm:justify-center">
      <div className="bg-background rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg p-6 pb-8 animate-slide-in-up sm:animate-scale-in">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-lg font-semibold">{title}</h3>
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
        
        <p className="text-sm text-muted-foreground mb-4">Choose your practice mode:</p>
        
        <ModeSelector selected={selectedMode} onChange={setSelectedMode} />
        
        <Button 
          variant="gold" 
          size="lg" 
          className="w-full mt-6 h-14 text-base"
          onClick={() => onStart(selectedMode)}
        >
          <Play className="w-5 h-5 mr-2" />
          Start Practice
        </Button>
      </div>
    </div>
  );
};

export default QuizModeSelectionDialog;
