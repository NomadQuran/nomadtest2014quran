import React, { useMemo, useRef, useState } from 'react';
import { Play, Pause, Bookmark, CheckCircle2, Share2, BookOpen } from 'lucide-react';
import { toPng, getFontEmbedCSS } from 'html-to-image';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { incrementDailyChallengeProgress } from '@/data/dailyChallenges';
import { applyTajweedMode } from '@/lib/tajweedRender';
import { useTajweedFontVersion } from '@/hooks/useTajweedRender';
import ShareAyahDialog from './ShareAyahDialog';
import UmalTafsirSheet from './UmalTafsirSheet';

interface AyahCardProps {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  transliteration?: string;
  isTajweed?: boolean;
  index: number;
  isCurrentlyPlaying?: boolean;
  isRangePlaybackActive?: boolean;
  isPinned?: boolean;
  onTogglePin?: (ayahNumber: number) => void;
  skipAnimation?: boolean;
  /** Pre-computed from parent to avoid DOM reads in render */
  solidWhiteCard?: boolean;
  solidBeigeCard?: boolean;
  /** Ayah card background opacity (0-1) */
  ayahCardOpacity?: number;
  /** Pre-computed memorization level from parent to avoid O(n) lookups */
  memorizedLevel?: number;
  // Props lifted from contexts to avoid context subscriptions bypassing memo
  showTransliteration: boolean;
  showTranslation: boolean;
  useTajweed: boolean;
  /** 'dark' uses COLRv1 palette 1 in Chrome/Safari/Edge; 'light' uses COLRv1 default. */
  tajweedColorMode?: 'dark' | 'light';
  arabicFontSize: number;
  tajweedFontSize: number;
  onUpdateProgress: (surahNumber: number, ayahNumber: number, level: number) => void;
  isThisPlaying: boolean;
  isThisLoading: boolean;
  isCurrentAyah: boolean;
  onPlayAyah: (surahNumber: number, ayahNumber: number) => Promise<void>;
  onStopAudio: () => void;
  /** Hide the memorize/pin/share/play icon row (used in lesson plan). */
  hideActions?: boolean;
  /** Hide the ayah-number circle in the card header (used in lesson plan). */
  hideNumber?: boolean;
}

