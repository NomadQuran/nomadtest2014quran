import React, { useState, useEffect } from 'react';
import { Volume2, Check, X, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useQuran } from '@/context/QuranContext';
import { useQuranAudio } from '@/hooks/useQuranAudio';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { useTajweedRender } from '@/hooks/useTajweedRender';
import VoiceRecall, { VoiceResultPanel, type VoiceResult } from './VoiceRecall';

type QuizMode = 'flashcard' | 'audio' | 'fillblank' | 'choice';

export interface QuizChoice {
  text: string;
  surahNumber?: number | undefined;
  ayahNumber?: number | undefined;
  isTajweed?: boolean | undefined;
  transliteration?: string | undefined;
}

export type QuizChoiceValue = string | QuizChoice;

const getChoiceText = (choice: QuizChoiceValue): string =>
  typeof choice === 'string' ? choice : choice.text;

const getChoiceSurahNumber = (choice: QuizChoiceValue, fallback: number): number =>
  typeof choice === 'string' ? fallback : choice.surahNumber ?? fallback;

const getChoiceIsTajweed = (choice: QuizChoiceValue, text: string, useTajweed: boolean): boolean =>
  typeof choice === 'string' ? useTajweed && text.includes('qcf-word') : !!choice.isTajweed;

interface QuizCardProps {
  mode: QuizMode;
  arabicText: string;
  translation: string;
  transliteration?: string | undefined;
  surahName: string;
  surahNumber: number;
  ayahNumber: number;
  choices?: QuizChoiceValue[] | undefined;
  correctChoice?: number | undefined;
  hiddenWord?: string | undefined;
  onCorrect: () => void;
  onIncorrect: () => void;
  showTransliteration: boolean;
  useTajweed?: boolean | undefined;
}

