import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';
import { getStrokeOrder, Stroke, StrokePoint } from '@/data/arabicStrokeOrders';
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
  const [currentStrokeIndex, setCurrentStrokeIndex] = useState(0);
  const [strokeProgress, setStrokeProgress] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  const strokeOrder = getStrokeOrder(letterId);
  const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

  // Convert percentage coordinates to canvas pixels (logical, not physical)
  const toCanvas = useCallback((point: StrokePoint) => ({
    x: (point.x / 100) * size,
    y: (point.y / 100) * size,
  }), [size]);

  // Interpolate along a set of points using Catmull-Rom for smooth curves
  const interpolatePoints = useCallback((points: StrokePoint[], t: number) => {
    if (points.length < 2) return points[0] || { x: 0, y: 0 };
    const totalSeg = points.length - 1;
    const raw = t * totalSeg;
    const seg = Math.min(Math.floor(raw), totalSeg - 1);
    const local = raw - seg;

    const p0 = points[Math.max(0, seg - 1)];
    const p1 = points[seg];
    const p2 = points[Math.min(totalSeg, seg + 1)];
    const p3 = points[Math.min(totalSeg, seg + 2)];

    // Catmull-Rom interpolation
    const tt = local, ttt = tt * tt, tttt = ttt * tt;
    return {
      x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * tt + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * ttt + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * tttt),
      y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * tt + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * ttt + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * tttt),
    };
  }, []);

  // Draw a thick brush stroke on a context (used for masking)
  const drawBrushStroke = useCallback((
    ctx: CanvasRenderingContext2D,
    stroke: Stroke,
    progress: number, // 0-1
    brushSize: number,
  ) => {
    if (stroke.points.length === 0 || progress <= 0) return;

    if (stroke.type === 'dot') {
      if (progress > 0.3) {
        const p = toCanvas(stroke.points[0]);
        const scale = Math.min(1, (progress - 0.3) / 0.7);
        ctx.beginPath();
        ctx.arc(p.x, p.y, brushSize * 0.8 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // For curves and lines, draw a thick path by stamping circles along the interpolated path
    const steps = Math.max(40, Math.floor(progress * 80));
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * progress;
      const raw = interpolatePoints(stroke.points, Math.min(t, 1));
      const p = toCanvas(raw);
      ctx.beginPath();
      ctx.arc(p.x, p.y, brushSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [toCanvas, interpolatePoints]);

  // Main render
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !strokeOrder) return;

    const w = size;
    const h = size;
    const fontSize = w * 0.65;
    const fontFamily = '"Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif';
    const brushSize = w * 0.14; // thick brush to fully cover letter width

    // Clear
    ctx.clearRect(0, 0, w, h);

    // 1) Draw faint guide letter
    ctx.save();
    ctx.font = `${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'hsl(var(--primary) / 0.1)';
    ctx.fillText(letter, w / 2, h / 2 + h * 0.03);
    ctx.restore();

    // 2) Create offscreen canvas for the mask (brush strokes)
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = canvas.width;
    maskCanvas.height = canvas.height;
    const maskCtx = maskCanvas.getContext('2d')!;
    maskCtx.scale(dpr, dpr);
    maskCtx.fillStyle = 'white';

    // Draw all completed strokes as full brush
    for (let i = 0; i < currentStrokeIndex; i++) {
      drawBrushStroke(maskCtx, strokeOrder.strokes[i], 1, brushSize);
    }
    // Draw current stroke with partial progress
    if (currentStrokeIndex < strokeOrder.strokes.length) {
      drawBrushStroke(maskCtx, strokeOrder.strokes[currentStrokeIndex], strokeProgress, brushSize);
    }

    // 3) Create offscreen canvas for the fully rendered letter
    const letterCanvas = document.createElement('canvas');
    letterCanvas.width = canvas.width;
    letterCanvas.height = canvas.height;
    const letterCtx = letterCanvas.getContext('2d')!;
    letterCtx.scale(dpr, dpr);
    letterCtx.font = `${fontSize}px ${fontFamily}`;
    letterCtx.textAlign = 'center';
    letterCtx.textBaseline = 'middle';
    letterCtx.fillStyle = 'hsl(var(--primary))';
    letterCtx.fillText(letter, w / 2, h / 2 + h * 0.03);

    // 4) Composite: only show the letter where the brush mask exists
    letterCtx.globalCompositeOperation = 'destination-in';
    letterCtx.drawImage(maskCanvas, 0, 0);

    // 5) Draw the composited result onto the main canvas
    ctx.drawImage(letterCanvas, 0, 0, canvas.width, canvas.height, 0, 0, w, h);

    // 6) Draw the brush tip indicator on the current stroke
    if (currentStrokeIndex < strokeOrder.strokes.length && strokeProgress > 0.01 && strokeProgress < 0.99) {
      const stroke = strokeOrder.strokes[currentStrokeIndex];
      if (stroke.type !== 'dot') {
        const raw = interpolatePoints(stroke.points, Math.min(strokeProgress, 1));
        const p = toCanvas(raw);
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'hsl(var(--gold))';
        ctx.shadowColor = 'hsl(var(--gold))';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.restore();
      }
    }
  }, [strokeOrder, currentStrokeIndex, strokeProgress, size, letter, dpr, drawBrushStroke, interpolatePoints, toCanvas]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying || !strokeOrder || isComplete) return;

    const animate = () => {
      setStrokeProgress(prev => {
        const newProgress = prev + 0.015;
        if (newProgress >= 1) {
          if (currentStrokeIndex < strokeOrder.strokes.length - 1) {
            setCurrentStrokeIndex(i => i + 1);
            return 0;
          } else {
            setIsPlaying(false);
            setIsComplete(true);
            triggerHaptic('success');
            onComplete?.();
            return 1;
          }
        }
        return newProgress;
      });
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, strokeOrder, currentStrokeIndex, isComplete, onComplete]);

  // Re-render on state change
  useEffect(() => { render(); }, [render]);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);
    render();
  }, [size, dpr, render]);

  const reset = () => {
    setCurrentStrokeIndex(0);
    setStrokeProgress(0);
    setIsComplete(false);
    setIsPlaying(false);
    triggerHaptic('light');
  };

  const skipToEnd = () => {
    if (strokeOrder) {
      setCurrentStrokeIndex(strokeOrder.strokes.length - 1);
      setStrokeProgress(1);
      setIsComplete(true);
      setIsPlaying(false);
    }
  };

  const togglePlay = () => {
    if (isComplete) {
      reset();
      setTimeout(() => setIsPlaying(true), 100);
    } else {
      setIsPlaying(!isPlaying);
    }
    triggerHaptic('light');
  };

  if (!strokeOrder) {
    return (
      <div className={cn("flex flex-col items-center gap-3", className)}>
        <div
          className="bg-card rounded-xl border border-border flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <span className="font-arabic text-6xl text-primary">{letter}</span>
        </div>
        <p className="text-xs text-muted-foreground">Stroke guide not available</p>
      </div>
    );
  }

  const totalStrokes = strokeOrder.strokes.length;

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      {/* Stroke progress dots */}
      <div className="flex items-center gap-1.5">
        {strokeOrder.strokes.map((_, index) => (
          <div
            key={index}
            className={cn(
              "w-2 h-2 rounded-full transition-all duration-300",
              index < currentStrokeIndex
                ? "bg-primary"
                : index === currentStrokeIndex && strokeProgress > 0
                  ? "bg-primary/50 scale-125"
                  : "bg-muted"
            )}
          />
        ))}
      </div>

      {/* Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="bg-card rounded-2xl border-2 border-primary/20"
          style={{ width: size, height: size }}
        />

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
        <Button variant="outline" size="sm" onClick={reset} className="gap-1">
          <RotateCcw className="w-4 h-4" />
        </Button>
        <Button
          variant={isPlaying ? "secondary" : "default"}
          size="sm"
          onClick={togglePlay}
          className="gap-1 min-w-[80px]"
        >
          {isPlaying ? (
            <><Pause className="w-4 h-4" /> Pause</>
          ) : isComplete ? (
            <><Play className="w-4 h-4" /> Replay</>
          ) : (
            <><Play className="w-4 h-4" /> Play</>
          )}
        </Button>
        <Button variant="outline" size="sm" onClick={skipToEnd} disabled={isComplete} className="gap-1">
          <SkipForward className="w-4 h-4" />
        </Button>
      </div>

      {/* Stroke count */}
      <p className="text-xs text-muted-foreground">
        Stroke {Math.min(currentStrokeIndex + 1, totalStrokes)} of {totalStrokes}
      </p>
    </div>
  );
};

export default StrokeOrderAnimation;
