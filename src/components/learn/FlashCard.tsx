import React, { useState } from 'react';
import { RotateCcw, Volume2, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FlashCardProps {
  arabicText: string;
  translation: string;
  transliteration?: string;
  surahName: string;
  ayahNumber: number;
  onCorrect: () => void;
  onIncorrect: () => void;
  showTransliteration: boolean;
}

const FlashCard: React.FC<FlashCardProps> = ({
  arabicText,
  translation,
  transliteration,
  surahName,
  ayahNumber,
  onCorrect,
  onIncorrect,
  showTransliteration,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);

  const handleFlip = () => setIsFlipped(!isFlipped);

  return (
    <div className="w-full max-w-md mx-auto perspective-1000">
      <div
        className={cn(
          "relative w-full aspect-[3/4] transition-transform duration-500 transform-style-3d cursor-pointer",
          isFlipped && "rotate-y-180"
        )}
        onClick={handleFlip}
        style={{
          transformStyle: 'preserve-3d',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* Front - Arabic */}
        <div
          className="absolute inset-0 bg-card rounded-3xl p-6 shadow-card border border-border backface-hidden flex flex-col"
          style={{ backfaceVisibility: 'hidden' }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-muted-foreground">
              {surahName} : {ayahNumber}
            </span>
            <Button variant="ghost" size="icon">
              <Volume2 className="w-5 h-5" />
            </Button>
          </div>
          
          <div className="flex-1 flex items-center justify-center">
            <p className="arabic-text text-3xl text-foreground leading-loose text-center">
              {arabicText}
            </p>
          </div>
          
          <div className="text-center">
            <p className="text-sm text-muted-foreground">Tap to reveal translation</p>
          </div>
        </div>

        {/* Back - Translation */}
        <div
          className="absolute inset-0 bg-islamic rounded-3xl p-6 shadow-card flex flex-col"
          style={{ 
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-primary-foreground/70">
              {surahName} : {ayahNumber}
            </span>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={(e) => { e.stopPropagation(); setIsFlipped(false); }}
              className="text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
            >
              <RotateCcw className="w-5 h-5" />
            </Button>
          </div>
          
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            {showTransliteration && transliteration && (
              <p className="text-sm italic text-center" style={{ color: 'hsl(var(--learn-transliteration))' }}>
                {transliteration}
              </p>
            )}
            <p className="text-lg leading-relaxed text-center" style={{ color: 'hsl(var(--learn-translation))' }}>
              {translation}
            </p>
          </div>
          
          <div className="flex items-center justify-center gap-4 mt-4">
            <Button
              variant="outline"
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsFlipped(false);
                // Delay callback until flip animation completes (500ms)
                setTimeout(() => onIncorrect(), 500);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <XCircle className="w-5 h-5 mr-2" />
              Again
            </Button>
            <Button
              variant="gold"
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsFlipped(false);
                // Delay callback until flip animation completes (500ms)
                setTimeout(() => onCorrect(), 500);
              }}
            >
              <CheckCircle className="w-5 h-5 mr-2" />
              Got it!
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlashCard;
