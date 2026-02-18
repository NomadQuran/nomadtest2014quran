import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Settings2, Repeat1, SkipForward } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface PlaybackControlSheetProps {
  totalAyahs: number;
  isPlaying: boolean;
  isLoading: boolean;
  currentAyah: number;
  onPlay: (startAyah: number, endAyah: number, loop: boolean, repeatCount: number, continueNextSurah: boolean) => void;
  isLastSurah?: boolean;
  onPause: () => void;
  onStop: () => void;
}

const PlaybackControlSheet: React.FC<PlaybackControlSheetProps> = ({
  totalAyahs,
  isPlaying,
  isLoading,
  currentAyah,
  onPlay,
  onPause,
  onStop,
  isLastSurah = false,
}) => {
  const [open, setOpen] = useState(false);
  const [startAyah, setStartAyah] = useState(1);
  const [endAyah, setEndAyah] = useState(totalAyahs);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [repeatCount, setRepeatCount] = useState(1);
  const [continueNextSurah, setContinueNextSurah] = useState(false);

  const handleLoopChange = (val: boolean) => {
    setLoopEnabled(val);
    if (val) setContinueNextSurah(false);
  };

  const handleContinueChange = (val: boolean) => {
    setContinueNextSurah(val);
    if (val) setLoopEnabled(false);
  };

  // Update end ayah when totalAyahs changes
  useEffect(() => {
    if (endAyah > totalAyahs) {
      setEndAyah(totalAyahs);
    }
    if (startAyah > totalAyahs) {
      setStartAyah(1);
    }
  }, [totalAyahs, endAyah, startAyah]);

  // Ensure startAyah <= endAyah
  const handleStartChange = (value: number[]) => {
    const newStart = value[0];
    setStartAyah(newStart);
    if (newStart > endAyah) {
      setEndAyah(newStart);
    }
  };

  const handleEndChange = (value: number[]) => {
    const newEnd = value[0];
    setEndAyah(newEnd);
    if (newEnd < startAyah) {
      setStartAyah(newEnd);
    }
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      onPause();
    } else {
      onPlay(startAyah, endAyah, loopEnabled, repeatCount, continueNextSurah);
    }
    setOpen(false);
  };

  const handleReset = () => {
    onStop();
    setStartAyah(1);
    setEndAyah(totalAyahs);
    setRepeatCount(1);
    setContinueNextSurah(false);
  };

  const rangeCount = endAyah - startAyah + 1;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button 
          variant={isPlaying ? "gold" : "outline"} 
          size="icon"
          className={cn(isPlaying && "animate-pulse-gold")}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" />
          ) : (
            <Settings2 className="w-5 h-5" />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader className="text-left mb-6">
          <SheetTitle className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-primary" />
            Playback Controls
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6">
          {/* Current status */}
          {isPlaying && (
            <div className="bg-primary/10 rounded-xl p-4 text-center">
              <p className="text-sm text-muted-foreground">Now Playing</p>
              <p className="text-2xl font-semibold text-primary">Ayah {currentAyah}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Range: {startAyah} - {endAyah} {loopEnabled && '(Looping)'}
                {repeatCount > 1 && ` • ${repeatCount}x each`}
              </p>
            </div>
          )}

          {/* Start Ayah Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-base font-medium">Start Ayah</Label>
              <span className="text-lg font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                {startAyah}
              </span>
            </div>
            <Slider
              value={[startAyah]}
              onValueChange={handleStartChange}
              min={1}
              max={totalAyahs}
              step={1}
              className="py-2"
            />
          </div>

          {/* End Ayah Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-base font-medium">End Ayah</Label>
              <span className="text-lg font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                {endAyah}
              </span>
            </div>
            <Slider
              value={[endAyah]}
              onValueChange={handleEndChange}
              min={1}
              max={totalAyahs}
              step={1}
              className="py-2"
            />
          </div>

          {/* Range summary */}
          <div className="bg-muted/50 rounded-xl p-4 text-center">
            <p className="text-sm text-muted-foreground">Selected Range</p>
            <p className="text-xl font-semibold">
              Ayah {startAyah} → {endAyah}
            </p>
            <p className="text-sm text-muted-foreground">
              {rangeCount} {rangeCount === 1 ? 'verse' : 'verses'}
              {repeatCount > 1 && ` • ${repeatCount}x each = ${rangeCount * repeatCount} plays`}
            </p>
          </div>

          {/* Repeat Each Ayah */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Repeat1 className={cn(
                  "w-5 h-5",
                  repeatCount > 1 ? "text-primary" : "text-muted-foreground"
                )} />
                <div>
                  <Label className="text-base font-medium">Repeat Each Ayah</Label>
                  <p className="text-sm text-muted-foreground">
                    Play each ayah multiple times
                  </p>
                </div>
              </div>
              <span className="text-lg font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                {repeatCount}x
              </span>
            </div>
            <Slider
              value={[repeatCount]}
              onValueChange={(value) => setRepeatCount(value[0])}
              min={1}
              max={5}
              step={1}
              className="py-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground px-1">
              <span>1x</span>
              <span>2x</span>
              <span>3x</span>
              <span>4x</span>
              <span>5x</span>
            </div>
          </div>

          {/* Loop Toggle */}
          <button
            type="button"
            onClick={() => handleLoopChange(!loopEnabled)}
            className={cn(
              "flex items-center justify-between w-full p-4 rounded-xl border-2 transition-all",
              loopEnabled
                ? "bg-primary/15 border-primary shadow-sm"
                : "bg-card border-border"
            )}
          >
            <div className="flex items-center gap-3">
              <RotateCcw className={cn(
                "w-5 h-5",
                loopEnabled ? "text-primary" : "text-muted-foreground"
              )} />
              <div className="text-left">
                <Label className="text-base font-medium pointer-events-none">Loop Playback</Label>
                <p className="text-sm text-muted-foreground">
                  Repeat the selected range
                </p>
              </div>
            </div>
            <Switch
              checked={loopEnabled}
              onCheckedChange={handleLoopChange}
              className="pointer-events-none"
            />
          </button>

          {/* Continue to Next Surah Toggle */}
          {!isLastSurah && (
            <button
              type="button"
              onClick={() => handleContinueChange(!continueNextSurah)}
              className={cn(
                "flex items-center justify-between w-full p-4 rounded-xl border-2 transition-all",
                continueNextSurah
                  ? "bg-primary/15 border-primary shadow-sm"
                  : "bg-card border-border"
              )}
            >
              <div className="flex items-center gap-3">
                <SkipForward className={cn(
                  "w-5 h-5",
                  continueNextSurah ? "text-primary" : "text-muted-foreground"
                )} />
                <div className="text-left">
                  <Label className="text-base font-medium pointer-events-none">Continue to Next Surah</Label>
                  <p className="text-sm text-muted-foreground">
                    Auto-play next surah when done
                  </p>
                </div>
              </div>
              <Switch
                checked={continueNextSurah}
                onCheckedChange={handleContinueChange}
                className="pointer-events-none"
              />
            </button>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1"
            >
              Close
            </Button>
            <Button
              variant={isPlaying ? "destructive" : "default"}
              onClick={handlePlayPause}
              className="flex-1"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 mr-2" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              {isPlaying ? 'Pause' : 'Play Range'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default PlaybackControlSheet;
