import React, { useState } from 'react';
import { RotateCcw, Volume2, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { useTajweedRender } from '@/hooks/useTajweedRender';

interface FlashCardProps {
  arabicText: string;
  translation: string;
  transliteration?: string;
  surahName: string;
  surahNumber?: number;
  ayahNumber: number;
  onCorrect: () => void;
  onIncorrect: () => void;
  showTransliteration: boolean;
  useTajweed?: boolean;
}

const FlashCard: React.FC<FlashCardProps> = ({
  arabicText,
  translation,
  transliteration,
  surahName,
  surahNumber,
  ayahNumber,
  onCorrect,
  onIncorrect,
  showTransliteration,
  useTajweed = false,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const { render: renderTajweed } = useTajweedRender();

  const handleFlip = () => setIsFlipped(!isFlipped);

  return (
    <div className="w-full max-w-md mx-auto" style={{ perspective: '1000px' }}>
      <div
        className="relative w-full transition-transform duration-500 cursor-pointer"
        onClick={handleFlip}
        style={{
          transformStyle: 'preserve-3d',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* Front - Arabic */}
        <div
          className="w-full rounded-3xl p-6 shadow-card border border-border backdrop-blur-md flex flex-col min-h-[420px]"
          style={{ backfaceVisibility: 'hidden', backgroundColor: 'hsl(var(--custom-ayah-card) / 0.85)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-muted-foreground">
              {surahName} : {ayahNumber}
            </span>
            <Button variant="ghost" size="icon">
              <Volume2 className="w-5 h-5" />
            </Button>
          </div>
          
          <div className="flex-1 flex flex-col items-center justify-center gap-4 overflow-y-auto">
            {useTajweed ? (
              <p 
                className="tajweed-text text-center break-words"
                style={{ fontSize: 'clamp(1.5rem, 5vw, 1.85rem)', lineHeight: '2.8', color: 'hsl(var(--learn-quiz-arabic))' }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(arabicText), surahNumber) }}
              />
            ) : (
              <p
                className="arabic-text text-3xl leading-loose text-center"
                style={{ color: 'hsl(var(--learn-quiz-arabic))' }}
              >
                {arabicText}
              </p>
            )}
            {showTransliteration && transliteration && (
              <p className="text-sm italic text-center break-words text-muted-foreground px-2">
                {transliteration}
              </p>
            )}
          </div>
          
          <div className="text-center mt-4">
            <p className="text-sm text-muted-foreground">Tap to reveal</p>
          </div>
        </div>

        {/* Back - Translation */}
        <div
          className="absolute inset-0 bg-islamic rounded-3xl p-6 shadow-card flex flex-col min-h-[420px]"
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
          
          <div className="flex-1 flex flex-col items-center justify-center gap-4 overflow-y-auto">
            {showTransliteration && transliteration && (
              <p className="text-sm italic text-center text-white/90">
                {transliteration}
              </p>
            )}
            <p className="text-lg leading-relaxed text-center text-white">
              {translation}
            </p>
          </div>
          
          <div className="flex items-center justify-center gap-4 mt-4">
            <Button
              variant="outline"
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsFlipped(false);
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
