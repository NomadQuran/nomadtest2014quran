import React, { useState, useEffect } from 'react';
import { Volume2, CheckCircle, XCircle, SkipForward, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuran } from '@/context/QuranContext';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { cn } from '@/lib/utils';
import { sanitizeTajweedHTML } from '@/lib/sanitize';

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
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          {!hasListened 
            ? "Read the verse out loud, then listen to check your recitation"
            : "Grade yourself: Did you recite it correctly?"}
        </p>
      </div>

      {/* Arabic Text Card */}
      <div className="w-full bg-card rounded-2xl p-6 shadow-soft border border-border">
        {useTajweed ? (
          <p 
            className="tajweed-text text-center"
            style={{ fontSize: '1.85rem', lineHeight: '2.8' }}
            dangerouslySetInnerHTML={{ __html: sanitizeTajweedHTML(arabicText) }}
          />
        ) : (
          <p className="arabic-text text-2xl md:text-3xl text-foreground leading-loose text-center">
            {arabicText}
          </p>
        )}
        
        {showTransliteration && transliteration && (
          <p className="text-sm text-muted-foreground italic mt-4 text-center">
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
              variant="outline"
              size="lg"
              onClick={handleIncorrect}
              className="gap-2 flex-1 max-w-[150px] border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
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
          variant="ghost"
          size="sm"
          onClick={resetTest}
          className="gap-2 text-muted-foreground"
        >
          <RotateCcw className="w-4 h-4" />
          Reset
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSkip}
          className="gap-2 text-muted-foreground"
        >
          Skip
          <SkipForward className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default RecitationTest;