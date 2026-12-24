import React from 'react';
import { Link } from '@/lib/router-compat';
import { Bookmark } from 'lucide-react';
import { SurahInfo } from '@/types/quran';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface SurahCardProps {
  surah: SurahInfo;
  progress?: number | undefined;
  index: number;
  isBookmarked?: boolean | undefined;
  onToggleBookmark?: ((surahNumber: number) => void) | undefined;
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
        data-opc="surah-card"
        className="group relative rounded-xl p-3 shadow-soft hover-lift border overflow-hidden"
        style={{ 
          backgroundColor: 'hsl(var(--surah-theme-card-bg, var(--custom-surah-card, var(--custom-card))) / calc(calc(0.95 * var(--opacity-surah-card, 1)) * var(--surah-theme-card-bg-a, 1)))',
          borderColor: 'hsl(var(--surah-theme-card-border, var(--border)) / calc(calc(0.6 * var(--opacity-surah-card, 1)) * var(--surah-theme-card-border-a, 1)))',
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
            <div
              className="absolute inset-0 rounded-lg rotate-45 group-hover:rotate-[55deg] transition-transform duration-300"
              style={{
                backgroundColor: isBookmarked
                  ? 'hsl(var(--surah-theme-card-badge-bm, var(--gold)) / var(--surah-theme-card-badge-bm-a, 1))'
                  : 'hsl(var(--surah-theme-card-badge, var(--primary)) / var(--surah-theme-card-badge-a, 1))',
              }}
            />
            <span
              className="relative font-semibold text-xs"
              style={{ color: 'hsl(var(--surah-theme-card-badge-text, var(--primary-foreground)) / var(--surah-theme-card-badge-text-a, 1))' }}
            >
              {surah.number}
            </span>
          </div>
          
          {/* Surah info - flex grow */}
          <div className="flex-1 min-w-0">
            <h3
              className="font-semibold text-sm leading-tight"
              style={{ color: 'hsl(var(--surah-theme-card-title, var(--foreground)) / var(--surah-theme-card-title-a, 1))' }}
            >
              {surah.englishName}
            </h3>
            <p
              className="text-xs leading-snug"
              style={{ color: 'hsl(var(--surah-theme-card-subtitle, var(--muted-foreground)) / var(--surah-theme-card-subtitle-a, 1))' }}
            >
              {surah.englishNameTranslation} • {surah.numberOfAyahs} verses
            </p>
          </div>
          
          {/* Arabic name, badge, and bookmark */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex flex-col items-end gap-0.5">
              <p
                className="font-arabic text-lg transition-colors leading-tight"
                style={{
                  color: isBookmarked
                    ? 'hsl(var(--surah-theme-card-arabic-bm, var(--gold)) / var(--surah-theme-card-arabic-bm-a, 1))'
                    : 'hsl(var(--surah-theme-card-arabic, var(--primary)) / var(--surah-theme-card-arabic-a, 1))',
                }}
              >
                {surah.name}
              </p>
              <Badge 
                variant="secondary" 
                className="text-[9px] px-1.5 py-0 h-3.5 border-0"
                style={{
                  backgroundColor: 'hsl(var(--surah-theme-card-rev-bg, var(--primary)) / calc(0.18 * var(--surah-theme-card-rev-bg-a, 1)))',
                  color: 'hsl(var(--surah-theme-card-rev-text, var(--primary)) / var(--surah-theme-card-rev-text-a, 1))',
                }}
              >
                {surah.revelationType}
              </Badge>
            </div>
            <button
              onClick={handleBookmarkClick}
              className="p-1 rounded-lg hover:bg-background/50 transition-colors"
            >
              <Bookmark 
                className={cn("w-4 h-4 transition-all duration-300", isBookmarked && "fill-current")}
                style={{
                  color: isBookmarked
                    ? 'hsl(var(--surah-theme-card-bookmark-active, var(--gold)) / var(--surah-theme-card-bookmark-active-a, 1))'
                    : 'hsl(var(--surah-theme-card-bookmark, var(--muted-foreground)) / var(--surah-theme-card-bookmark-a, 1))',
                }}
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