const QuizCard: React.FC<QuizCardProps> = ({
  mode,
  arabicText,
  translation,
  transliteration,
  surahName,
  surahNumber,
  ayahNumber,
  choices = [],
  correctChoice = 0,
  hiddenWord,
  onCorrect,
  onIncorrect,
  showTransliteration,
  useTajweed = false,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [voiceResult, setVoiceResult] = useState<VoiceResult | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const { render: renderTajweed } = useTajweedRender();
  
  // Store displayed content to prevent it changing mid-animation
  const [displayedContent, setDisplayedContent] = useState({
    arabicText,
    translation,
    transliteration,
    surahName,
    ayahNumber,
  });

  const { isPlaying, isLoading, play, stop } = useQuranAudio();

  useEffect(() => {
    // Only update displayed content when NOT transitioning
    if (!isTransitioning) {
      setDisplayedContent({
        arabicText,
        translation,
        transliteration,
        surahName,
        ayahNumber,
      });
      // Reset state when card changes
      setIsFlipped(false);
      setSelectedChoice(null);
      setShowResult(false);
      setShowHint(false);
      stop();
    }
  }, [arabicText, ayahNumber, translation, transliteration, surahName, isTransitioning, stop]);

  const playAudio = async () => {
    await play(surahNumber, ayahNumber);
  };

  const handleChoice = (index: number) => {
    if (showResult) return;
    setSelectedChoice(index);
    setShowResult(true);
    
    // Capture correctChoice at click time to detect stale closures
    const capturedCorrectChoice = correctChoice;
      console.log(`[QuizCard] handleChoice: selected=${index}, correctChoice=${capturedCorrectChoice}, mode=${mode}, choices=${JSON.stringify(choices?.map(c => getChoiceText(c).slice(0,30)))}`);
    
    setTimeout(() => {
      const isRight = index === capturedCorrectChoice;
      console.log(`[QuizCard] setTimeout fired: selected=${index}, capturedCorrect=${capturedCorrectChoice}, currentPropCorrect=${correctChoice}, isRight=${isRight}`);
      if (isRight) {
        onCorrect();
      } else {
        onIncorrect();
      }
    }, 1000);
  };

  const handleFlashcardAnswer = (correct: boolean) => {
    setIsTransitioning(true);
    setIsFlipped(false);
    // Delay callback until flip animation completes (500ms) to prevent showing new answer before flip
    setTimeout(() => {
      if (correct) {
        onCorrect();
      } else {
        onIncorrect();
      }
      // Allow content updates after callback
      setTimeout(() => setIsTransitioning(false), 50);
    }, 500);
  };

  // Flashcard Mode
  if (mode === 'flashcard') {
    return (
      <div className="w-full max-w-md mx-auto" style={{ perspective: '1000px' }}>
        <div
          className={cn(
            "relative grid w-full cursor-pointer transition-transform duration-500"
          )}
          onClick={() => !isFlipped && setIsFlipped(true)}
          style={{
            transformStyle: 'preserve-3d',
            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* Front */}
          <div
            className="col-start-1 row-start-1 w-full min-h-[420px] rounded-3xl p-5 sm:p-6 shadow-card border border-border backdrop-blur-md flex flex-col"
            style={{ backfaceVisibility: 'hidden', backgroundColor: 'hsl(var(--learn-studio-ff-bg) / calc(0.95 * var(--learn-studio-ff-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-ff-border) / calc(0.6 * var(--learn-studio-ff-border-a, 1)))' }}
          >
          <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
              <span className="text-sm" style={{ color: 'hsl(var(--learn-studio-ff-header) / var(--learn-studio-ff-header-a, 1))' }}>{displayedContent.surahName} : {displayedContent.ayahNumber}</span>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={(e) => { e.stopPropagation(); playAudio(); }}
                disabled={isLoading}
                className={cn(isPlaying && "text-primary")}
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Volume2 className={cn("w-5 h-5", isPlaying && "animate-pulse")} />
                )}
              </Button>
            </div>
            
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-4 px-1">
              {useTajweed ? (
                <p 
                  className="tajweed-text text-center break-words"
                  style={{ fontSize: 'clamp(1.5rem, 5vw, 1.85rem)', lineHeight: '2.4', color: 'hsl(var(--learn-studio-ff-arabic) / var(--learn-studio-ff-arabic-a, 1))' }}
                  dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(displayedContent.arabicText), surahNumber) }}
                />
              ) : (
                <p
                  className="arabic-text text-[clamp(1.7rem,6vw,2rem)] leading-[2.35] text-center break-words"
                  style={{ color: 'hsl(var(--learn-studio-ff-arabic) / var(--learn-studio-ff-arabic-a, 1))' }}
                >
                  {displayedContent.arabicText}
                </p>
              )}
              {showTransliteration && displayedContent.transliteration && (
                <p className="text-sm italic text-center break-words px-2" style={{ color: 'hsl(var(--learn-studio-ff-transliteration) / var(--learn-studio-ff-transliteration-a, 1))' }}>
                  {displayedContent.transliteration}
                </p>
              )}
            </div>
            
            <VoiceRecall
              className="mt-3 shrink-0"
              references={[displayedContent.translation]}
              onResult={(r) => { setVoiceResult(r); setIsFlipped(true); }}
            />
            <p className="text-center text-sm mt-2 shrink-0" style={{ color: 'hsl(var(--learn-studio-ff-hint) / var(--learn-studio-ff-hint-a, 1))' }}>Tap to reveal</p>
          </div>

          {/* Back */}
          <div
            className="col-start-1 row-start-1 w-full min-h-[420px] rounded-3xl p-5 sm:p-6 shadow-card flex flex-col"
            style={{ 
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              backgroundColor: 'hsl(var(--learn-studio-fb-bg) / var(--learn-studio-fb-bg-a, 1))',
            }}
          >
            <span className="text-sm mb-4 shrink-0" style={{ color: 'hsl(var(--learn-studio-fb-header) / var(--learn-studio-fb-header-a, 1))' }}>{displayedContent.surahName} : {displayedContent.ayahNumber}</span>
            
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-4 px-1">
              {showTransliteration && displayedContent.transliteration && (
                <p className="text-sm italic text-center break-words" style={{ color: 'hsl(var(--learn-studio-fb-transliteration) / var(--learn-studio-fb-transliteration-a, 1))' }}>{displayedContent.transliteration}</p>
              )}
              <p className="text-base sm:text-lg leading-relaxed text-center break-words" style={{ color: 'hsl(var(--learn-studio-fb-translation) / var(--learn-studio-fb-translation-a, 1))' }}>{displayedContent.translation}</p>
            </div>
            
            {voiceResult && (
              <VoiceResultPanel
                result={voiceResult}
                onAccept={() => { setVoiceResult(null); handleFlashcardAnswer(true); }}
              />
            )}
            <div className="flex items-center justify-center gap-4 mt-4 shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setVoiceResult(null); handleFlashcardAnswer(false); }}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium transition-colors"
                style={{ backgroundColor: 'hsl(var(--learn-studio-fb-again-bg) / var(--learn-studio-fb-again-bg-a, 1))', color: 'hsl(var(--learn-studio-fb-again-text) / var(--learn-studio-fb-again-text-a, 1))' }}
              >
                <X className="w-5 h-5 mr-2" />
                Again
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setVoiceResult(null); handleFlashcardAnswer(true); }}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium transition-colors"
                style={{ backgroundColor: 'hsl(var(--learn-studio-fb-gotit-bg) / var(--learn-studio-fb-gotit-bg-a, 1))', color: 'hsl(var(--learn-studio-fb-gotit-text) / var(--learn-studio-fb-gotit-text-a, 1))' }}
              >
                <Check className="w-5 h-5 mr-2" />
                Got it!
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Audio Quiz Mode
  if (mode === 'audio') {
    return (
      <div
        data-opc="learn-quiz"
        className="w-full max-w-md mx-auto rounded-3xl p-5 sm:p-7 shadow-card border backdrop-blur-md flex flex-col"
        style={{ backgroundColor: 'hsl(var(--learn-studio-quiz-bg) / calc(calc(0.95 * var(--opacity-learn-quiz, 1)) * var(--learn-studio-quiz-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-quiz-border) / calc(calc(0.6 * var(--opacity-learn-quiz, 1)) * var(--learn-studio-quiz-border-a, 1)))' }}
      >
        {/* Hero: prompt + play button */}
        <div className="flex flex-col items-center text-center mb-4">
          <p className="text-xs uppercase tracking-[0.18em] mb-1" style={{ color: 'hsl(var(--learn-studio-quiz-header) / var(--learn-studio-quiz-header-a, 1))' }}>
            Audio Quiz
          </p>
          <p className="text-base font-medium mb-4" style={{ color: 'hsl(var(--learn-studio-quiz-prompt) / var(--learn-studio-quiz-prompt-a, 1))' }}>
            Listen and pick the matching ayah
          </p>
          <button
            onClick={playAudio}
            disabled={isLoading}
            aria-label={isPlaying ? 'Stop audio' : 'Play audio'}
            className={cn(
              "relative w-24 h-24 rounded-full flex items-center justify-center transition-transform active:scale-95 shadow-lg",
              "hover:brightness-110 disabled:opacity-70"
            )}
            style={{ backgroundColor: 'hsl(var(--learn-studio-quiz-play-bg) / var(--learn-studio-quiz-play-bg-a, 1))', color: 'hsl(var(--learn-studio-quiz-play-icon) / var(--learn-studio-quiz-play-icon-a, 1))' }}
          >
            {isPlaying && (
              <span className="absolute inset-0 rounded-full bg-gold/40 animate-ping" />
            )}
            {isLoading ? (
              <div className="w-10 h-10 border-4 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Volume2 className={cn("w-12 h-12 relative", isPlaying && "animate-pulse")} />
            )}
          </button>
          <p className="text-xs mt-3" style={{ color: 'hsl(var(--learn-studio-quiz-prompt) / var(--learn-studio-quiz-prompt-a, 1))' }}>
            Tap to {isPlaying ? 'stop' : 'play'} • Replay anytime
          </p>
        </div>

        {/* Choice list */}
        <div className="flex flex-col gap-3">
          {choices.map((choice, index) => {
            const choiceText = getChoiceText(choice);
            const choiceSurahNumber = getChoiceSurahNumber(choice, surahNumber);
            const isTajweedChoice = getChoiceIsTajweed(choice, choiceText, useTajweed);
            const isCorrect = showResult && index === correctChoice;
            const isWrong = showResult && index === selectedChoice && index !== correctChoice;
            return (
              <button
                key={index}
                onClick={() => handleChoice(index)}
                disabled={showResult}
                className={cn(
                  "w-full px-4 py-4 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-2 min-h-[68px]",
                  isCorrect && "border-primary",
                  isWrong && "border-destructive",
                  !showResult && "border-border/60 hover:border-primary/60 active:scale-[0.99]",
                  showResult && !isCorrect && !isWrong && "border-border opacity-60",
                )}
                style={{
                  backgroundColor: isCorrect
                    ? 'hsl(var(--primary) / 0.18)'
                    : isWrong
                    ? 'hsl(var(--destructive) / 0.18)'
                    : 'hsl(var(--learn-studio-quiz-choice-bg) / calc(0.95 * var(--learn-studio-quiz-choice-bg-a, 1)))',
                }}
              >
                {isTajweedChoice ? (
                  <p
                    className="tajweed-text text-center w-full break-words"
                    style={{
                      fontSize: 'clamp(1.45rem, 5.5vw, 1.85rem)',
                      lineHeight: '2.4',
                      color: 'hsl(var(--learn-studio-quiz-arabic) / var(--learn-studio-quiz-arabic-a, 1))',
                    }}
                    dir="rtl"
                    dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(choiceText), choiceSurahNumber) }}
                  />
                ) : (
                  <p
                    className="arabic-text text-center w-full break-words"
                    style={{
                      fontSize: 'clamp(1.45rem, 5.5vw, 1.85rem)',
                      lineHeight: '2.2',
                      color: 'hsl(var(--learn-studio-quiz-arabic) / var(--learn-studio-quiz-arabic-a, 1))',
                    }}
                    dir="rtl"
                  >
                    {choiceText}
                  </p>
                )}
                {showTransliteration && typeof choice !== 'string' && choice.transliteration && (
                  <p className="text-xs italic text-center break-words px-2" style={{ color: 'hsl(var(--learn-studio-quiz-transliteration) / var(--learn-studio-quiz-transliteration-a, 1))' }}>
                    {choice.transliteration}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Hint */}
        {!showResult && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowHint(true)}
            className="w-full mt-5"
            style={{ color: 'hsl(var(--learn-studio-quiz-hint) / var(--learn-studio-quiz-hint-a, 1))' }}
          >
            <Lightbulb className="w-4 h-4 mr-2" />
            {showHint ? 'Hint shown' : 'Show Hint'}
          </Button>
        )}
        {showHint && (
          <p
            className="text-center mt-3 italic"
            style={{ fontSize: '0.95rem', color: 'hsl(var(--learn-studio-quiz-hint) / var(--learn-studio-quiz-hint-a, 1))' }}
            dir="rtl"
          >
            {arabicText.replace(/<[^>]*>/g, '').split(' ')[0]}…
          </p>
        )}
      </div>
    );
  }

  // Multiple Choice Mode
  if (mode === 'choice') {
    return (
      <div
        data-opc="learn-quiz"
        className="w-full max-w-md mx-auto rounded-3xl p-4 sm:p-5 shadow-card border backdrop-blur-md flex flex-col"
        style={{ backgroundColor: 'hsl(var(--learn-studio-quiz-bg) / calc(calc(0.95 * var(--opacity-learn-quiz, 1)) * var(--learn-studio-quiz-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-quiz-border) / calc(calc(0.6 * var(--opacity-learn-quiz, 1)) * var(--learn-studio-quiz-border-a, 1)))' }}
      >
        <div className="text-center">
          <span className="text-xs uppercase tracking-[0.14em]" style={{ color: 'hsl(var(--learn-studio-quiz-header) / var(--learn-studio-quiz-header-a, 1))' }}>{surahName} : {ayahNumber}</span>
          <div className="mt-3 max-h-[34vh] overflow-y-auto scrollbar-none px-1">
            {useTajweed ? (
              <p
                className="tajweed-text text-center break-words"
                style={{ fontSize: 'clamp(1.25rem, 4.6vw, 1.55rem)', lineHeight: '2.3', color: 'hsl(var(--learn-studio-quiz-arabic) / var(--learn-studio-quiz-arabic-a, 1))' }}
                dir="rtl"
                dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(arabicText), surahNumber) }}
              />
            ) : (
              <p
                className="arabic-text text-center break-words"
                style={{ fontSize: 'clamp(1.35rem, 5vw, 1.7rem)', lineHeight: '2.2', color: 'hsl(var(--learn-studio-quiz-arabic) / var(--learn-studio-quiz-arabic-a, 1))' }}
                dir="rtl"
              >
                {arabicText}
              </p>
            )}
            {showTransliteration && transliteration && (
              <p className="text-xs italic text-center break-words text-muted-foreground mt-2 px-2">
                {transliteration}
              </p>
            )}
          </div>
          <p className="text-xs mt-3 mb-3" style={{ color: 'hsl(var(--learn-studio-quiz-prompt) / var(--learn-studio-quiz-prompt-a, 1))' }}>Select the correct translation:</p>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {choices.map((choice, index) => (
            <button
              key={index}
              onClick={() => handleChoice(index)}
              disabled={showResult}
              className={cn(
                "px-4 py-3 rounded-xl border-2 text-left transition-all text-sm leading-snug",
                showResult && index === correctChoice && "border-primary bg-primary/10",
                showResult && index === selectedChoice && index !== correctChoice && "border-destructive bg-destructive/10",
                showResult && index !== correctChoice && index !== selectedChoice && "opacity-60",
                !showResult && "border-border hover:border-primary/50 active:scale-[0.99]"
              )}
              style={{ color: 'hsl(var(--learn-studio-quiz-choice-text) / var(--learn-studio-quiz-choice-text-a, 1))', backgroundColor: 'hsl(var(--learn-studio-quiz-choice-bg) / calc(0.5 * var(--learn-studio-quiz-choice-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-quiz-choice-border) / calc(0.6 * var(--learn-studio-quiz-choice-border-a, 1)))' }}
            >
              {getChoiceText(choice)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Fill in the Blank Mode
  const createFillInBlankDisplay = () => {
    if (useTajweed) {
      const plainWords = arabicText.replace(/<[^>]*>/g, '').split(' ').filter(w => w.trim());
      if (plainWords.length <= 2) return '______';
      
      const wordToHide = plainWords[plainWords.length - 2];
      const escapedWord = wordToHide!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const charPattern = escapedWord.split('').join('(?:<[^>]*>)*');
      const regex = new RegExp(`(${charPattern})(?=(?:<[^>]*>)*\\s|(?:<[^>]*>)*$)`, 'g');
      
      let lastMatch: { index: number; length: number } | null = null;
      let match;
      while ((match = regex.exec(arabicText)) !== null) {
        lastMatch = { index: match.index, length: match[0].length };
      }
      
      if (lastMatch) {
        return arabicText.substring(0, lastMatch.index) + '______' + arabicText.substring(lastMatch.index + lastMatch.length);
      }
      return arabicText;
    } else {
      const words = arabicText.split(' ').filter(w => w.trim());
      return words.length > 1 ? [...words.slice(0, -1), '______'].join(' ') : '______';
    }
  };

  const displayText = createFillInBlankDisplay();
  
  return (
    <div
      data-opc="learn-fill"
      className="w-full max-w-md mx-auto rounded-3xl p-6 shadow-card border backdrop-blur-md"
      style={{ backgroundColor: 'hsl(var(--learn-studio-fill-bg) / calc(calc(0.95 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-bg-a, 1)))', borderColor: 'hsl(var(--learn-studio-fill-border) / calc(calc(0.6 * var(--opacity-learn-fill, 1)) * var(--learn-studio-fill-border-a, 1)))' }}
    >
      <span className="text-sm" style={{ color: 'hsl(var(--learn-studio-fill-header) / var(--learn-studio-fill-header-a, 1))' }}>{surahName} : {ayahNumber}</span>
      
      <div className="my-6">
        <p className="text-center mb-4" style={{ color: 'hsl(var(--learn-studio-fill-prompt) / var(--learn-studio-fill-prompt-a, 1))' }}>Complete the verse:</p>
        {useTajweed ? (
          <p 
            className="tajweed-text leading-loose text-center"
            style={{ fontSize: '1.5rem', lineHeight: '2.5', color: 'hsl(var(--learn-studio-fill-word-text) / var(--learn-studio-fill-word-text-a, 1))' }}
            dir="rtl"
            dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(displayText), surahNumber) }}
          />
        ) : (
          <p className="arabic-text text-2xl leading-loose text-center" dir="rtl" style={{ color: 'hsl(var(--learn-studio-fill-word-text) / var(--learn-studio-fill-word-text-a, 1))' }}>
            {displayText}
          </p>
        )}
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        {choices.map((choice, index) => {
          const cleanChoice = getChoiceText(choice).replace(/<[^>]*>/g, '');
          return (
            <button
              key={index}
              onClick={() => handleChoice(index)}
              disabled={showResult}
              className={cn(
                "p-3 rounded-xl border-2 font-arabic text-lg transition-all",
                showResult && index === correctChoice && "border-primary bg-primary/10",
                showResult && index === selectedChoice && index !== correctChoice && "border-destructive bg-destructive/10",
                !showResult && "border-border hover:border-primary/50"
              )}
              style={{ color: 'hsl(var(--learn-studio-quiz-choice-text) / var(--learn-studio-quiz-choice-text-a, 1))' }}
            >
              {cleanChoice}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default QuizCard;