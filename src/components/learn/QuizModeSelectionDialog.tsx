import React from 'react';
import { X, Play, Shuffle, ArrowDownUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import ModeSelector from './ModeSelector';

type GameMode = 'mixed' | 'flashcard' | 'audio' | 'choice' | 'fillblank' | 'recitation';
export type AyahOrder = 'random' | 'sequential';

const ORDER_STORAGE_KEY = 'quran-practice-ayah-order';

interface QuizModeSelectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (mode: GameMode, sessionSize?: number, order?: AyahOrder) => void;
  title: string;
  subtitle?: string | undefined;
  showSessionSlider?: boolean | undefined;
  totalAyahs?: number | undefined;
  sessionSize?: number | undefined;
  onSessionSizeChange?: ((size: number) => void) | undefined;
  showOrderToggle?: boolean | undefined;
}

const QuizModeSelectionDialog: React.FC<QuizModeSelectionDialogProps> = ({
  isOpen,
  onClose,
  onStart,
  title,
  subtitle,
  showSessionSlider = false,
  totalAyahs = 0,
  sessionSize = 5,
  onSessionSizeChange,
  showOrderToggle = false,
}) => {
  const [selectedMode, setSelectedMode] = React.useState<GameMode>('mixed');
  const [order, setOrder] = React.useState<AyahOrder>(() =>
    (localStorage.getItem(ORDER_STORAGE_KEY) as AyahOrder) === 'sequential' ? 'sequential' : 'random'
  );

  const selectOrder = (value: AyahOrder) => {
    setOrder(value);
    localStorage.setItem(ORDER_STORAGE_KEY, value);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 z-[60] flex items-end sm:items-center sm:justify-center">
      <div className="bg-card/70 backdrop-blur-2xl border border-border/40 rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg p-6 pb-8 shadow-2xl animate-slide-in-up sm:animate-scale-in">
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

        {showSessionSlider && totalAyahs > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Ayahs per session</label>
              <span className="text-sm font-bold text-primary">
                {sessionSize >= totalAyahs ? 'All' : sessionSize}
              </span>
            </div>
            <Slider
              value={[sessionSize]}
              onValueChange={([v]) => onSessionSizeChange?.(v!)}
              min={5}
              max={Math.max(totalAyahs, 5)}
              step={5}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>5</span>
              <span>{totalAyahs} total</span>
            </div>
          </div>
        )}

        {showOrderToggle && (
          <div className="mt-5 space-y-2">
            <label className="text-sm font-medium">Ayah order</label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'random' as AyahOrder, label: 'Random', icon: Shuffle },
                { value: 'sequential' as AyahOrder, label: 'In order', icon: ArrowDownUp },
              ]).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => selectOrder(value)}
                  className={`flex items-center justify-center gap-2 h-12 rounded-2xl border text-sm font-medium transition-colors ${
                    order === value
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border/50 bg-muted/30 text-muted-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <Button 
          variant="gold" 
          size="lg" 
          className="w-full mt-6 h-14 text-base"
          onClick={() => onStart(selectedMode, showSessionSlider ? sessionSize : undefined, order)}
        >
          <Play className="w-5 h-5 mr-2" />
          Start Practice
        </Button>
      </div>
    </div>
  );
};

export default QuizModeSelectionDialog;
