import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bookmark, Highlighter, Share2, Globe, Play, Pause, Loader2, Check } from 'lucide-react';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { useNavigate } from 'react-router-dom';
import { surahMap } from '@/data/surahs';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { getHighlight, isHighlighted, setHighlightNote, toggleHighlight } from '@/lib/mushafHighlights';

export interface MushafAyahPopupTarget {
  surah: number;
  ayah: number;
  /** Percent coords of the ayah box within the mushaf page container. */
  x: number; y: number; width: number; height: number;
}

interface Props {
  target: MushafAyahPopupTarget | null;
  onClose: () => void;
}

// (Highlight state now lives in src/lib/mushafHighlights.ts)

const isBookmarked = (s: number, a: number) => {
  try {
    const raw = localStorage.getItem('ayah-bookmarks');
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.some((b: any) => b.surahNumber === s && b.ayahNumber === a);
  } catch { return false; }
};
const toggleBookmark = (s: number, a: number): boolean => {
  try {
    const raw = localStorage.getItem('ayah-bookmarks');
    const arr: any[] = raw ? JSON.parse(raw) : [];
    const exists = arr.some((b: any) => b.surahNumber === s && b.ayahNumber === a);
    const next = exists
      ? arr.filter((b: any) => !(b.surahNumber === s && b.ayahNumber === a))
      : [{ surahNumber: s, ayahNumber: a, timestamp: Date.now() }, ...arr];
    localStorage.setItem('ayah-bookmarks', JSON.stringify(next));
    return !exists;
  } catch { return false; }
};

