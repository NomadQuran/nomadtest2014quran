import React, { useState, useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { WordData } from '@/hooks/useWordByWord';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface WordByWordViewProps {
  words: WordData[];
  showTranslation?: boolean | undefined;
  showTransliteration?: boolean | undefined;
}

const WordByWordView: React.FC<WordByWordViewProps> = ({
  words,
  showTranslation = true,
  showTransliteration = true,
}) => {
  const [playingWordId, setPlayingWordId] = useState<number | null>(null);
  const [selectedWordId, setSelectedWordId] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);
  const playWordAudio = async (word: WordData) => {
    if (!word.audioUrl) return;

    triggerHaptic('light');

    // Stop current audio if playing
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setPlayingWordId(word.id);

    try {
      const audio = new Audio(word.audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        setPlayingWordId(null);
        audioRef.current = null;
      };

      audio.onerror = () => {
        setPlayingWordId(null);
        audioRef.current = null;
      };

      await audio.play();
    } catch (err) {
      console.error('Failed to play word audio:', err);
      setPlayingWordId(null);
    }
  };

  const handleWordClick = (word: WordData) => {
    triggerHaptic('light');
    setSelectedWordId(selectedWordId === word.id ? null : word.id);
  };

  return (
    <div className="flex flex-wrap gap-3 justify-center py-4" dir="rtl">
      {words.map((word) => {
        const isPlaying = playingWordId === word.id;
        const isSelected = selectedWordId === word.id;

        return (
          <div
            key={word.id}
            className={cn(
              "flex flex-col items-center p-3 rounded-xl transition-all duration-200 cursor-pointer min-w-[80px]",
              "border hover:border-primary/50 hover:bg-primary/5",
              isSelected 
                ? "border-primary bg-primary/10 shadow-md" 
                : "border-border/50 bg-card/50",
              isPlaying && "ring-2 ring-primary/50 animate-pulse"
            )}
            onClick={() => handleWordClick(word)}
          >
            {/* Arabic Word */}
            <span 
              className={cn(
                "arabic-text text-xl mb-2 text-foreground transition-colors",
                isSelected && "text-primary"
              )}
            >
              {word.text}
            </span>

            {/* Transliteration */}
            {showTransliteration && word.transliteration && (
              <span className="text-xs text-primary/70 italic mb-1 text-center" dir="ltr">
                {word.transliteration}
              </span>
            )}

            {/* Translation */}
            {showTranslation && word.translation && (
              <span className="text-xs text-muted-foreground text-center leading-tight" dir="ltr">
                {word.translation}
              </span>
            )}

            {/* Audio button - only show on selected word with audio */}
            {isSelected && word.audioUrl && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playWordAudio(word);
                }}
                className={cn(
                  "mt-2 p-1.5 rounded-full transition-colors",
                  isPlaying 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-primary/10 text-primary hover:bg-primary/20"
                )}
                disabled={isPlaying}
              >
                <Volume2 className={cn("w-4 h-4", isPlaying && "animate-pulse")} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default WordByWordView;
