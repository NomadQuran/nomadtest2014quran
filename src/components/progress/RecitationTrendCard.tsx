import React, { useEffect, useState } from 'react';
import { Mic } from 'lucide-react';
import { useProfile } from '@/context/ProfileContext';
import { loadAttempts, type AttemptSummary } from '@/lib/ai/recitationCheck';
import { cn } from '@/lib/utils';

const tone = (value: number) =>
  value >= 85 ? 'text-emerald-400' : value >= 60 ? 'text-amber-400' : 'text-red-400';

/** Recent recitation checks, newest first, with the letter and Tajweed scores. */
const RecitationTrendCard: React.FC = () => {
  const { user } = useProfile();
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    void loadAttempts(user.id, 10).then(setAttempts);
  }, [user?.id]);

  if (!user || attempts.length === 0) return null;

  const average = Math.round(attempts.reduce((sum, a) => sum + a.letterScore, 0) / attempts.length);

  return (
    <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Recitation checks</h3>
        </div>
        <span className={cn('text-sm font-bold', tone(average))}>{average} avg</span>
      </div>

      <div className="space-y-1.5">
        {attempts.map((attempt) => (
          <div key={attempt.id} className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {attempt.surah}:{attempt.ayah}
            </span>
            <span className="flex items-center gap-3">
              <span className={tone(attempt.letterScore)}>{attempt.letterScore} letters</span>
              <span className={tone(attempt.ruleScore)}>{attempt.ruleScore} tajweed</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RecitationTrendCard;
