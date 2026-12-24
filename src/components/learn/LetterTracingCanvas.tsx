import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Eraser, Check, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { ArabicLetter } from '@/data/arabicAlphabet';
import StrokeOrderAnimation from './StrokeOrderAnimation';
import ConfettiEffect from './ConfettiEffect';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

interface LetterTracingCanvasProps {
  letter: ArabicLetter;
  onComplete?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  onPrevious?: (() => void) | undefined;
  hasNext?: boolean | undefined;
  hasPrevious?: boolean | undefined;
}

const LetterTracingCanvas: React.FC<LetterTracingCanvasProps> = ({
  letter,
  onComplete,
  onNext,
  onPrevious,
  hasNext = false,
  hasPrevious = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [showStrokeAnimation, setShowStrokeAnimation] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const getCanvasContext = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCanvasContext();
    if (!canvas || !ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    triggerHaptic('light');
  }, [getCanvasContext]);

  const drawGuide = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCanvasContext();
    if (!canvas || !ctx) return;

    // Clear canvas first
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (showGuide) {
      // Draw the letter as a faded guide
      ctx.save();
      ctx.font = '180px "Amiri", "Traditional Arabic", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(139, 92, 246, 0.15)'; // primary color with low opacity
      ctx.fillText(letter.letter, canvas.width / 2, canvas.height / 2);
      ctx.restore();
    }

    // Draw baseline guides
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.1)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    
    // Horizontal center line
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
    
    // Vertical center line
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    
    ctx.restore();
  }, [getCanvasContext, letter.letter, showGuide]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Set canvas size for high DPI displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }

    drawGuide();
  }, [drawGuide]);

  // Reset stroke animation when letter changes
  useEffect(() => {
    setShowStrokeAnimation(false);
  }, [letter]);

  useEffect(() => {
    drawGuide();
  }, [letter, showGuide, drawGuide]);

  const getCoordinates = (e: React.TouchEvent | React.MouseEvent): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    
    if ('touches' in e) {
      const touch = e.touches[0];
      if (!touch) return null;
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  };

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    setIsDrawing(true);
    lastPoint.current = coords;
    triggerHaptic('light');
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    if (!isDrawing) return;

    const coords = getCoordinates(e);
    const ctx = getCanvasContext();
    if (!coords || !ctx || !lastPoint.current) return;

    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(coords.x, coords.y);
    ctx.strokeStyle = 'hsl(var(--primary))';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPoint.current = coords;
    setHasDrawn(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    lastPoint.current = null;
  };

  const handleComplete = () => {
    triggerHaptic('success');
    setShowCelebration(true);
    onComplete?.();
  };

  const handleCelebrationComplete = () => {
    setShowCelebration(false);
    clearCanvas();
    onNext?.();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Celebration Effect */}
      <ConfettiEffect show={showCelebration} onComplete={handleCelebrationComplete} />
      
      {/* Letter info */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground mb-1">Trace the letter</p>
        <div className="flex items-center justify-center gap-3">
          <span className="font-arabic text-4xl text-primary">{letter.letter}</span>
          <span className="text-lg font-medium">{letter.name}</span>
        </div>
      </div>

      {/* Stroke Order Animation Modal */}
      {showStrokeAnimation && (
        <div className="bg-gradient-to-b from-primary/5 to-transparent rounded-xl p-4 border border-primary/20 animate-fade-in">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-primary">Stroke Order</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowStrokeAnimation(false)}
              className="h-7 px-2 text-xs"
            >
              Close
            </Button>
          </div>
          <StrokeOrderAnimation
            letterId={letter.id}
            letter={letter.letter}
            size={180}
            autoPlay={true}
          />
        </div>
      )}

      {/* Canvas container */}
      <div className="relative bg-card rounded-2xl border-2 border-dashed border-primary/30 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full aspect-square touch-none cursor-crosshair"
          style={{ touchAction: 'none' }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          onTouchCancel={stopDrawing}
        />
        
        {/* Hint overlay when empty */}
        {!hasDrawn && !showStrokeAnimation && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-muted-foreground/50 text-sm">Draw here</p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={clearCanvas}
            className="gap-1"
          >
            <Eraser className="w-4 h-4" />
            Clear
          </Button>
          <Button
            variant={showStrokeAnimation ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowStrokeAnimation(!showStrokeAnimation)}
            className="gap-1"
          >
            <Play className="w-4 h-4" />
            Strokes
          </Button>
        </div>
        
        <Button
          variant="gold"
          size="sm"
          onClick={handleComplete}
          disabled={!hasDrawn}
          className={cn(
            "gap-1 transition-all",
            !hasDrawn && "opacity-40"
          )}
        >
          <Check className="w-4 h-4" />
          Done
        </Button>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between pt-2 border-t border-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={onPrevious}
          disabled={!hasPrevious}
          className="gap-1"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onNext}
          disabled={!hasNext}
          className="gap-1"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Tips */}
      <div className="bg-primary/5 rounded-xl p-3 text-sm">
        <p className="font-medium text-primary mb-1">Writing Tips:</p>
        <ul className="text-muted-foreground space-y-1 text-xs">
          <li>• Arabic is written from right to left</li>
          <li>• Follow the guide to learn the correct stroke order</li>
          <li>• Practice slowly first, then build speed</li>
        </ul>
      </div>
    </div>
  );
};

export default LetterTracingCanvas;
