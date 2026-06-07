import React, { useState, useEffect } from 'react';
import { Volume2, CheckCircle, XCircle, SkipForward, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuran } from '@/context/QuranContext';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { cn } from '@/lib/utils';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { useTajweedRender } from '@/hooks/useTajweedRender';

interface RecitationTestProps {
  arabicText: string;
  surahNumber: number;
  ayahNumber: number;
  transliteration?: string;
  onCorrect: () => void;
  onIncorrect: () => void;
  onSkip: () => void;
  useTajweed?: boolean;
}

const RecitationTest: React.FC<RecitationTestProps> = ({
  arabicText,
  surahNumber,
  ayahNumber,
  transliteration,
  onCorrect,
  onIncorrect,
  onSkip,
  useTajweed = false,
}) => {
  const { showTransliteration } = useQuran();
  const { render: renderTajweed } = useTajweedRender();
  const [hasListened, setHasListened] = useState(false);
  const [showGrading, setShowGrading] = useState(false);

  const { isPlaying, isLoading, play, stop, cleanup } = useQuranAudio({
    onEnded: () => {
      setHasListened(true);
      setShowGrading(true);
    },
  });

  // Reset state when ayah changes
  useEffect(() => {
    setHasListened(false);
    setShowGrading(false);
    stop();
  }, [arabicText, ayahNumber, surahNumber, stop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const playAudio = async () => {
    await play(surahNumber, ayahNumber);
  };

  const handleCorrect = () => {
    onCorrect();
    setShowGrading(false);
    setHasListened(false);
  };

  const handleIncorrect = () => {
    onIncorrect();
    setShowGrading(false);
    setHasListened(false);
  };

  const resetTest = () => {
    setHasListened(false);
    setShowGrading(false);
    stop();
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-lg mx-auto">
      {/* Instructions */}
      <div className="w-full bg-secondary rounded-xl p-4 text-center">
        <p className="text-sm font-medium text-secondary-foreground">
          {!hasListened 
            ? "Read the verse out loud, then listen to check your recitation"
            : "Grade yourself: Did you recite it correctly?"}
        </p>
      </div>

      {/* Arabic Text Card */}
      <div
        className="w-full rounded-2xl p-6 shadow-soft border border-border backdrop-blur-md"
        style={{ backgroundColor: 'hsl(var(--custom-ayah-card) / 0.85)' }}
      >
        {useTajweed ? (
          <p 
            className="tajweed-text text-center"
            style={{ fontSize: '1.85rem', lineHeight: '2.8', color: 'hsl(var(--learn-quiz-arabic))' }}
            dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(arabicText), surahNumber) }}
          />
        ) : (
          <p
            className="arabic-text text-2xl md:text-3xl leading-loose text-center"
            style={{ color: 'hsl(var(--learn-quiz-arabic))' }}
          >
            {arabicText}
          </p>
        )}
        
        {showTransliteration && transliteration && (
          <p className="text-sm italic mt-4 text-center" style={{ color: 'hsl(var(--learn-quiz-translation))' }}>
            {transliteration}
          </p>
        )}
      </div>

      {/* Listen Button */}
      <Button
        variant={isPlaying ? "gold" : "outline"}
        size="lg"
        onClick={playAudio}
        disabled={isPlaying || isLoading}
        className={cn(
          "gap-2 min-w-[200px]",
          isPlaying && "animate-pulse"
        )}
      >
        {isLoading ? (
          <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
        ) : (
          <Volume2 className="w-5 h-5" />
        )}
        {isLoading ? "Loading..." : isPlaying ? "Playing..." : hasListened ? "Listen Again" : "Listen to Audio"}
      </Button>

      {/* Grading Buttons */}
      {showGrading && (
        <div className="flex flex-col gap-4 w-full animate-fade-in">
          <p className="text-center text-sm font-medium text-foreground">
            How did you do?
          </p>
          <div className="flex items-center justify-center gap-4">
            <Button
              size="lg"
              onClick={handleIncorrect}
              className="gap-2 flex-1 max-w-[150px] bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <XCircle className="w-5 h-5" />
              Try Again
            </Button>
            <Button
              variant="gold"
              size="lg"
              onClick={handleCorrect}
              className="gap-2 flex-1 max-w-[150px]"
            >
              <CheckCircle className="w-5 h-5" />
              Got It!
            </Button>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between w-full pt-4 border-t border-border">
        <Button
          variant="secondary"
          size="sm"
          onClick={resetTest}
          className="gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          Reset
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onSkip}
          className="gap-2"
        >
          Skip
          <SkipForward className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default RecitationTest;