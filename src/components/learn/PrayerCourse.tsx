import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, Play, Pause, CheckCircle2, Info, Clock, Volume2, VolumeX, Trophy, RotateCcw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { prayerTypes, PrayerType, PrayerStep, generatePrayerSequence } from '@/data/prayerSteps';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { reciters, getAudioUrl } from '@/data/reciters';
import { useQuran } from '@/context/QuranContext';

// Hisnul Muslim audio base URL (EveryAyah - clean Arabic recitations)
const HISN_AUDIO_BASE = 'https://everyayah.com/data/hisnulmuslim/';

// Prayer audio mapping - maps prayer step IDs to Quran audio sources
// Al-Fatiha is Surah 1, Ayahs 1-7
// Al-Ikhlas is Surah 112, Ayahs 1-4
const PRAYER_AUDIO_MAP: Record<string, { surah: number; ayahs: number[] }> = {
  'fatiha': { surah: 1, ayahs: [1, 2, 3, 4, 5, 6, 7] },
  'additional-surah': { surah: 112, ayahs: [1, 2, 3, 4] }, // Al-Ikhlas
};

// Hisnul Muslim audio mapping for prayer phrases
// Using EveryAyah CDN with standard Hisnul Muslim dua numbering
const HISN_AUDIO_MAP: Record<string, string> = {
  // Dua 27: Opening supplication (Thana) - Subhanakal-lahumma...
  'thana': '27.mp3',
  // Dua 33: Ruku - Subhana Rabbiyal Adhim
  'ruku': '33.mp3',
  // Dua 38: Rising from Ruku - Sami'allahu liman hamidah
  'rise-from-ruku': '38.mp3',
  // Dua 39: Standing after Ruku - Rabbana wa lakal-hamd
  'qawmah': '39.mp3',
  // Dua 40: Sujud - Subhana Rabbiyal A'la
  'sujud-1': '40.mp3',
  'sujud-2': '40.mp3',
  // Dua 47: Between prostrations - Rabbighfir li
  'jalsa': '47.mp3',
  // Dua 52: Tashahhud - At-tahiyyatu lillahi...
  'tashahhud': '52.mp3',
  // Dua 53: Salawat Ibrahim - Allahumma salli ala Muhammad...
  'salawat': '53.mp3',
};

// Prayer progress storage key
const PRAYER_PROGRESS_KEY = 'prayer-learning-progress';

interface PrayerProgress {
  [prayerId: string]: {
    completed: boolean;
    completedAt?: string;
    timesCompleted: number;
    lastStep: number;
  };
}

