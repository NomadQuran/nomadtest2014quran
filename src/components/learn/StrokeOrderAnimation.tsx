import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface StrokeOrderAnimationProps {
  letterId: string;
  letter: string;
  size?: number;
  autoPlay?: boolean;
  onComplete?: () => void;
  className?: string;
}

const StrokeOrderAnimation: React.FC<StrokeOrderAnimationProps> = ({
  letterId,
  letter,
  size = 200,
  autoPlay = false,
  onComplete,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [progress, setProgress] = useState(0); // 0-1 overall progress
  const [isComplete, setIsComplete] = useState(false);

  const getCanvasContext = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  }, []);

  // Render the canvas: faint guide + progressively revealed filled letter
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCanvasContext();
    if (!canvas || !ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, size, size);

    const fontSize = size * 0.65;
    const fontFamily = '"Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif';

    // Draw faint guide letter (full outline)
    ctx.save();
    ctx.font = `${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'hsl(var(--primary) / 0.12)';
    ctx.fillText(letter, size / 2, size / 2 + size * 0.03);
    ctx.restore();

    // Draw filled letter progressively using a clip region that sweeps RTL
    if (progress > 0) {
      ctx.save();

      // Create clip region: sweep from right to left (Arabic writing direction)
      // The reveal width is based on progress
      const revealWidth = size * progress;
      const startX = size - revealWidth; // Start from right side

      ctx.beginPath();
      ctx.rect(startX, 0, revealWidth, size);
      ctx.clip();

      // Draw the fully filled letter within the clip
      ctx.font = `${fontSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'hsl(var(--primary))';
      
      // Add subtle glow
      ctx.shadowColor = 'hsl(var(--primary) / 0.4)';
      ctx.shadowBlur = 6;
      ctx.fillText(letter, size / 2, size / 2 + size * 0.03);

      ctx.restore();

      // Draw a sweep indicator line at the edge of the reveal
      if (progress > 0.01 && progress < 0.99) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(startX, size * 0.1);
        ctx.lineTo(startX, size * 0.9);
        ctx.strokeStyle = 'hsl(var(--gold))';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'hsl(var(--gold))';
        ctx.shadowBlur = 8;
        ctx.stroke();

        // Small arrow indicator
        ctx.beginPath();
        ctx.arc(startX, size / 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'hsl(var(--gold))';
        ctx.fill();
        ctx.restore();
      }
    }
  }, [getCanvasContext, letter, size, progress]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying || isComplete) return;

    const animate = () => {
      setProgress(prev => {
        const newProgress = prev + 0.008; // Smooth speed
        
        if (newProgress >= 1) {
          setIsPlaying(false);
          setIsComplete(true);
          triggerHaptic('success');
          onComplete?.();
          return 1;
        }
        return newProgress;
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, isComplete, onComplete]);

  // Re-render when state changes
  useEffect(() => {
    render();
  }, [render]);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }

    render();
  }, [size, render]);

  // Reset animation
  const reset = () => {
    setProgress(0);
    setIsComplete(false);
    setIsPlaying(false);
    triggerHaptic('light');
  };

  // Skip to end
  const skipToEnd = () => {
    setProgress(1);
    setIsComplete(true);
    setIsPlaying(false);
  };

  // Toggle play/pause
  const togglePlay = () => {
    if (isComplete) {
      reset();
      setTimeout(() => setIsPlaying(true), 100);
    } else {
      setIsPlaying(!isPlaying);
    }
    triggerHaptic('light');
  };

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      {/* Progress bar */}
      <div className="w-full max-w-[200px] h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-[width] duration-75"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {/* Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="bg-card rounded-2xl border-2 border-primary/20"
          style={{ width: size, height: size }}
        />
        
        {/* Completion overlay */}
        {isComplete && (
          <div className="absolute inset-0 bg-primary/10 rounded-2xl flex items-center justify-center animate-fade-in">
            <div className="text-center">
              <span className="text-4xl">✓</span>
              <p className="text-sm font-medium text-primary mt-1">Complete!</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={reset}
          className="gap-1"
        >
          <RotateCcw className="w-4 h-4" />
        </Button>
        <Button
          variant={isPlaying ? "secondary" : "default"}
          size="sm"
          onClick={togglePlay}
          className="gap-1 min-w-[80px]"
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4" />
              Pause
            </>
          ) : isComplete ? (
            <>
              <Play className="w-4 h-4" />
              Replay
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Play
            </>
          )}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={skipToEnd}
          disabled={isComplete}
          className="gap-1"
        >
          <SkipForward className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default StrokeOrderAnimation;