const MushafAyahPopup: React.FC<Props> = ({ target, onClose }) => {
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio } = useAudio();
  const { selectedEdition } = useQuran();
  const { fetchSurah } = useQuranData();
  const navigate = useNavigate();
  const [bookmarked, setBookmarked] = useState(false);
  const [highlighted, setHighlighted] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [translationText, setTranslationText] = useState<string | null>(null);
  const [translationLoading, setTranslationLoading] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const popupRef = useRef<HTMLDivElement>(null);
  const [leftPct, setLeftPct] = useState<number | null>(null);
  const [caretLeftPx, setCaretLeftPx] = useState<number | null>(null);
  const [topPx, setTopPx] = useState<number | null>(null);
  const [placeAbove, setPlaceAbove] = useState(true);

  useEffect(() => {
    if (!target) return;
    setBookmarked(isBookmarked(target.surah, target.ayah));
    const existing = getHighlight(target.surah, target.ayah);
    setHighlighted(existing !== null);
    setNoteDraft(existing?.note ?? '');
    setShowNote(false);
    setShowTranslation(false);
    setTranslationText(null);
  }, [target]);

  // Clamp position so the popup (including note/translation panels) never clips.
  useLayoutEffect(() => {
    if (!target || !popupRef.current) return;
    const el = popupRef.current;
    const parent = el.offsetParent as HTMLElement | null;
    const parentRect = parent?.getBoundingClientRect();
    const parentW = parentRect?.width ?? window.innerWidth;
    const parentH = parentRect?.height ?? window.innerHeight;
    const parentTopVp = parentRect?.top ?? 0;
    const rect = el.getBoundingClientRect();
    const popupW = rect.width;
    const popupH = rect.height;
    const margin = 8;

    // Horizontal
    const centerXpct = target.x + target.width / 2;
    const desiredLeftPx = (centerXpct / 100) * parentW - popupW / 2;
    const clampedLeftPx = Math.max(margin, Math.min(Math.max(margin, parentW - popupW - margin), desiredLeftPx));
    setLeftPct((clampedLeftPx / parentW) * 100);
    const anchorPx = (centerXpct / 100) * parentW;
    setCaretLeftPx(Math.max(10, Math.min(Math.max(10, popupW - 10), anchorPx - clampedLeftPx)));

    // Vertical: prefer the side with enough room in the viewport.
    const boxTopPx = (target.y / 100) * parentH;
    const boxBottomPx = ((target.y + target.height) / 100) * parentH;
    const spaceAbove = parentTopVp + boxTopPx - margin;
    const spaceBelow = window.innerHeight - (parentTopVp + boxBottomPx) - margin;
    const above = spaceAbove >= popupH + margin || spaceAbove > spaceBelow;
    const rawTopPx = above ? boxTopPx - popupH - margin : boxBottomPx + margin;
    // Clamp within the viewport.
    const minTopPx = margin - parentTopVp;
    const maxTopPx = window.innerHeight - popupH - margin - parentTopVp;
    setTopPx(Math.max(minTopPx, Math.min(Math.max(minTopPx, maxTopPx), rawTopPx)));
    setPlaceAbove(above);
  }, [target, showTranslation, translationText, translationLoading, showNote]);

  if (!target) return null;

  const { surah, ayah, x, y, width, height } = target;
  const key = `${surah}:${ayah}`;
  const isThisTrack = currentTrack?.surahNumber === surah && currentTrack?.ayahNumber === ayah;
  const showPause = isThisTrack && isPlaying;
  const loadingThis = isLoading && isThisTrack;

  const usingClamp = leftPct !== null && topPx !== null;
  const popupStyle: React.CSSProperties = {
    left: usingClamp ? `${leftPct}%` : `${x + width / 2}%`,
    top: usingClamp ? `${topPx}px` : `${y}%`,
    transform: usingClamp ? undefined : 'translate(-50%, -100%)',
    visibility: usingClamp ? 'visible' : 'hidden',
    maxHeight: `calc(100vh - 16px)`,
  };

  const caretStyle: React.CSSProperties = placeAbove
    ? { left: caretLeftPx ?? 0, bottom: -5, transform: 'translateX(-50%) rotate(45deg)' }
    : { left: caretLeftPx ?? 0, top: -5, transform: 'translateX(-50%) rotate(45deg)' };


  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showPause) pauseAudio();
    else playAyah(surah, ayah);
    onClose();
  };
  const handleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    const on = toggleBookmark(surah, ayah);
    setBookmarked(on);
    toast.success(on ? 'Bookmarked' : 'Bookmark removed');
  };
  const handleHighlight = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (highlighted) {
      setShowNote(true);
      return;
    }
    const on = toggleHighlight(surah, ayah);
    setHighlighted(on);
    if (on) {
      setShowNote(true);
      toast.success('Highlighted');
    }
  };
  const handleRemoveHighlight = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleHighlight(surah, ayah);
    setHighlighted(false);
    setShowNote(false);
    setNoteDraft('');
    toast.success('Highlight removed');
  };
  const handleSaveNote = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHighlightNote(surah, ayah, noteDraft);
    setShowNote(false);
    toast.success(noteDraft.trim() ? 'Note saved' : 'Note cleared');
  };
  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const s = surahMap.get(surah);
    const url = `${window.location.origin}/surah/${surah}?ayah=${ayah}`;
    const title = `${s?.englishName ?? `Surah ${surah}`} · Ayah ${ayah}`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); toast.success('Link copied'); }
    } catch { /* user cancelled */ }
  };
  const handleTranslation = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showTranslation) { setShowTranslation(false); return; }
    setShowTranslation(true);
    if (translationText) return;
    setTranslationLoading(true);
    try {
      const lang = selectedEdition?.languageCode || 'en';
      const data = await fetchSurah(surah, false, lang, selectedEdition, { skipTransliteration: true });
      const entry = data?.translation?.find((t) => t.numberInSurah === ayah);
      setTranslationText(entry?.text || 'Translation unavailable');
    } catch {
      setTranslationText('Translation unavailable');
    } finally {
      setTranslationLoading(false);
    }
  };

  const actions = [
    { label: 'Bookmark', icon: Bookmark, onClick: handleBookmark, active: bookmarked, fill: bookmarked },
    { label: 'Highlight', icon: Highlighter, onClick: handleHighlight, active: highlighted, fill: false },
    { label: 'Share', icon: Share2, onClick: handleShare, active: false, fill: false },
    { label: 'Translation', icon: Globe, onClick: handleTranslation, active: showTranslation, fill: false },
    {
      label: showPause ? 'Pause' : 'Play',
      icon: loadingThis ? Loader2 : showPause ? Pause : Play,
      onClick: handlePlay,
      active: isThisTrack,
      fill: !loadingThis,
      spin: loadingThis,
    },
  ];

  return (
    <>
      {/* Invisible click-catcher — dismisses on a fresh outside tap.
          Uses pointerdown so the tail-end click from the long-press that
          opened the popup does not immediately close it. */}
      <div
        className="absolute inset-0 z-40"
        onPointerDown={(e) => { e.stopPropagation(); onClose(); }}
        onClick={(e) => e.stopPropagation()}
      />
      <div
        ref={popupRef}
        className="absolute z-50 animate-in fade-in zoom-in-95 duration-100"
        style={popupStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex flex-col rounded-xl shadow-2xl bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] ring-1 ring-black/10 overflow-y-auto scrollbar-hide max-h-[calc(100vh-16px)]">
          <div className="flex items-center gap-0.5 px-1.5 py-1.5">
            {actions.map(({ label, icon: Icon, onClick, active, fill, spin }) => (
              <button
                key={label}
                onClick={onClick}
                aria-label={label}
                className={cn(
                  'w-10 h-10 flex items-center justify-center rounded-lg transition-colors',
                  'hover:bg-white/15 active:bg-white/25',
                  active && 'bg-white/20',
                )}
              >
                <Icon className={cn('w-[18px] h-[18px]', spin && 'animate-spin', fill && active && Icon === Bookmark && 'fill-current')} />
              </button>
            ))}
          </div>
          {showTranslation && (
            <div className="px-3 pb-3 pt-1 max-w-[280px] text-[13px] leading-snug border-t border-white/15">
              {translationLoading ? (
                <div className="flex items-center gap-2 py-1 text-primary-foreground/80">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading translation…
                </div>
              ) : (
                <p className="text-primary-foreground/95">{translationText}</p>
              )}
            </div>
          )}
          {showNote && (
            <div className="px-2.5 pb-2.5 pt-2 w-[280px] border-t border-white/15 space-y-2">
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="Add a note for this ayah…"
                rows={3}
                className="w-full resize-none rounded-md bg-white/10 placeholder:text-primary-foreground/50 text-primary-foreground text-[13px] leading-snug p-2 outline-none focus:bg-white/15"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  onClick={(e) => { e.stopPropagation(); setShowNote(false); }}
                  className="px-2.5 py-1 text-[12px] rounded-md hover:bg-white/15 text-primary-foreground/80"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveNote}
                  className="flex items-center gap-1 px-2.5 py-1 text-[12px] rounded-md bg-white/20 hover:bg-white/30 text-primary-foreground font-medium"
                >
                  <Check className="w-3.5 h-3.5" /> Save
                </button>
              </div>
              <div className="pt-1 border-t border-white/10">
                <button
                  onClick={handleRemoveHighlight}
                  className="w-full text-center text-[12px] text-[hsl(var(--destructive))] hover:bg-white/10 py-1 rounded-md transition-colors"
                >
                  Remove highlight
                </button>
              </div>
            </div>
          )}
          <span
            aria-hidden
            className="absolute w-2.5 h-2.5 bg-[hsl(var(--primary))]"
            style={caretStyle}
          />
        </div>
      </div>
    </>
  );
};

export default MushafAyahPopup;
