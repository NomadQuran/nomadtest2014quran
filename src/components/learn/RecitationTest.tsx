import React, { useState, useEffect } from 'react';
import { Volume2, CheckCircle, XCircle, SkipForward, RotateCcw, Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AyahRecorder from './AyahRecorder';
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
  const [hasRecorded, setHasRecorded] = useState(false);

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
    setHasRecorded(false);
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
    setHasRecorded(false);
    stop();
  };

  const step: 'record' | 'listen' | 'grade' = showGrading ? 'grade' : hasRecorded ? 'listen' : 'record';

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-lg mx-auto">
      {/* Instructions */}
      <div className="w-full rounded-xl p-4 text-center" style={{ backgroundColor: 'hsl(var(--learn-studio-rec-instr-bg) / var(--learn-studio-rec-instr-bg-a, 1))' }}>
        <p className="text-sm font-medium" style={{ color: 'hsl(var(--learn-studio-rec-instr-text) / var(--learn-studio-rec-instr-text-a, 1))' }}>
          {step === 'record'
            ? "Step 1: Record yourself reciting this verse"
            : step === 'listen'
            ? "Step 2: Listen to the reciter and compare with your recording"
            : "Step 3: Grade yourself — did you recite it correctly?"}
        </p>
      </div>

      {/* Arabic Text Card */}
      <div
        data-opc="learn-recitation"
        className="w-full rounded-2xl p-6 shadow-soft border backdrop-blur-md"
        style={{ backgroundColor: 'hsl(var(--learn-studio-rec-bg) / calc(calc(0.95 * var(--opacity-learn-recitation, 1)) * var(--learn-studio-rec-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-rec-border) / calc(calc(0.6 * var(--opacity-learn-recitation, 1)) * var(--learn-studio-rec-border-a, 1)))' }}
      >
        {useTajweed ? (
          <p 
            className="tajweed-text text-center"
            style={{ fontSize: '1.85rem', lineHeight: '2.8', color: 'hsl(var(--learn-studio-rec-arabic) / var(--learn-studio-rec-arabic-a, 1))' }}
            dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(arabicText), surahNumber) }}
          />
        ) : (
          <p
            className="arabic-text text-2xl md:text-3xl leading-loose text-center"
            style={{ color: 'hsl(var(--learn-studio-rec-arabic) / var(--learn-studio-rec-arabic-a, 1))' }}
          >
            {arabicText}
          </p>
        )}
        
        {showTransliteration && transliteration && (
          <p className="text-sm italic mt-4 text-center" style={{ color: 'hsl(var(--learn-studio-rec-transliteration) / var(--learn-studio-rec-transliteration-a, 1))' }}>
            {transliteration}
          </p>
        )}
      </div>

      {/* Step 1: Record yourself */}
      <div className="w-full animate-fade-in">
        <AyahRecorder
          surahNumber={surahNumber}
          ayahNumber={ayahNumber}
          onClose={() => {}}
          hideHearReciter
          onRecorded={() => setHasRecorded(true)}
        />
      </div>

      {/* Step 2: Listen & compare — unlocked after recording */}
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="outline"
          size="lg"
          onClick={playAudio}
          disabled={!hasRecorded || isPlaying || isLoading}
          className={cn("gap-2 min-w-[200px] border-transparent", isPlaying && "animate-pulse", !hasRecorded && "opacity-50")}
          style={{ backgroundColor: 'hsl(var(--learn-studio-rec-listen-bg) / var(--learn-studio-rec-listen-bg-a, 1))', color: 'hsl(var(--learn-studio-rec-listen-text) / var(--learn-studio-rec-listen-text-a, 1))' }}
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <Volume2 className="w-5 h-5" />
          )}
          {isLoading ? "Loading..." : isPlaying ? "Playing..." : hasListened ? "Listen Again" : "Listen to Audio"}
        </Button>
        {!hasRecorded && (
          <p className="text-[11px] text-muted-foreground">Record your recitation first to unlock listening</p>
        )}
      </div>

      {/* Grading Buttons */}
      {showGrading && (
        <div className="flex flex-col gap-4 w-full animate-fade-in">
          <p className="text-center text-sm font-medium text-foreground">
            How did you do?
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={handleIncorrect}
              className="inline-flex items-center justify-center gap-2 flex-1 max-w-[150px] px-4 py-3 rounded-md text-base font-medium text-white"
              style={{ backgroundColor: 'hsl(var(--learn-studio-rec-again-bg) / var(--learn-studio-rec-again-bg-a, 1))' }}
            >
              <XCircle className="w-5 h-5" />
              Try Again
            </button>
            <button
              onClick={handleCorrect}
              className="inline-flex items-center justify-center gap-2 flex-1 max-w-[150px] px-4 py-3 rounded-md text-base font-medium"
              style={{ backgroundColor: 'hsl(var(--learn-studio-rec-gotit-bg) / var(--learn-studio-rec-gotit-bg-a, 1))', color: 'hsl(var(--learn-studio-rec-listen-text) / var(--learn-studio-rec-listen-text-a, 1))' }}
            >
              <CheckCircle className="w-5 h-5" />
              Got It!
            </button>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between w-full pt-4 border-t border-border" style={{ color: 'hsl(var(--learn-studio-rec-footer) / var(--learn-studio-rec-footer-a, 1))' }}>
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