const loadPrayerProgress = (): PrayerProgress => {
  try {
    const saved = localStorage.getItem(PRAYER_PROGRESS_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const savePrayerProgress = (progress: PrayerProgress) => {
  localStorage.setItem(PRAYER_PROGRESS_KEY, JSON.stringify(progress));
};

interface PrayerCourseProps {
  onClose: () => void;
}

const MovementAnimation: React.FC<{ movement: PrayerStep['movement']; isAnimating: boolean }> = ({ 
  movement, 
  isAnimating 
}) => {
  const getAnimationClass = () => {
    if (!isAnimating) return '';
    switch (movement) {
      case 'standing':
        return 'animate-[pulse_2s_ease-in-out_infinite]';
      case 'bowing':
      case 'transition-bow':
        return 'animate-[bounce_1.5s_ease-in-out_infinite]';
      case 'prostrating':
      case 'transition-prostrate':
        return 'animate-[pulse_1.5s_ease-in-out_infinite]';
      case 'sitting':
      case 'transition-sit':
        return 'animate-[pulse_2s_ease-in-out_infinite]';
      case 'rising':
        return 'animate-[bounce_1s_ease-in-out_infinite]';
      case 'turn-right':
      case 'turn-left':
        return 'animate-[pulse_1.5s_ease-in-out_infinite]';
      default:
        return '';
    }
  };

  const getMovementVisual = () => {
    const baseClasses = cn("transition-all duration-500", getAnimationClass());
    
    switch (movement) {
      case 'standing':
        return (
          <div className={cn("relative w-24 h-36 mx-auto", baseClasses)}>
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-10 left-1/2 -translate-x-1/2 w-4 h-14 bg-gradient-to-b from-primary/80 to-primary/50 rounded-lg" />
            <div className="absolute top-14 left-1/2 -translate-x-1/2 w-14 h-2 bg-primary/40 rounded-full" />
            <div className="absolute bottom-0 left-1/2 -translate-x-4 w-2 h-12 bg-gradient-to-b from-primary/60 to-primary/40 rounded-lg" />
            <div className="absolute bottom-0 left-1/2 translate-x-2 w-2 h-12 bg-gradient-to-b from-primary/60 to-primary/40 rounded-lg" />
            <div className="absolute top-6 left-1/2 -translate-x-1/2 w-8 h-8 border-2 border-dashed border-gold/50 rounded-lg opacity-50" />
          </div>
        );
      case 'bowing':
      case 'transition-bow':
        return (
          <div className={cn("relative w-36 h-28 mx-auto", baseClasses)}>
            <div className="absolute top-2 right-8 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-6 left-12 w-16 h-4 bg-gradient-to-r from-primary/70 to-primary/50 rounded-lg transform -rotate-3" />
            <div className="absolute top-10 left-8 w-2 h-10 bg-primary/40 rounded-lg transform -rotate-12" />
            <div className="absolute top-10 right-10 w-2 h-10 bg-primary/40 rounded-lg transform rotate-12" />
            <div className="absolute bottom-0 left-14 w-2 h-14 bg-gradient-to-b from-primary/60 to-primary/40 rounded-lg" />
            <div className="absolute bottom-0 left-20 w-2 h-14 bg-gradient-to-b from-primary/60 to-primary/40 rounded-lg" />
            <div className="absolute top-4 left-16 text-gold/60 text-xs">90°</div>
          </div>
        );
      case 'prostrating':
      case 'transition-prostrate':
        return (
          <div className={cn("relative w-36 h-20 mx-auto", baseClasses)}>
            <div className="absolute bottom-2 left-4 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute bottom-4 left-10 w-14 h-4 bg-gradient-to-r from-primary/60 to-primary/40 rounded-lg transform -rotate-6" />
            <div className="absolute bottom-1 left-2 w-8 h-2 bg-primary/50 rounded" />
            <div className="absolute bottom-2 right-4 w-10 h-10 bg-gradient-to-tl from-primary/60 to-primary/40 rounded-tl-2xl" />
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-muted rounded-full" />
            <div className="absolute -top-2 left-6 text-gold text-xs font-medium">7 points</div>
          </div>
        );
      case 'sitting':
      case 'transition-sit':
        return (
          <div className={cn("relative w-28 h-24 mx-auto", baseClasses)}>
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-4 h-10 bg-gradient-to-b from-primary/70 to-primary/50 rounded-lg" />
            <div className="absolute top-12 left-6 w-4 h-2 bg-primary/40 rounded" />
            <div className="absolute top-12 right-6 w-4 h-2 bg-primary/40 rounded" />
            <div className="absolute bottom-0 left-4 w-20 h-4 bg-gradient-to-r from-primary/50 to-primary/40 rounded-lg" />
            <div className="absolute top-14 right-6 w-2 h-4 bg-gold/40 rounded transform rotate-45" />
          </div>
        );
      case 'rising':
        return (
          <div className={cn("relative w-28 h-32 mx-auto", baseClasses)}>
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-10 left-1/2 -translate-x-1/2 w-4 h-12 bg-gradient-to-b from-primary/70 to-primary/50 rounded-lg" />
            <div className="absolute top-12 left-5 w-2 h-6 bg-primary/40 rounded transform -rotate-12" />
            <div className="absolute top-12 right-5 w-2 h-6 bg-primary/40 rounded transform rotate-12" />
            <div className="absolute bottom-0 left-1/2 -translate-x-3 w-2 h-10 bg-gradient-to-b from-primary/50 to-primary/40 rounded-lg" />
            <div className="absolute bottom-0 left-1/2 translate-x-1 w-2 h-10 bg-gradient-to-b from-primary/50 to-primary/40 rounded-lg" />
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 text-gold text-xl animate-bounce">↑</div>
          </div>
        );
      case 'turn-right':
        return (
          <div className={cn("relative w-28 h-24 mx-auto", baseClasses)}>
            <div className="absolute top-0 left-1/2 translate-x-2 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-4 h-10 bg-gradient-to-b from-primary/70 to-primary/50 rounded-lg" />
            <div className="absolute bottom-0 left-4 w-20 h-4 bg-gradient-to-r from-primary/50 to-primary/40 rounded-lg" />
            <div className="absolute top-2 right-4 text-gold text-lg">→</div>
          </div>
        );
      case 'turn-left':
        return (
          <div className={cn("relative w-28 h-24 mx-auto", baseClasses)}>
            <div className="absolute top-0 left-1/2 -translate-x-6 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 shadow-lg" />
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-4 h-10 bg-gradient-to-b from-primary/70 to-primary/50 rounded-lg" />
            <div className="absolute bottom-0 left-4 w-20 h-4 bg-gradient-to-r from-primary/50 to-primary/40 rounded-lg" />
            <div className="absolute top-2 left-4 text-gold text-lg">←</div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-6">
      <div className="bg-gradient-to-b from-muted/30 to-transparent p-6 rounded-2xl">
        {getMovementVisual()}
      </div>
      <p className="text-sm font-medium text-primary mt-4 capitalize">{movement.replace(/-/g, ' ')}</p>
    </div>
  );
};

const PrayerTypeCard: React.FC<{
  prayer: PrayerType;
  onSelect: () => void;
  progress?: { completed: boolean; timesCompleted: number };
}> = ({ prayer, onSelect, progress }) => (
  <button
    onClick={onSelect}
    className={cn(
      "w-full bg-card rounded-xl p-4 border transition-all text-left relative overflow-hidden",
      progress?.completed 
        ? "border-gold/50 hover:border-gold" 
        : "border-border hover:border-primary/50"
    )}
  >
    {progress?.completed && (
      <div className="absolute top-2 right-2">
        <div className="flex items-center gap-1 bg-gold/20 text-gold px-2 py-0.5 rounded-full text-xs">
          <CheckCircle2 className="w-3 h-3" />
          Learned
          {progress.timesCompleted > 1 && ` (${progress.timesCompleted}x)`}
        </div>
      </div>
    )}
    <div className="flex items-center justify-between mb-2">
      <div>
        <p className="font-arabic text-lg text-primary">{prayer.arabicName}</p>
        <p className="font-semibold text-foreground">{prayer.name}</p>
      </div>
      <div className="flex items-center gap-1 text-muted-foreground">
        <Clock className="w-4 h-4" />
        <span className="text-sm">{prayer.time}</span>
      </div>
    </div>
    <p className="text-sm text-muted-foreground mb-3">{prayer.description}</p>
    <div className="flex items-center gap-2 text-xs flex-wrap">
      <span className="bg-primary/10 text-primary px-2 py-1 rounded-full">
        {prayer.fardRakaat} Fard
      </span>
      {prayer.sunnahBefore && (
        <span className="bg-muted text-muted-foreground px-2 py-1 rounded-full">
          +{prayer.sunnahBefore} Sunnah
        </span>
      )}
      {prayer.sunnahAfter && (
        <span className="bg-muted text-muted-foreground px-2 py-1 rounded-full">
          +{prayer.sunnahAfter} Sunnah
        </span>
      )}
    </div>
  </button>
);

const PrayerCourse: React.FC<PrayerCourseProps> = ({ onClose }) => {
  const { selectedReciter } = useQuran();
  const [selectedPrayer, setSelectedPrayer] = useState<PrayerType | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [prayerProgress, setPrayerProgress] = useState<PrayerProgress>(loadPrayerProgress);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioQueueRef = useRef<string[]>([]);

  // Save progress when it changes
  useEffect(() => {
    savePrayerProgress(prayerProgress);
  }, [prayerProgress]);

  const sequence = selectedPrayer ? generatePrayerSequence(selectedPrayer) : [];
  const currentItem = sequence[currentStep];
  const progress = sequence.length > 0 ? ((currentStep + 1) / sequence.length) * 100 : 0;

  // Check if current step has Quran audio available
  const hasQuranAudio = currentItem?.step?.id && PRAYER_AUDIO_MAP[currentItem.step.id];
  const audioMapping = hasQuranAudio ? PRAYER_AUDIO_MAP[currentItem.step.id] : null;

  // Check if current step has Hisnul Muslim audio available
  const hasHisnAudio = currentItem?.step?.id && HISN_AUDIO_MAP[currentItem.step.id];
  const hisnAudioFile = hasHisnAudio ? HISN_AUDIO_MAP[currentItem.step.id] : null;

  // Play next ayah in queue
  const playNextInQueue = useCallback(() => {
    if (audioQueueRef.current.length === 0) {
      setIsPlaying(false);
      setCurrentAyahIndex(0);
      return;
    }

    const nextUrl = audioQueueRef.current.shift();
    if (nextUrl && audioRef.current) {
      audioRef.current.src = nextUrl;
      audioRef.current.play().catch((err) => {
        console.error('Failed to play audio:', err);
        setIsPlaying(false);
        setIsLoading(false);
      });
      setCurrentAyahIndex((prev) => prev + 1);
    }
  }, []);

  // Play Quran recitation audio (multiple ayahs in sequence)
  const playQuranAudio = useCallback((surah: number, ayahs: number[]) => {
    // Stop any existing audio
    stopAudio();
    setIsLoading(true);
    setCurrentAyahIndex(0);

    // Build queue of audio URLs
    const urls = ayahs.map((ayah) => getAudioUrl(selectedReciter.id, surah, ayah));
    audioQueueRef.current = urls.slice(1); // First one plays immediately, rest go in queue

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = playNextInQueue;
      audioRef.current.onplay = () => {
        setIsPlaying(true);
        setIsLoading(false);
      };
      audioRef.current.onerror = () => {
        toast.error('Could not load recitation audio');
        setIsPlaying(false);
        setIsLoading(false);
      };
    }

    audioRef.current.src = urls[0];
    audioRef.current.play().catch((err) => {
      console.error('Failed to play audio:', err);
      setIsLoading(false);
      // Fallback to speech synthesis
      playSpeechSynthesis(currentItem?.step?.arabic || '');
    });
    
    triggerHaptic('light');
  }, [selectedReciter.id, playNextInQueue, currentItem?.step?.arabic]);

  // Play Hisnul Muslim audio (single file)
  const playHisnAudio = useCallback((audioFile: string) => {
    // Stop any existing audio
    stopAudio();
    setIsLoading(true);

    const url = `${HISN_AUDIO_BASE}${audioFile}`;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    audioRef.current.onended = () => {
      setIsPlaying(false);
    };
    audioRef.current.onplay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    audioRef.current.onerror = () => {
      console.error('Failed to load Hisnul Muslim audio');
      setIsLoading(false);
      // Fallback to speech synthesis
      playSpeechSynthesis(currentItem?.step?.arabic || '');
    };

    audioRef.current.src = url;
    audioRef.current.play().catch((err) => {
      console.error('Failed to play audio:', err);
      setIsLoading(false);
      // Fallback to speech synthesis
      playSpeechSynthesis(currentItem?.step?.arabic || '');
    });

    triggerHaptic('light');
  }, [currentItem?.step?.arabic]);

  // Play speech synthesis for non-Quran text
  const playSpeechSynthesis = (text: string) => {
    if (!text) return;
    
    // Stop any existing speech
    window.speechSynthesis.cancel();
    
    // Clean the Arabic text (remove line breaks for smoother reading)
    const cleanText = text.replace(/\n/g, ' ').trim();
    
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.8;
    utterance.pitch = 1;
    
    // Try to find an Arabic voice
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find(v => v.lang.startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    
    utterance.onstart = () => setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = () => {
      setIsPlaying(false);
      toast.error('Audio not available on this device');
    };
    
    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    triggerHaptic('light');
  };

  // Main play audio function - decides which method to use
  const playAudio = () => {
    if (audioMapping) {
      // Quran surahs (Fatiha, Ikhlas, etc.)
      playQuranAudio(audioMapping.surah, audioMapping.ayahs);
    } else if (hisnAudioFile) {
      // Hisnul Muslim audio (Tashahhud, Salawat, Ruku, Sujud, etc.)
      playHisnAudio(hisnAudioFile);
    } else if (currentItem?.step?.arabic) {
      // Fallback to speech synthesis
      playSpeechSynthesis(currentItem.step.arabic);
    }
  };

  const stopAudio = () => {
    // Stop HTML audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    audioQueueRef.current = [];
    
    // Stop speech synthesis
    window.speechSynthesis.cancel();
    
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentAyahIndex(0);
  };

  const goToNext = useCallback(() => {
    if (currentStep < sequence.length - 1) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      triggerHaptic('light');
      setCurrentStep(prev => prev + 1);
      setIsAnimating(false);
    }
  }, [currentStep, sequence.length]);

  const goToPrev = useCallback(() => {
    if (currentStep > 0) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      triggerHaptic('light');
      setCurrentStep(prev => prev - 1);
      setIsAnimating(false);
    }
  }, [currentStep]);

  // Swipe gesture handlers
  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: goToNext,
    onSwipeRight: goToPrev,
    threshold: 50,
  });


  const toggleAnimation = () => {
    triggerHaptic('medium');
    setIsAnimating(prev => !prev);
  };

  const resetCourse = () => {
    stopAudio();
    triggerHaptic('medium');
    setSelectedPrayer(null);
    setCurrentStep(0);
    setIsAnimating(false);
  };

  const markPrayerComplete = () => {
    if (!selectedPrayer) return;
    
    const existing = prayerProgress[selectedPrayer.id];
    setPrayerProgress(prev => ({
      ...prev,
      [selectedPrayer.id]: {
        completed: true,
        completedAt: new Date().toISOString(),
        timesCompleted: (existing?.timesCompleted || 0) + 1,
        lastStep: sequence.length - 1,
      }
    }));
    
    triggerHaptic('success');
    toast.success(`${selectedPrayer.name} prayer learned!`, {
      icon: <Trophy className="w-5 h-5 text-gold" />,
    });
  };

  const isComplete = currentStep === sequence.length - 1;
  const completedCount = Object.values(prayerProgress).filter(p => p.completed).length;

  // Prayer type selection screen
  if (!selectedPrayer) {
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
            <div>
              <p className="font-semibold text-foreground">Learn to Pray</p>
              <p className="text-sm text-muted-foreground">Choose a prayer to learn</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-none p-4 pb-24">
          <div className="max-w-lg mx-auto space-y-3 pb-8">
            <div className="bg-islamic rounded-2xl p-5 mb-4 text-center">
              <p className="font-arabic text-2xl text-primary-foreground mb-2">الصَّلَاة</p>
              <p className="text-primary-foreground font-medium">The Five Daily Prayers</p>
              <p className="text-sm text-primary-foreground/70 mt-1">
                Select a prayer to see step-by-step instructions
              </p>
            </div>

            {/* Progress summary */}
            {completedCount > 0 && (
              <div className="bg-gold/10 border border-gold/30 rounded-xl p-4 flex items-center gap-3">
                <Trophy className="w-8 h-8 text-gold" />
                <div>
                  <p className="font-semibold text-foreground">
                    {completedCount} of 5 prayers learned
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {completedCount === 5 ? "Mashaallah! All prayers complete!" : "Keep learning!"}
                  </p>
                </div>
              </div>
            )}

            {prayerTypes.map(prayer => (
              <PrayerTypeCard
                key={prayer.id}
                prayer={prayer}
                progress={prayerProgress[prayer.id]}
                onSelect={() => {
                  triggerHaptic('medium');
                  setSelectedPrayer(prayer);
                  // Resume from last step if available
                  const saved = prayerProgress[prayer.id];
                  setCurrentStep(saved?.completed ? 0 : (saved?.lastStep || 0));
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Step-by-step prayer guide
  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={resetCourse}>
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <div>
            <p className="font-semibold text-foreground">{selectedPrayer.name} Prayer</p>
            <p className="text-sm text-muted-foreground">
              Step {currentStep + 1} of {sequence.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setShowInfo(!showInfo)}>
            <Info className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <Progress value={progress} className="h-1 rounded-none" />

      {/* Rakaat indicator */}
      <div className="bg-muted/50 px-4 py-2 flex items-center justify-center gap-2">
        <span className="text-sm font-medium text-primary">{currentItem.label}</span>
        <span className="text-xs text-muted-foreground">•</span>
        <span className="text-xs text-muted-foreground">{currentItem.step.name}</span>
      </div>

      {/* Main content - swipeable */}
      <div className="flex-1 overflow-y-auto scrollbar-none" {...swipeHandlers}>
        <div className="max-w-lg mx-auto p-4 pb-8">
          {/* Swipe hint */}
          <p className="text-center text-xs text-muted-foreground mb-3">
            ← Swipe left or right to navigate →
          </p>
          {/* Step card */}
          <div className="bg-card rounded-2xl border border-border overflow-hidden mb-4">
            {/* Step name header */}
            <div className="bg-primary/5 p-4 text-center border-b border-border">
              <p className="font-arabic text-xl text-primary mb-1">{currentItem.step.arabicName}</p>
              <h2 className="text-lg font-bold text-foreground">{currentItem.step.name}</h2>
              {currentItem.step.isRequired && (
                <span className="inline-block mt-2 text-xs bg-gold/20 text-gold px-2 py-0.5 rounded-full">
                  Required
                </span>
              )}
            </div>

            {/* Movement Animation */}
            <div className="p-4 border-b border-border">
              <MovementAnimation movement={currentItem.step.movement} isAnimating={isAnimating} />
              <div className="flex items-center justify-center gap-3 mt-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={toggleAnimation}
                  className="gap-2"
                >
                  {isAnimating ? (
                    <>
                      <Pause className="w-4 h-4" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Animate
                    </>
                  )}
                </Button>
              </div>
              {showInfo && currentItem.step.movementDescription && (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-muted-foreground text-center p-3 bg-muted/50 rounded-lg">
                    {currentItem.step.movementDescription}
                  </p>
                  {currentItem.step.detailedDescription && (
                    <p className="text-sm text-foreground/80 p-4 bg-primary/5 rounded-lg border border-primary/10 leading-relaxed">
                      {currentItem.step.detailedDescription}
                    </p>
                  )}
                  {currentItem.step.bodyPosition && (
                    <div className="p-4 bg-card rounded-lg border border-border space-y-2">
                      <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-2">Body Position</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div><span className="text-muted-foreground">Head:</span> <span className="text-foreground">{currentItem.step.bodyPosition.head}</span></div>
                        <div><span className="text-muted-foreground">Hands:</span> <span className="text-foreground">{currentItem.step.bodyPosition.hands}</span></div>
                        <div><span className="text-muted-foreground">Back:</span> <span className="text-foreground">{currentItem.step.bodyPosition.back}</span></div>
                        <div><span className="text-muted-foreground">Legs:</span> <span className="text-foreground">{currentItem.step.bodyPosition.legs}</span></div>
                        <div className="col-span-2"><span className="text-muted-foreground">Gaze:</span> <span className="text-foreground">{currentItem.step.bodyPosition.gaze}</span></div>
                      </div>
                    </div>
                  )}
                  {currentItem.step.spiritualSignificance && (
                    <div className="p-4 bg-gold/5 rounded-lg border border-gold/20">
                      <p className="text-xs font-semibold text-gold uppercase tracking-wide mb-1">Spiritual Significance</p>
                      <p className="text-sm text-foreground/80">{currentItem.step.spiritualSignificance}</p>
                    </div>
                  )}
                  {currentItem.step.commonMistakes && currentItem.step.commonMistakes.length > 0 && (
                    <div className="p-3 bg-destructive/5 rounded-lg border border-destructive/20">
                      <p className="text-xs font-semibold text-destructive uppercase tracking-wide mb-1">Common Mistakes</p>
                      <ul className="text-xs text-foreground/70 list-disc list-inside space-y-0.5">
                        {currentItem.step.commonMistakes.map((mistake, i) => <li key={i}>{mistake}</li>)}
                      </ul>
                    </div>
                  )}
                  {currentItem.step.tips && currentItem.step.tips.length > 0 && (
                    <div className="p-3 bg-green-500/5 rounded-lg border border-green-500/20">
                      <p className="text-xs font-semibold text-green-600 uppercase tracking-wide mb-1">Tips</p>
                      <ul className="text-xs text-foreground/70 list-disc list-inside space-y-0.5">
                        {currentItem.step.tips.map((tip, i) => <li key={i}>{tip}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Arabic text with audio */}
            {currentItem.step.arabic && (
              <div className="p-4 border-b border-border">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-arabic text-lg text-foreground text-center leading-loose whitespace-pre-line flex-1">
                    {currentItem.step.arabic}
                  </p>
                  <Button
                    variant={isPlaying ? "gold" : isLoading ? "outline" : "ghost"}
                    size="icon"
                    onClick={() => isPlaying ? stopAudio() : playAudio()}
                    disabled={isLoading}
                    className="flex-shrink-0 mt-1"
                  >
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isPlaying ? (
                      <VolumeX className="w-5 h-5" />
                    ) : (
                      <Volume2 className="w-5 h-5" />
                    )}
                  </Button>
                </div>
                {hasQuranAudio && isPlaying && (
                  <p className="text-center text-xs text-primary mt-2">
                    🎧 Reciting by {selectedReciter.name} • Ayah {currentAyahIndex} of {audioMapping?.ayahs.length}
                  </p>
                )}
                {hasHisnAudio && isPlaying && (
                  <p className="text-center text-xs text-primary mt-2">
                    🎧 Hisnul Muslim • Authentic recitation
                  </p>
                )}
                {currentItem.step.repetitions && (
                  <p className="text-center text-sm text-gold mt-2">
                    Repeat {currentItem.step.repetitions} times
                  </p>
                )}
              </div>
            )}

            {/* Transliteration */}
            {currentItem.step.transliteration && (
              <div className="p-4 border-b border-border bg-primary/5">
                <p className="text-xs font-medium text-primary mb-1">Transliteration</p>
                <p className="text-sm text-foreground whitespace-pre-line">{currentItem.step.transliteration}</p>
              </div>
            )}

            {/* Translation */}
            {currentItem.step.translation && (
              <div className="p-4">
                <p className="text-xs font-medium text-muted-foreground mb-1">Meaning</p>
                <p className="text-sm text-foreground whitespace-pre-line">{currentItem.step.translation}</p>
              </div>
            )}
          </div>

          {/* Rakaat progress dots */}
          <div className="flex flex-wrap justify-center gap-1 mb-4">
            {sequence.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  stopAudio();
                  triggerHaptic('light');
                  setCurrentStep(i);
                }}
                className={cn(
                  "w-2 h-2 rounded-full transition-all",
                  i === currentStep
                    ? "bg-primary scale-125"
                    : i < currentStep
                    ? "bg-gold"
                    : "bg-muted-foreground/30"
                )}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Navigation footer - Large prominent buttons */}
      <div className="p-4 pb-8 border-t border-border bg-background safe-area-bottom">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          <Button
            variant="outline"
            size="lg"
            onClick={goToPrev}
            disabled={currentStep === 0}
            className="flex-1 h-16 text-lg font-semibold"
          >
            <ChevronLeft className="w-6 h-6 mr-2" />
            Previous
          </Button>
          
          {isComplete ? (
            <Button
              variant="gold"
              size="lg"
              onClick={() => {
                markPrayerComplete();
                resetCourse();
              }}
              className="flex-1 h-16 text-lg font-semibold gap-2"
            >
              <Trophy className="w-6 h-6" />
              Mark as Learned
            </Button>
          ) : (
            <Button
              variant="default"
              size="lg"
              onClick={goToNext}
              className="flex-1 h-16 text-lg font-semibold"
            >
              Next
              <ChevronRight className="w-6 h-6 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PrayerCourse;
