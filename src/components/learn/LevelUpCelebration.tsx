import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LevelUpCelebrationProps {
  level: number;
  show: boolean;
  onComplete: () => void;
}

const LevelUpCelebration: React.FC<LevelUpCelebrationProps> = ({ level, show, onComplete }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  const handleDismiss = () => {
    setVisible(false);
    onComplete();
  };

  if (!visible) return null;

  return (
    <div 
      className="fixed inset-x-4 top-20 z-50 flex justify-center pointer-events-auto"
      onClick={handleDismiss}
    >
      <div className="animate-scale-in relative bg-gradient-to-r from-gold via-amber-400 to-yellow-500 rounded-2xl p-4 shadow-xl max-w-sm w-full cursor-pointer">
        {/* Dismiss button */}
        <button 
          onClick={handleDismiss}
          className="absolute top-2 right-2 text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
        
        {/* Content */}
        <div className="flex items-center gap-4">
          <div className="bg-white/20 backdrop-blur-sm rounded-full p-3">
            <Star className="w-8 h-8 text-white fill-white" />
          </div>
          <div className="flex-1">
            <p className="text-white/80 text-sm font-medium">Level Up!</p>
            <p className="text-white text-2xl font-bold">Level {level}</p>
          </div>
        </div>
        
        <p className="text-white/70 text-xs mt-2 text-center">Tap to dismiss</p>
      </div>
    </div>
  );
};

export default LevelUpCelebration;
