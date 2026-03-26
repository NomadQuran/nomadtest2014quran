import React, { useState, useMemo } from 'react';
import { CheckCircle, XCircle, BookOpen } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { tajweedRules, TajweedRule } from '@/data/tajweedRules';

interface TajweedQuizCardProps {
  onCorrect: () => void;
  onIncorrect: () => void;
}

const TajweedQuizCard: React.FC<TajweedQuizCardProps> = ({ onCorrect, onIncorrect }) => {
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  // Pick a random rule and generate choices
  const question = useMemo(() => {
    const rule = tajweedRules[Math.floor(Math.random() * tajweedRules.length)];
    const example = rule.examples[Math.floor(Math.random() * rule.examples.length)];

    // Get 3 wrong rule names (unique)
    const otherRules = tajweedRules
      .filter(r => r.id !== rule.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const options = [
      ...otherRules.map(r => ({ name: r.name, arabicName: r.arabicName, correct: false })),
      { name: rule.name, arabicName: rule.arabicName, correct: true },
    ].sort(() => Math.random() - 0.5);

    const correctIndex = options.findIndex(o => o.correct);

    return { rule, example, options, correctIndex };
  }, []);

  const handleChoice = (index: number) => {
    if (showResult) return;
    setSelectedChoice(index);
    setShowResult(true);

    const isCorrect = index === question.correctIndex;
    setTimeout(() => {
      if (isCorrect) onCorrect();
      else onIncorrect();
    }, 1800);
  };

  return (
    <div className="space-y-5">
      {/* Arabic example */}
      <Card className="p-6 text-center">
        <p className="text-xs text-muted-foreground mb-1 flex items-center justify-center gap-1">
          <BookOpen className="w-3 h-3" />
          {question.example.surah && `${question.example.surah}${question.example.ayah ? ` : ${question.example.ayah}` : ''}`}
        </p>
        <p className="text-3xl leading-loose font-arabic" dir="rtl" style={{ fontFamily: "'KFGQPC Uthmanic Script HAFS', 'Traditional Arabic', serif" }}>
          {question.example.arabic}
        </p>
        <p className="text-xs text-muted-foreground mt-3 italic">
          {question.example.explanation}
        </p>
      </Card>

      <p className="text-sm font-medium text-center text-muted-foreground">
        Which tajweed rule applies here?
      </p>

      {/* Choices */}
      <div className="space-y-3">
        {question.options.map((option, i) => {
          const isSelected = selectedChoice === i;
          const isCorrectOption = i === question.correctIndex;

          return (
            <button
              key={i}
              onClick={() => handleChoice(i)}
              disabled={showResult}
              className={cn(
                'w-full text-left p-4 rounded-xl border-2 transition-all',
                !showResult && 'border-border hover:border-primary/50 bg-card',
                showResult && isCorrectOption && 'border-primary bg-primary/10',
                showResult && isSelected && !isCorrectOption && 'border-destructive bg-destructive/10',
                showResult && !isSelected && !isCorrectOption && 'opacity-50',
              )}
            >
              <div className="flex items-center gap-3">
                <span className={cn(
                  "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold",
                  showResult && isCorrectOption && 'border-primary text-primary',
                  showResult && isSelected && !isCorrectOption && 'border-destructive text-destructive',
                  !showResult && 'border-muted-foreground/30'
                )}>
                  {showResult && isCorrectOption ? <CheckCircle className="w-4 h-4" /> :
                   showResult && isSelected && !isCorrectOption ? <XCircle className="w-4 h-4" /> :
                   String.fromCharCode(65 + i)}
                </span>
                <div>
                  <p className="font-medium text-sm">{option.name}</p>
                  <p className="text-xs text-muted-foreground" dir="rtl">{option.arabicName}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Show rule details after answer */}
      {showResult && (
        <Card className="p-4 bg-muted/30 animate-fade-in">
          <p className="text-xs font-semibold text-primary mb-1">{question.rule.name} ({question.rule.arabicName})</p>
          <p className="text-xs text-muted-foreground">{question.rule.definition}</p>
        </Card>
      )}
    </div>
  );
};

export default TajweedQuizCard;
