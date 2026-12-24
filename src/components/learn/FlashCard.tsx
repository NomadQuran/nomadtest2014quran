import React, { useState } from 'react';
import { RotateCcw, Volume2, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { useTajweedRender } from '@/hooks/useTajweedRender';

interface FlashCardProps {
  arabicText: string;
  translation: string;
  transliteration?: string | undefined;
  surahName: string;
  surahNumber?: number | undefined;
  ayahNumber: number;
  onCorrect: () => void;
  onIncorrect: () => void;
  showTransliteration: boolean;
  useTajweed?: boolean | undefined;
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
          data-opc="learn-flash-front"
          className="w-full rounded-3xl p-6 shadow-card border border-border backdrop-blur-md flex flex-col min-h-[420px]"
          style={{ backfaceVisibility: 'hidden', backgroundColor: 'hsl(var(--learn-studio-ff-bg) / calc(calc(0.95 * var(--opacity-learn-flash-front, 1)) * var(--learn-studio-ff-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-ff-border) / calc(calc(0.6 * var(--opacity-learn-flash-front, 1)) * var(--learn-studio-ff-border-a, 1)))' }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm" style={{ color: 'hsl(var(--learn-studio-ff-header) / var(--learn-studio-ff-header-a, 1))' }}>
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
                style={{ fontSize: 'clamp(1.5rem, 5vw, 1.85rem)', lineHeight: '2.8', color: 'hsl(var(--learn-studio-ff-arabic) / var(--learn-studio-ff-arabic-a, 1))' }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(arabicText), surahNumber) }}
              />
            ) : (
              <p
                className="arabic-text text-3xl leading-loose text-center"
                style={{ color: 'hsl(var(--learn-studio-ff-arabic) / var(--learn-studio-ff-arabic-a, 1))' }}
              >
                {arabicText}
              </p>
            )}
            {showTransliteration && transliteration && (
              <p className="text-sm italic text-center break-words px-2" style={{ color: 'hsl(var(--learn-studio-ff-transliteration) / var(--learn-studio-ff-transliteration-a, 1))' }}>
                {transliteration}
              </p>
            )}
          </div>
          
          <div className="text-center mt-4">
            <p className="text-sm" style={{ color: 'hsl(var(--learn-studio-ff-hint) / var(--learn-studio-ff-hint-a, 1))' }}>Tap to reveal</p>
          </div>
        </div>

        {/* Back - Translation */}
        <div
          data-opc="learn-flash-back"
          className="absolute inset-0 rounded-3xl p-6 shadow-card flex flex-col min-h-[420px]"
          style={{ 
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            backgroundColor: 'hsl(var(--learn-studio-fb-bg) / calc(calc(1 * var(--opacity-learn-flash-back, 1)) * var(--learn-studio-fb-bg-a, 1)))',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm" style={{ color: 'hsl(var(--learn-studio-fb-header) / var(--learn-studio-fb-header-a, 1))' }}>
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
              <p className="text-sm italic text-center" style={{ color: 'hsl(var(--learn-studio-fb-transliteration) / var(--learn-studio-fb-transliteration-a, 1))' }}>
                {transliteration}
              </p>
            )}
            <p className="text-lg leading-relaxed text-center" style={{ color: 'hsl(var(--learn-studio-fb-translation) / var(--learn-studio-fb-translation-a, 1))' }}>
              {translation}
            </p>
          </div>
          
          <div className="flex items-center justify-center gap-4 mt-4">
            <button
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsFlipped(false);
                setTimeout(() => onIncorrect(), 500);
              }}
              className="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium transition-colors"
              style={{ backgroundColor: 'hsl(var(--learn-studio-fb-again-bg) / var(--learn-studio-fb-again-bg-a, 1))', color: 'hsl(var(--learn-studio-fb-again-text) / var(--learn-studio-fb-again-text-a, 1))' }}
            >
              <XCircle className="w-5 h-5 mr-2" />
              Again
            </button>
            <button
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsFlipped(false);
                setTimeout(() => onCorrect(), 500);
              }}
              className="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium transition-colors"
              style={{ backgroundColor: 'hsl(var(--learn-studio-fb-gotit-bg) / var(--learn-studio-fb-gotit-bg-a, 1))', color: 'hsl(var(--learn-studio-fb-gotit-text) / var(--learn-studio-fb-gotit-text-a, 1))' }}
            >
              <CheckCircle className="w-5 h-5 mr-2" />
              Got it!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlashCard;
