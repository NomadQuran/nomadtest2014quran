import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';
import { getStrokeOrder, Stroke, StrokePoint } from '@/data/arabicStrokeOrders';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface StrokeOrderAnimationProps {
  letterId: string;
  letter: string;
  size?: number | undefined;
  autoPlay?: boolean | undefined;
  onComplete?: (() => void) | undefined;
  className?: string | undefined;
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

  const getCanvasContext = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  }, []);

  // Convert percentage coordinates to canvas pixels
  const toCanvasCoords = useCallback((point: StrokePoint): StrokePoint => {
    return {
      x: (point.x / 100) * size,
      y: (point.y / 100) * size,
    };
  }, [size]);

  // Draw the faded letter guide
  const drawGuide = useCallback(() => {
    const ctx = getCanvasContext();
    if (!ctx) return;

    ctx.save();
    ctx.font = `${size * 0.7}px "Amiri", "Traditional Arabic", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(139, 92, 246, 0.1)';
    ctx.fillText(letter, size / 2, size / 2);
    ctx.restore();
  }, [getCanvasContext, letter, size]);

  // Draw a single stroke up to a certain progress (0-1)
  const drawStroke = useCallback((stroke: Stroke, progress: number, isActive: boolean) => {
    const ctx = getCanvasContext();
    if (!ctx || stroke.points.length === 0) return;

    const points = stroke.points.map(toCanvasCoords);

    if (stroke.type === 'dot') {
      if (progress > 0.5) {
        const point = points[0];
        const dotSize = isActive ? 8 : 6;
        
        // Animate dot appearing
        const scale = Math.min(1, (progress - 0.5) * 4);
        
        ctx.save();
        ctx.beginPath();
        ctx.arc(point!.x, point!.y, dotSize * scale, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.7)';
        ctx.fill();
        
        // Add glow effect for active dot
        if (isActive && scale === 1) {
          ctx.shadowColor = 'hsl(var(--primary))';
          ctx.shadowBlur = 10;
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    // For lines and curves
    if (points.length < 2) return;

    const totalPoints = points.length - 1;
    const currentProgress = progress * totalPoints;
    const fullSegments = Math.floor(currentProgress);
    const partialProgress = currentProgress - fullSegments;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);

    if (stroke.type === 'curve' && points.length >= 3) {
      // Use smooth Catmull-Rom style interpolation for curves
      const drawSmoothSegments = (upToSegment: number, partial: number) => {
        for (let i = 0; i <= upToSegment && i < totalPoints; i++) {
          const p0 = points[Math.max(0, i - 1)];
          const p1 = points[i];
          const p2 = points[Math.min(totalPoints, i + 1)];
          const p3 = points[Math.min(totalPoints, i + 2)];

          const segProgress = (i < upToSegment) ? 1 : partial;

          // Calculate control points for smooth curve
          const cp1x = p1!.x + (p2!.x - p0!.x) / 6;
          const cp1y = p1!.y + (p2!.y - p0!.y) / 6;
          const cp2x = p2!.x - (p3!.x - p1!.x) / 6;
          const cp2y = p2!.y - (p3!.y - p1!.y) / 6;

          if (segProgress >= 1) {
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2!.x, p2!.y);
          } else {
            // Subdivide bezier at segProgress using De Casteljau
            const t = segProgress;
            const ax = p1!.x + (cp1x - p1!.x) * t;
            const ay = p1!.y + (cp1y - p1!.y) * t;
            const bx = cp1x + (cp2x - cp1x) * t;
            const by = cp1y + (cp2y - cp1y) * t;
            const cx = cp2x + (p2!.x - cp2x) * t;
            const cy = cp2y + (p2!.y - cp2y) * t;
            const dx = ax + (bx - ax) * t;
            const dy = ay + (by - ay) * t;
            const ex = bx + (cx - bx) * t;
            const ey = by + (cy - by) * t;
            const fx = dx + (ex - dx) * t;
            const fy = dy + (ey - dy) * t;
            ctx.bezierCurveTo(ax, ay, dx, dy, fx, fy);
          }
        }
      };
      drawSmoothSegments(fullSegments, partialProgress);
    } else {
      // Draw full segments as straight lines
      for (let i = 0; i < fullSegments && i < totalPoints; i++) {
        ctx.lineTo(points[i + 1]!.x, points[i + 1]!.y);
      }

      // Draw partial segment
      if (fullSegments < totalPoints) {
        const startPoint = points[fullSegments];
        const endPoint = points[fullSegments + 1];
        const partialX = startPoint!.x + (endPoint!.x - startPoint!.x) * partialProgress;
        const partialY = startPoint!.y + (endPoint!.y - startPoint!.y) * partialProgress;
        ctx.lineTo(partialX, partialY);
      }
    }

    ctx.strokeStyle = isActive ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.7)';
    ctx.lineWidth = isActive ? 6 : 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isActive) {
      ctx.shadowColor = 'hsl(var(--primary))';
      ctx.shadowBlur = 8;
    }

    ctx.stroke();
    ctx.restore();

    // Draw arrow head for active stroke
    if (isActive && progress > 0.1 && progress < 1) {
      const lastIndex = Math.min(fullSegments + 1, totalPoints);
      const prevIndex = Math.max(0, lastIndex - 1);
      
      let currentX, currentY;
      if (fullSegments < totalPoints) {
        const startPoint = points[fullSegments];
        const endPoint = points[fullSegments + 1];
        currentX = startPoint!.x + (endPoint!.x - startPoint!.x) * partialProgress;
        currentY = startPoint!.y + (endPoint!.y - startPoint!.y) * partialProgress;
      } else {
        currentX = points[totalPoints]!.x;
        currentY = points[totalPoints]!.y;
      }

      const prevPoint = points[prevIndex];
      const angle = Math.atan2(currentY - prevPoint!.y, currentX - prevPoint!.x);

      // Draw direction indicator (small circle at current position)
      ctx.save();
      ctx.beginPath();
      ctx.arc(currentX, currentY, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'hsl(var(--gold))';
      ctx.shadowColor = 'hsl(var(--gold))';
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.restore();
    }
  }, [getCanvasContext, toCanvasCoords]);

  // Render the full canvas state
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCanvasContext();
    if (!canvas || !ctx || !strokeOrder) return;

    // Clear canvas
    ctx.clearRect(0, 0, size, size);

    // Draw guide
    drawGuide();

    // Draw completed strokes
    for (let i = 0; i < currentStrokeIndex; i++) {
      drawStroke(strokeOrder.strokes[i]!, 1, false);
    }

    // Draw current stroke with progress
    if (currentStrokeIndex < strokeOrder.strokes.length) {
      drawStroke(strokeOrder.strokes[currentStrokeIndex]!, strokeProgress, true);
    }
  }, [getCanvasContext, strokeOrder, currentStrokeIndex, strokeProgress, size, drawGuide, drawStroke]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying || !strokeOrder || isComplete) return;

    const animate = () => {
      setStrokeProgress(prev => {
        const newProgress = prev + 0.02; // Animation speed
        
        if (newProgress >= 1) {
          // Move to next stroke
          if (currentStrokeIndex < strokeOrder.strokes.length - 1) {
            setCurrentStrokeIndex(i => i + 1);
            return 0;
          } else {
            // Animation complete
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
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, strokeOrder, currentStrokeIndex, isComplete, onComplete]);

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
    setCurrentStrokeIndex(0);
    setStrokeProgress(0);
    setIsComplete(false);
    setIsPlaying(false);
    triggerHaptic('light');
  };

  // Skip to end
  const skipToEnd = () => {
    if (strokeOrder) {
      setCurrentStrokeIndex(strokeOrder.strokes.length - 1);
      setStrokeProgress(1);
      setIsComplete(true);
      setIsPlaying(false);
    }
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

  if (!strokeOrder) {
    return (
      <div className={cn("flex flex-col items-center gap-3", className)}>
        <div 
          className="bg-card rounded-xl border border-border flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <span className="font-arabic text-6xl text-primary">{letter}</span>
        </div>
        <p className="text-xs text-muted-foreground">Stroke order not available</p>
      </div>
    );
  }

  const totalStrokes = strokeOrder.strokes.length;

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      {/* Stroke progress indicator */}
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

      {/* Stroke count */}
      <p className="text-xs text-muted-foreground">
        Stroke {Math.min(currentStrokeIndex + 1, totalStrokes)} of {totalStrokes}
      </p>
    </div>
  );
};

export default StrokeOrderAnimation;
