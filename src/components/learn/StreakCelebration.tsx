import React, { useEffect, useState } from 'react';
import { Flame, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StreakCelebrationProps {
  streak: number;
  show: boolean;
  onComplete: () => void;
}

const StreakCelebration: React.FC<StreakCelebrationProps> = ({ streak, show, onComplete }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show && streak > 0 && streak % 5 === 0) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [show, streak, onComplete]);

  const handleDismiss = () => {
    setVisible(false);
    onComplete();
  };

  if (!visible) return null;

  const getMilestone = () => {
    if (streak >= 25) return { emoji: '🏆', title: 'Champion!', colors: 'from-yellow-400 to-orange-500' };
    if (streak >= 20) return { emoji: '👑', title: 'Royalty!', colors: 'from-purple-500 to-pink-500' };
    if (streak >= 15) return { emoji: '⚡', title: 'Unstoppable!', colors: 'from-cyan-400 to-blue-500' };
    if (streak >= 10) return { emoji: '🔥', title: 'On Fire!', colors: 'from-orange-500 to-red-500' };
    return { emoji: '✨', title: 'Amazing!', colors: 'from-primary to-primary/80' };
  };

  const milestone = getMilestone();

  return (
    <div 
      className="fixed inset-x-4 top-20 z-50 flex justify-center pointer-events-auto"
      onClick={handleDismiss}
    >
      <div className={cn(
        "animate-scale-in relative bg-gradient-to-r rounded-2xl p-4 shadow-xl max-w-sm w-full cursor-pointer",
        milestone.colors
      )}>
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
            <Flame className="w-8 h-8 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-white/80 text-sm font-medium">{milestone.emoji} {milestone.title}</p>
            <p className="text-white text-2xl font-bold">{streak} Day Streak!</p>
          </div>
        </div>
        
        <p className="text-white/70 text-xs mt-2 text-center">Tap to dismiss</p>
      </div>
    </div>
  );
};

export default StreakCelebration;
