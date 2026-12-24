import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, Trophy, CheckCircle, XCircle, Play, Pause } from 'lucide-react';
import { getAudioUrl } from '@/data/reciters';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useQuranData } from '@/hooks/useQuranData';
import { useQuran } from '@/context/QuranContext';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import { buildTajweedForSurah } from '@/lib/tajweedOverlay';
import { sanitizeTajweedHTML } from '@/lib/sanitize';
import { useTajweedRender } from '@/hooks/useTajweedRender';

interface AyahData {
  ayahNumber: number;
  arabic: string;
  tajweedHtml?: string | undefined;
  translation: string;
  transliteration: string;
}

interface ChallengeQuizProps {
  surahNumber: number;
  sessionLimit: number;
  opponentName: string;
  onComplete: (score: number) => void;
  onClose: () => void;
}

const ChallengeQuiz: React.FC<ChallengeQuizProps> = ({
  surahNumber,
  sessionLimit,
  opponentName,
  onComplete,
  onClose,
}) => {
  const { fetchSurah } = useQuranData();
  const { useTajweed, selectedEdition, showTransliteration, selectedReciter } = useQuran();
  const { render: renderTajweed } = useTajweedRender();
  const [ayahs, setAyahs] = useState<AyahData[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [choices, setChoices] = useState<string[]>([]);
  const [correctChoice, setCorrectChoice] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const hasLoaded = useRef(false);
  const allAyahsRef = useRef<AyahData[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const surah = surahMap.get(surahNumber);

  useEffect(() => {
    document.body.dataset["hideBottomNav"] = '1';
    return () => { delete document.body.dataset["hideBottomNav"]; };
  }, []);

  // Stop audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  // Stop audio when question changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
  }, [currentIndex]);

  const toggleAudio = useCallback(() => {
    const current = ayahs[currentIndex];
    if (!current) return;
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    if (!audioRef.current) {
      const url = getAudioUrl(selectedReciter.id, surahNumber, current.ayahNumber);
      const a = new Audio(url);
      a.onended = () => setIsPlaying(false);
      a.onerror = () => setIsPlaying(false);
      audioRef.current = a;
    }
    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
  }, [ayahs, currentIndex, selectedReciter, surahNumber]);


  // Load ayahs
  useEffect(() => {
    if (hasLoaded.current) return;
    hasLoaded.current = true;

    const load = async () => {
      setLoading(true);
      // Always fetch plain text (KFGQPC source)
      const data = await fetchSurah(surahNumber, false, selectedEdition?.languageCode || 'en', selectedEdition);
      if (data) {
        // Build QCF V4 tajweed overlay when enabled
        let tajweedMap: Map<number, string> | null = null;
        if (useTajweed) {
          const kfgqpcAyahs = data.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
          tajweedMap = await buildTajweedForSurah(surahNumber, kfgqpcAyahs);
        }

        const translitByAyah = new Map((data.transliteration || []).map(a => [a.numberInSurah, a.text] as const));
        const combined: AyahData[] = data.arabic.map((a, i) => ({
          ayahNumber: a.numberInSurah,
          arabic: a.text,
          tajweedHtml: tajweedMap?.get(a.numberInSurah) || undefined,
          translation: data.translation[i]?.text || '',
          transliteration: translitByAyah.get(a.numberInSurah) || '',
        }))!;
        allAyahsRef.current = combined;
        // Shuffle and limit
        const shuffled = [...combined].sort(() => Math.random() - 0.5);
        const limited = shuffled.slice(0, Math.min(sessionLimit, shuffled.length));
        setAyahs(limited);

        // Setup first question
        if (limited.length > 0) {
          setupQuestion(limited, 0, combined);
        }
      }
      setLoading(false);
    };
    load();
  }, [surahNumber]);

  const setupQuestion = (queue: AyahData[], index: number, all: AyahData[]) => {
    const correct = queue[index]!.translation;
    const others = all
      .map(a => a.translation)
      .filter(t => t !== correct);
    const shuffledOthers = [...new Set(others)].sort(() => Math.random() - 0.5).slice(0, 3);
    const tagged = [...shuffledOthers.map(t => ({ t, correct: false })), { t: correct, correct: true }];
    const shuffled = tagged.sort(() => Math.random() - 0.5);
    setChoices(shuffled.map(c => c.t));
    setCorrectChoice(shuffled.findIndex(c => c.correct));
    setSelectedChoice(null);
    setShowResult(false);
  };

  const handleChoice = (index: number) => {
    if (showResult) return;
    setSelectedChoice(index);
    setShowResult(true);

    const isCorrect = index === correctChoice;
    if (isCorrect) setScore(prev => prev + 1);

    setTimeout(() => {
      const nextIndex = currentIndex + 1;
      if (nextIndex >= ayahs.length) {
        const finalScore = isCorrect ? score + 1 : score;
        setIsComplete(true);
        onComplete(finalScore);
      } else {
        setCurrentIndex(nextIndex);
        setupQuestion(ayahs, nextIndex, allAyahsRef.current);
      }
    }, 1200);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Loading challenge...</p>
        </div>
      </div>
    );
  }

  if (isComplete) {
    const percentage = ayahs.length > 0 ? Math.round((score / ayahs.length) * 100) : 0;
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="p-6 max-w-sm w-full text-center space-y-4">
          <Trophy className="w-12 h-12 text-primary mx-auto" />
          <h2 className="text-xl font-bold">Challenge Complete!</h2>
          <p className="text-muted-foreground text-sm">
            {surah?.englishName} vs {opponentName}
          </p>
          <div className="text-4xl font-bold text-primary">{score}/{ayahs.length}</div>
          <p className="text-sm text-muted-foreground">{percentage}% correct</p>
          <Button className="w-full" onClick={onClose}>Back to Challenges</Button>
        </Card>
      </div>
    );
  }

  const current = ayahs[currentIndex];
  if (!current) return null;

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          <Button size="icon" variant="ghost" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <p className="font-semibold text-sm">{surah?.englishName} Challenge</p>
            <p className="text-xs text-muted-foreground">vs {opponentName}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-primary">{score}/{currentIndex}</p>
            <p className="text-[10px] text-muted-foreground">{currentIndex + 1}/{ayahs.length}</p>
          </div>
        </div>
        <Progress value={((currentIndex + 1) / ayahs.length) * 100} className="mt-2 max-w-lg mx-auto" />
      </div>

      {/* Question */}
      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground">Ayah {current.ayahNumber}</p>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 rounded-full"
              onClick={toggleAudio}
              aria-label={isPlaying ? 'Pause ayah audio' : 'Play ayah audio'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
          </div>
          {useTajweed && current.tajweedHtml ? (
            <p 
              className="tajweed-text text-center"
              style={{ fontSize: '1.5rem', lineHeight: '2.8' }}
              dir="rtl"
              dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(current.tajweedHtml), surahNumber) }}
            />
          ) : (
            <p className="arabic-text text-right" dir="rtl">
              {current.arabic}
            </p>
          )}
          {showTransliteration && current.transliteration && (
            <p className="text-sm italic text-center text-muted-foreground mt-4 px-2">
              {current.transliteration}
            </p>
          )}
        </Card>

        <p className="text-sm font-medium text-center text-muted-foreground">
          Choose the correct translation:
        </p>


        <div className="space-y-3">
          {choices.map((choice, i) => {
            const isSelected = selectedChoice === i;
            const isCorrectChoice = i === correctChoice;
            let variant: 'outline' | 'default' | 'destructive' = 'outline';
            if (showResult && isCorrectChoice) variant = 'default';
            if (showResult && isSelected && !isCorrectChoice) variant = 'destructive';

            return (
              <button
                key={i}
                onClick={() => handleChoice(i)}
                disabled={showResult}
                className={cn(
                  'w-full text-left p-4 rounded-xl border-2 transition-all text-sm leading-relaxed',
                  !showResult && 'border-border hover:border-primary/50 bg-card',
                  showResult && isCorrectChoice && 'border-primary bg-primary/10 text-primary',
                  showResult && isSelected && !isCorrectChoice && 'border-destructive bg-destructive/10 text-destructive',
                  showResult && !isSelected && !isCorrectChoice && 'opacity-50',
                )}
              >
                <div className="flex items-start gap-3">
                  <span className={cn(
                    "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                    showResult && isCorrectChoice && 'border-primary text-primary',
                    showResult && isSelected && !isCorrectChoice && 'border-destructive text-destructive',
                    !showResult && 'border-muted-foreground/30'
                  )}>
                    {showResult && isCorrectChoice ? <CheckCircle className="w-4 h-4" /> :
                     showResult && isSelected && !isCorrectChoice ? <XCircle className="w-4 h-4" /> :
                     String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1">{choice}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ChallengeQuiz;
