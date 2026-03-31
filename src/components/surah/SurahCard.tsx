import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { SurahInfo } from '@/types/quran';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface SurahCardProps {
  surah: SurahInfo;
  progress?: number;
  index: number;
  isBookmarked?: boolean;
  onToggleBookmark?: (surahNumber: number) => void;
}

const SurahCard: React.FC<SurahCardProps> = ({ surah, progress = 0, index, isBookmarked = false, onToggleBookmark }) => {
  const handleBookmarkClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleBookmark?.(surah.number);
  };

  return (
    <Link
      to={`/surah/${surah.number}`}
      className="block w-full"
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      <div 
        className={cn(
          "group relative rounded-xl p-3 shadow-soft hover:shadow-card transition-colors duration-200 border border-border/50 hover:border-primary/30 overflow-hidden",
          isBookmarked && "border-gold/50 hover:border-gold shadow-[0_4px_20px_-4px_hsl(var(--gold)/0.3)]"
        )}
        style={{ 
          backgroundColor: isBookmarked 
            ? 'hsl(var(--custom-surah-card, var(--custom-card)))' 
            : 'hsl(var(--custom-surah-card, var(--custom-card)) / 0.85)' 
        }}
      >
        {/* Progress indicator */}
        {progress > 0 && (
          <div 
            className="absolute bottom-0 left-0 h-0.5 bg-gold-gradient rounded-bl-xl transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        )}
        
        <div className="flex items-center gap-3 min-h-[48px]">
          {/* Surah number */}
          <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
            <div className={cn(
              "absolute inset-0 rounded-lg rotate-45 group-hover:rotate-[55deg] transition-transform duration-300",
              isBookmarked ? "bg-gold-gradient" : "bg-islamic"
            )} />
            <span className="relative text-primary-foreground font-semibold text-xs">
              {surah.number}
            </span>
          </div>
          
          {/* Surah info - flex grow */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm text-foreground leading-tight">
              {surah.englishName}
            </h3>
            <p className="text-xs text-muted-foreground leading-snug">
              {surah.englishNameTranslation} • {surah.numberOfAyahs} verses
            </p>
          </div>
          
          {/* Arabic name, badge, and bookmark */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex flex-col items-end gap-0.5">
              <p className={cn(
                "font-arabic text-lg transition-colors leading-tight",
                isBookmarked ? "text-gold" : "text-primary group-hover:text-gold"
              )}>
                {surah.name}
              </p>
              <Badge 
                variant="secondary" 
                className={cn(
                  "text-[9px] px-1.5 py-0 h-3.5",
                  surah.revelationType === 'Meccan' 
                    ? "bg-primary/15 text-primary" 
                    : "bg-secondary/15 text-secondary"
                )}
              >
                {surah.revelationType}
              </Badge>
            </div>
            <button
              onClick={handleBookmarkClick}
              className="p-1 rounded-lg hover:bg-background/50 transition-colors"
            >
              <Bookmark 
                className={cn(
                  "w-4 h-4 transition-all duration-300",
                  isBookmarked 
                    ? "fill-gold text-gold" 
                    : "text-muted-foreground hover:text-gold"
                )} 
              />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
};

// Memoize to prevent re-renders when parent state changes but props are same
export default React.memo(SurahCard);