const AyahCard: React.FC<AyahCardProps> = ({
  surahNumber,
  ayahNumber,
  arabicText,
  translation,
  transliteration,
  isTajweed,
  index,
  isCurrentlyPlaying = false,
  isRangePlaybackActive = false,
  isPinned = false,
  onTogglePin,
  skipAnimation = false,
  solidWhiteCard = false,
  solidBeigeCard = false,
  ayahCardOpacity = 0.85,
  memorizedLevel,
  showTransliteration,
  showTranslation,
  useTajweed,
  tajweedColorMode = 'dark',
  arabicFontSize,
  tajweedFontSize,
  onUpdateProgress,
  isThisPlaying,
  isThisLoading,
  isCurrentAyah,
  onPlayAyah,
  onStopAudio,
  hideActions = false,
  hideNumber = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [tafsirOpen, setTafsirOpen] = useState(false);
  const [tafsirOpen, setTafsirOpen] = useState(false);
  // Use pre-computed level from parent (O(1)) instead of progress.find() (O(n))
  const level = memorizedLevel ?? 0;
  const isMemorized = level >= 1;
  const isMastered = level >= 5;

  const handlePlayPause = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isThisPlaying) {
      onStopAudio();
    } else {
      await onPlayAyah(surahNumber, ayahNumber);
    }
  };

  const handleToggleMemorized = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMemorized) {
      onUpdateProgress(surahNumber, ayahNumber, 0);
      toast.info('Removed from memorized');
    } else {
      onUpdateProgress(surahNumber, ayahNumber, 1);
      incrementDailyChallengeProgress('memorize');
      toast.success('Added to memorized! Practice in Learn mode', {
        action: {
          label: 'Practice',
          onClick: () => window.location.href = '/learn',
        },
      });
    }
  };

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTogglePin?.(ayahNumber);
    if (!isPinned) {
      toast.success('Added to the bookmark list', {
        action: {
          label: 'View Bookmarks',
          onClick: () => window.dispatchEvent(new CustomEvent('open-nomad-menu')),
        },
      });
    } else {
      toast.info('Removed from bookmarks');
    }
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShareOpen(true);
  };

  const handleShareExternal = async () => {
    const appUrl = `${window.location.origin}/surah/${surahNumber}?ayah=${ayahNumber}`;

    // Read theme colors from CSS variables
    const rootStyles = getComputedStyle(document.documentElement);
    const bgHsl = rootStyles.getPropertyValue('--background').trim();
    const cardHsl = rootStyles.getPropertyValue('--custom-ayah-card').trim() || rootStyles.getPropertyValue('--card').trim();
    const themeBg = bgHsl ? `hsl(${bgHsl})` : `hsl(${cardHsl || '0 0% 10%'})`;
    const themeCard = cardHsl ? `hsl(${cardHsl})` : themeBg;

    // Capture the card as an image
    let imageFile: File | undefined;
    if (cardRef.current) {
      try {
        // Let html-to-image fetch + inline the QCF font binaries as data URLs,
        // then append our @font-palette-values rules so the dark tajweed
        // palette is preserved in the captured PNG. Without the palette rules,
        // the font always renders with its default (light) palette inside the
        // SVG sandbox used by html-to-image.
        const embeddedFontCss = await getFontEmbedCSS(cardRef.current);
        const paletteRules =
          (document.getElementById('qcf-font-styles')?.textContent || '')
            .split('\n')
            .filter((line) => line.includes('@font-palette-values'))
            .join('\n');
        const dataUrl = await toPng(cardRef.current, {
          backgroundColor: themeBg,
          pixelRatio: 2,
          fontEmbedCSS: `${embeddedFontCss}\n${paletteRules}`,
          style: { 
            borderColor: 'transparent',
            backgroundColor: solidColor || themeCard,
            backdropFilter: 'none',
            opacity: '1',
          } as Partial<CSSStyleDeclaration>,
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        imageFile = new File([blob], `quran-${surahNumber}-${ayahNumber}.png`, { type: 'image/png' });
      } catch {
        // Fall through to link-only
      }
    }

    // Prevent messaging apps from generating a rich link preview by inserting
    // zero-width spaces into the URL. The URL still looks normal to readers,
    // but auto-link detectors (iMessage, WhatsApp, etc.) skip it.
    const noPreviewUrl = appUrl
      .replace('https://', 'https://\u200B')
      .replace(/\./g, '.\u200B');

    if (navigator.share) {
      try {
        if (imageFile && navigator.canShare?.({ files: [imageFile] })) {
          await navigator.share({
            files: [imageFile],
            title: `Quran ${surahNumber}:${ayahNumber}`,
            text: noPreviewUrl,
          });
        } else {
          await navigator.share({
            title: `Quran ${surahNumber}:${ayahNumber}`,
            url: appUrl,
          });
        }
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(appUrl);
      toast.success('Ayah link copied to clipboard');
    }
  };

  // Use props instead of DOM reads (lifted to parent)
  const isSolidOverride = solidWhiteCard || solidBeigeCard;
  const solidColor = solidWhiteCard ? '#ffffff' : solidBeigeCard ? '#e8dcc8' : undefined;
  const effectivePlainArabicFontSize = useTajweed && !isTajweed ? tajweedFontSize : arabicFontSize;
  const effectiveTajweedFontSizeRem = `${2.1 * tajweedFontSize}rem`;
  const isFatihaBismillah = surahNumber === 1 && ayahNumber === 1;

  // Tajweed font variant selection:
  // - Light toggle (default) → COLRv1 from quran.com (mustard/red/blue palette).
  // - Dark toggle → COLRv2 dark palette.
  // - Solid white/beige cards always force the Light (COLRv1) palette
  //   regardless of the tajweedColorMode setting, so colors stay legible on a
  //   bright background.
  // Routed through the centralized applyTajweedMode helper so every Quranic
  // ayah in the app uses the same render pipeline.
  const tajweedFontVersion = useTajweedFontVersion();
  const tajweedHtml = useMemo(() => {
    if (!isTajweed || !useTajweed) return arabicText;
    return applyTajweedMode(arabicText, surahNumber, tajweedColorMode, { forceLight: isSolidOverride });
  }, [isTajweed, useTajweed, arabicText, surahNumber, tajweedColorMode, isSolidOverride, tajweedFontVersion]);

  // Staggered fade-in caused visible "cards popping in" stutter on surah open,
  // especially with content-visibility reflow + backdrop-blur. Disable it.
  const shouldAnimate = false;
  const animationDelay = undefined;

  return (
    <div 
      ref={cardRef}
      data-opc="surah-ayah"
      className={cn(
        "rounded-2xl p-5 shadow-soft border-2 transition-[border-color,box-shadow] duration-300",
        shouldAnimate && "animate-fade-in-up",
        isCurrentlyPlaying && "shadow-lg",
        hideActions && "min-h-[280px] flex flex-col justify-center",
      )}
      style={{ 
        animationDelay,
        borderColor: isCurrentlyPlaying
          ? 'hsl(var(--primary) / calc(1 * var(--opacity-surah-ayah, 1)))'
          : `hsl(var(--surah-theme-ayah-border, var(--border)) / calc(calc(0.6 * var(--opacity-surah-ayah, 1)) * var(--surah-theme-ayah-border-a, 1)))`,
        backgroundColor: solidColor
            ? (isRangePlaybackActive && !isCurrentlyPlaying
              ? (solidWhiteCard ? 'rgba(255,255,255,calc(0.15 * var(--opacity-surah-ayah, 1)))' : 'rgba(232,220,200,calc(0.2 * var(--opacity-surah-ayah, 1)))')
              : solidColor)
            : isRangePlaybackActive && !isCurrentlyPlaying
              ? 'hsl(var(--primary) / calc(0.15 * var(--opacity-surah-ayah, 1)))'
              : `hsl(var(--surah-theme-ayah-bg, var(--custom-ayah-card)) / calc(calc(${ayahCardOpacity} * var(--opacity-surah-ayah, 1)) * var(--surah-theme-ayah-bg-a, 1)))`,
        contain: 'paint',
        isolation: 'isolate',
        ...(isSolidOverride && { color: '#1a1a1a' }),
      }}
    >
      {/* Header — hidden entirely when nothing to show */}
      {(!hideNumber || !hideActions) && (
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {!hideNumber && (
          <span 
            className="flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium"
            style={isSolidOverride ? {
              backgroundColor: solidWhiteCard ? 'rgba(0,0,0,0.1)' : 'rgba(74,55,40,0.15)',
              color: solidWhiteCard ? '#1a1a1a' : '#4a3728',
            } : {
              backgroundColor: isPinned
                ? 'hsl(var(--surah-theme-ayah-num-bg-pin, var(--gold)) / var(--surah-theme-ayah-num-bg-pin-a, 1))'
                : isMemorized
                  ? 'hsl(var(--surah-theme-ayah-num-bg-mem, var(--gold)) / calc(0.2 * var(--surah-theme-ayah-num-bg-mem-a, 1)))'
                  : 'hsl(var(--surah-theme-ayah-num-bg, var(--primary)) / calc(0.15 * var(--surah-theme-ayah-num-bg-a, 1)))',
              color: isPinned
                ? 'hsl(var(--surah-theme-ayah-num-text-pin, var(--primary-foreground)) / var(--surah-theme-ayah-num-text-pin-a, 1))'
                : isMemorized
                  ? 'hsl(var(--surah-theme-ayah-num-text-mem, var(--gold)) / var(--surah-theme-ayah-num-text-mem-a, 1))'
                  : 'hsl(var(--surah-theme-ayah-num-text, var(--primary)) / var(--surah-theme-ayah-num-text-a, 1))',
            }}
          >
            {ayahNumber}
          </span>
          )}
          {isMastered && (
            <CheckCircle2 className="w-5 h-5" style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728' } : { color: 'hsl(var(--surah-theme-ayah-mastered, var(--gold)) / var(--surah-theme-ayah-mastered-a, 1))' }} />
          )}
          {isMemorized && !isMastered && (
            <span 
              className="text-xs px-2 py-0.5 rounded-full"
              style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728', backgroundColor: solidWhiteCard ? 'rgba(0,0,0,0.08)' : 'rgba(74,55,40,0.12)' } : {
                color: 'hsl(var(--surah-theme-ayah-mem-badge-text, var(--gold)) / var(--surah-theme-ayah-mem-badge-text-a, 1))',
                backgroundColor: 'hsl(var(--surah-theme-ayah-mem-badge-bg, var(--gold)) / calc(0.18 * var(--surah-theme-ayah-mem-badge-bg-a, 1)))',
              }}
            >
              Memorized
            </span>
          )}
        </div>
        
        {!hideActions && (
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggleMemorized}
            className="h-8 w-8 hover:bg-transparent"
            style={isSolidOverride ? { color: isMemorized ? '#16a34a' : (solidWhiteCard ? '#1a1a1a' : '#4a3728') } : {
              color: isMemorized
                ? 'hsl(var(--surah-theme-ayah-icon-memorize-active, 142 71% 45%) / var(--surah-theme-ayah-icon-memorize-active-a, 1))'
                : 'hsl(var(--surah-theme-ayah-icon-memorize, var(--muted-foreground)) / var(--surah-theme-ayah-icon-memorize-a, 1))',
            }}
          >
            <CheckCircle2 className={cn("w-5 h-5", isMemorized && "fill-current/20")} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleTogglePin}
            className="h-8 w-8 hover:bg-transparent"
            style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728' } : {
              color: isPinned
                ? 'hsl(var(--surah-theme-ayah-icon-pin-active, var(--gold)) / var(--surah-theme-ayah-icon-pin-active-a, 1))'
                : 'hsl(var(--surah-theme-ayah-icon-pin, var(--muted-foreground)) / var(--surah-theme-ayah-icon-pin-a, 1))',
            }}
          >
            <Bookmark className={cn("w-4 h-4", isPinned && "fill-current")} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleShare}
            className="h-8 w-8 hover:bg-transparent"
            style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728' } : {
              color: 'hsl(var(--surah-theme-ayah-icon-share, var(--muted-foreground)) / var(--surah-theme-ayah-icon-share-a, 1))',
            }}
          >
            <Share2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Somali Tafsir"
            onClick={(e) => { e.stopPropagation(); (e.currentTarget as HTMLButtonElement).blur(); setTafsirOpen(true); }}
            className="h-8 w-8 hover:bg-transparent"
            style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728' } : {
              color: 'hsl(var(--surah-theme-ayah-icon-share, var(--muted-foreground)) / var(--surah-theme-ayah-icon-share-a, 1))',
            }}
          >
            <BookOpen className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePlayPause}
            disabled={isThisLoading}
            className={cn("h-8 w-8 hover:bg-transparent", isThisPlaying && !isSolidOverride && "animate-pulse-gold")}
            style={isSolidOverride ? { color: solidWhiteCard ? '#1a1a1a' : '#4a3728' } : {
              color: isThisPlaying
                ? 'hsl(var(--surah-theme-ayah-icon-play-active, var(--gold)) / var(--surah-theme-ayah-icon-play-active-a, 1))'
                : 'hsl(var(--surah-theme-ayah-icon-play, var(--muted-foreground)) / var(--surah-theme-ayah-icon-play-a, 1))',
            }}
          >
            {isThisLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isThisPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </Button>
        </div>
        )}
      </div>
      )}

      {/* Arabic text */}
      {(isTajweed && useTajweed) ? (
        <p
          className={cn("tajweed-text text-center", !hideActions && "mb-4")}
          style={{
            fontSize: isFatihaBismillah
              ? `min(${effectiveTajweedFontSizeRem}, 8vw)`
              : effectiveTajweedFontSizeRem,
            lineHeight: isFatihaBismillah ? '2.4' : '2.8',
            maxWidth: '100%',
            whiteSpace: isFatihaBismillah ? 'nowrap' : 'normal',
            overflow: 'visible',
          }}
          dir="rtl"
          dangerouslySetInnerHTML={{ __html: tajweedHtml }}
        />
      ) : (
        <p 
          className={cn("arabic-text leading-loose text-right", !hideActions && "mb-4")}
          style={{ 
            color: isSolidOverride ? '#1a1a1a' : 'hsl(var(--surah-theme-ayah-arabic, var(--custom-arabic-text)) / var(--surah-theme-ayah-arabic-a, 1))',
            fontSize: `${2 * effectivePlainArabicFontSize}rem`,
          }}
        >
          {arabicText}
        </p>
      )}

      {/* Transliteration */}
      {showTransliteration && transliteration && (
        <p 
          className="text-sm italic mb-3 leading-relaxed"
          style={{ color: isSolidOverride ? '#444444' : 'hsl(var(--surah-theme-ayah-transliteration, var(--custom-transliteration-text)) / var(--surah-theme-ayah-transliteration-a, 1))' }}
        >
          {transliteration}
        </p>
      )}

      {/* Translation */}
      {showTranslation && (
        <p 
          className="leading-relaxed"
          style={{ color: isSolidOverride ? '#333333' : 'hsl(var(--surah-theme-ayah-translation, var(--custom-translation-text)) / var(--surah-theme-ayah-translation-a, 1))' }}
        >
          {translation}
        </p>
       )}

      {/* Wrap in stopPropagation div so dialog interactions don't trigger focus mode */}
      <div onClick={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}>
        <ShareAyahDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          surahNumber={surahNumber}
          ayahNumber={ayahNumber}
          onShareExternal={handleShareExternal}
        />
        {tafsirOpen && (
          <UmalTafsirSheet open={tafsirOpen} onOpenChange={setTafsirOpen} surahNumber={surahNumber} ayahNumber={ayahNumber} />
        )}
      </div>
    </div>
  );
};

// Memoize to prevent re-renders when parent state changes but props are same
export default React.memo(AyahCard);
