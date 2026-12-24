import React, { useEffect, useState } from 'react';

interface ConfettiPiece {
  id: number;
  x: number;
  color: string;
  delay: number;
  size: number;
}

interface ConfettiEffectProps {
  show: boolean;
  onComplete?: (() => void) | undefined;
}

const ConfettiEffect: React.FC<ConfettiEffectProps> = ({ show, onComplete }) => {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    if (show) {
      const colors = [
        'hsl(38 70% 50%)', // gold
        'hsl(158 64% 32%)', // emerald
        'hsl(280 70% 50%)', // purple
        'hsl(200 70% 50%)', // blue
      ];

      // Fewer pieces for less intrusive effect
      const newPieces = Array.from({ length: 20 }, (_, i) => ({
        id: i,
        x: 30 + Math.random() * 40, // Centered burst
        color: colors[Math.floor(Math.random() * colors.length)]!,
        delay: Math.random() * 0.3,
        size: Math.random() * 6 + 3,
      }));

      setPieces(newPieces);

      const timer = setTimeout(() => {
        setPieces([]);
        onComplete?.();
      }, 1500); // Shorter duration

      return () => clearTimeout(timer);
    }
  return undefined;
}, [show, onComplete]);

  const handleDismiss = () => {
    setPieces([]);
    onComplete?.();
  };

  if (pieces.length === 0) return null;

  return (
    <div 
      className="fixed inset-0 pointer-events-auto z-50 overflow-hidden"
      onClick={handleDismiss}
    >
      {/* Localized confetti burst from top-center */}
      {pieces.map((piece) => (
        <div
          key={piece.id}
          className="absolute animate-confetti"
          style={{
            left: `${piece.x}%`,
            top: '-10px',
            width: piece.size,
            height: piece.size,
            backgroundColor: piece.color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            animationDelay: `${piece.delay}s`,
            animationDuration: '1.2s',
            transform: `rotate(${Math.random() * 360}deg)`,
          }}
        />
      ))}
    </div>
  );
};

export default ConfettiEffect;
