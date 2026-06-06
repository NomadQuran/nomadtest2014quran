import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowLeft, Trophy, XCircle, CheckCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { surahMap } from '@/data/surahs';
import FlashCard from './FlashCard';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { toast } from 'sonner';
import { buildTajweedForSurah, ensureColrv2OtSvgTajweedForSurah, toColrv2OtSvgTajweedHtml } from '@/lib/tajweedOverlay';

interface HafizTestCourseProps {
  surahNumber: number;
  onClose: () => void;
  onPass: (surahNumber: number) => void;
  onFail: (surahNumber: number) => void;
}

interface AyahData {
  ayahNumber: number;
  arabic: string;
  tajweedHtml?: string;
  translation: string;
  transliteration: string;
}

const HafizTestCourse: React.FC<HafizTestCourseProps> = ({ surahNumber, onClose, onPass, onFail }) => {
  const { showTransliteration, useTajweed, tajweedColorMode, selectedEdition, updateProgress, progress } = useQuran();
  const { fetchSurah } = useQuranData();
  
  const [ayahs, setAyahs] = useState<AyahData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const surahInfo = surahMap.get(surahNumber);

  useEffect(() => {
    scrollToTopAll();
  }, []);

  // Load all ayahs for the surah
  useEffect(() => {
    const loadAyahs = async () => {
      setIsLoading(true);
      // Always fetch plain text (KFGQPC source)
      const data = await fetchSurah(surahNumber, false, selectedEdition?.languageCode || 'en', selectedEdition);
      if (data) {
        // Build QCF V4 tajweed overlay when enabled
        let tajweedMap: Map<number, string> | null = null;
        if (useTajweed) {
          const kfgqpcAyahs = data.arabic.map(a => ({ verse: a.numberInSurah, text: a.text }));
          tajweedMap = await buildTajweedForSurah(surahNumber, kfgqpcAyahs);
          if (tajweedColorMode === 'dark' && tajweedMap) {
            await ensureColrv2OtSvgTajweedForSurah(surahNumber, { loadFonts: 'await' }).catch(() => {});
            tajweedMap = new Map(
              Array.from(tajweedMap.entries()).map(([k, v]) => [k, toColrv2OtSvgTajweedHtml(v)])
            );
          }
        }

        const translationMap = new Map(data.translation.map(a => [a.numberInSurah, a.text]));
        const transliterationMap = new Map(data.transliteration.map(a => [a.numberInSurah, a.text]));
        
        const allAyahs: AyahData[] = data.arabic.map(a => ({
          ayahNumber: a.numberInSurah,
          arabic: a.text,
          tajweedHtml: tajweedMap?.get(a.numberInSurah) || undefined,
          translation: translationMap.get(a.numberInSurah) || '',
          transliteration: transliterationMap.get(a.numberInSurah) || '',
        }));
        
        setAyahs(allAyahs);
      }
      setIsLoading(false);
    };
    loadAyahs();
  }, [surahNumber, fetchSurah, selectedEdition, useTajweed, tajweedColorMode]);

  const currentAyah = ayahs[currentIndex];
  const progressPercent = ayahs.length > 0 ? ((currentIndex + (isComplete ? 1 : 0)) / ayahs.length) * 100 : 0;

  const handleCorrect = useCallback(() => {
    setCorrectCount(prev => prev + 1);
    if (currentIndex < ayahs.length - 1) {
      setCurrentIndex(prev => prev + 1);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } else {
      // Passed the whole surah!
      setIsComplete(true);
    }
  }, [currentIndex, ayahs.length]);

  const handleIncorrect = useCallback(() => {
    // One wrong answer = fail. Drop entire surah to level 5.
    setFailed(true);
  }, []);

  const handleFailConfirm = useCallback(() => {
    // Drop ALL ayahs in this surah to level 5
    progress.forEach(p => {
      if (p.surahNumber === surahNumber && p.level > 5) {
        updateProgress(surahNumber, p.ayahNumber, 5);
      }
    });
    toast.error(`${surahInfo?.englishName} dropped to Level 5. Keep practicing!`);
    onFail(surahNumber);
  }, [surahNumber, progress, updateProgress, onFail, surahInfo]);

  const handlePassConfirm = useCallback(() => {
    // Save passed test
    const passed: number[] = JSON.parse(localStorage.getItem('hafiz-passed-tests') || '[]');
    if (!passed.includes(surahNumber)) {
      passed.push(surahNumber);
      localStorage.setItem('hafiz-passed-tests', JSON.stringify(passed));
    }
    toast.success(`🎓 Hafiz Badge earned for ${surahInfo?.englishName}!`);
    onPass(surahNumber);
  }, [surahNumber, onPass, surahInfo]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading Hafiz Test...</p>
        </div>
      </div>
    );
  }

  // Failed screen
  if (failed) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h2 className="text-lg font-semibold">Hafiz Test</h2>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mb-6">
            <AlertTriangle className="w-10 h-10 text-destructive" />
          </div>
          <h3 className="text-2xl font-bold mb-2">Test Failed</h3>
          <p className="text-muted-foreground mb-2">
            You got an ayah wrong on {surahInfo?.englishName}.
          </p>
          <p className="text-sm text-muted-foreground mb-8">
            The entire surah will drop to <span className="font-semibold text-foreground">Level 5</span>. 
            Keep reviewing and try again when you're ready!
          </p>
          <div className="text-sm text-muted-foreground mb-4">
            Progress: {correctCount}/{ayahs.length} correct (failed on Ayah {currentAyah?.ayahNumber})
          </div>
          <Button onClick={handleFailConfirm} size="lg" className="w-full max-w-sm">
            Continue
          </Button>
        </div>
      </div>
    );
  }

  // Pass screen
  if (isComplete) {
    return (
      <div className="fixed inset-0 bg-app z-50 flex flex-col">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h2 className="text-lg font-semibold">Hafiz Test</h2>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center mb-6 shadow-lg">
            <span className="text-4xl">🏅</span>
          </div>
          <h3 className="text-2xl font-bold mb-2">Hafiz Badge Earned! 🎓</h3>
          <p className="text-muted-foreground mb-2">
            You've mastered every ayah in <span className="font-semibold text-foreground">{surahInfo?.englishName}</span>!
          </p>
          <p className="text-sm text-muted-foreground mb-8">
            {ayahs.length}/{ayahs.length} ayahs correct • Perfect score!
          </p>
          <Button variant="gold" onClick={handlePassConfirm} size="lg" className="w-full max-w-sm">
            <Trophy className="w-5 h-5 mr-2" />
            Claim Badge
          </Button>
        </div>
      </div>
    );
  }

  if (!currentAyah) return null;

  return (
    <div className="fixed inset-0 bg-app z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">Hafiz Test: {surahInfo?.englishName}</h2>
            <p className="text-xs text-muted-foreground">
              Ayah {currentIndex + 1} of {ayahs.length} • One wrong = restart from Level 5
            </p>
          </div>
        </div>
      </div>

      <Progress value={progressPercent} className="h-1 rounded-none" />

      <div className="flex-1 overflow-auto p-4">
        <div key={`hafiz-${currentIndex}`} className="max-w-lg mx-auto animate-fade-in">
          <div className="text-center mb-4">
            <p className="text-sm text-muted-foreground">
              {surahInfo?.name} : Ayah {currentAyah.ayahNumber}
            </p>
          </div>

          <FlashCard
            key={`hafiz-flash-${currentAyah.ayahNumber}-${currentIndex}`}
            arabicText={useTajweed && currentAyah.tajweedHtml ? currentAyah.tajweedHtml : currentAyah.arabic}
            translation={currentAyah.translation}
            transliteration={currentAyah.transliteration}
            surahName={surahInfo?.englishName || ''}
            ayahNumber={currentAyah.ayahNumber}
            onCorrect={handleCorrect}
            onIncorrect={handleIncorrect}
            showTransliteration={showTransliteration}
            useTajweed={useTajweed && !!currentAyah.tajweedHtml}
          />

          <div className="text-center mt-6">
            <p className="text-xs text-muted-foreground">
              {ayahs.length - currentIndex - 1} ayah{ayahs.length - currentIndex - 1 !== 1 ? 's' : ''} remaining
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HafizTestCourse;
