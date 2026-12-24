import React, { useEffect, useState } from 'react';
import { X, Play, Pause, Loader2, BookOpen, Bookmark, StickyNote, Highlighter } from 'lucide-react';
import { surahMap } from '@/data/surahs';
import { useAudio } from '@/context/AudioContext';
import { useNavigate } from '@/lib/router-compat';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface MushafAyahSheetProps {
  verseKey: string | null;
  onClose: () => void;
  openedAt?: number | undefined;
}

interface AyahPayload {
  translation: string;
  transliteration: string;
}

const cache = new Map<string, AyahPayload>();

async function fetchAyahDetails(verseKey: string): Promise<AyahPayload> {
  const cached = cache.get(verseKey);
  if (cached) return cached;
  const [surah, ayah] = verseKey.split(':');
  const url = `https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/editions/en.sahih,en.transliteration`;
  try {
    const res = await fetch(url);
    const json = await res.json();
    const editions: any[] = json?.data ?? [];
    const tr = editions.find((e) => e.edition?.identifier === 'en.sahih')?.text ?? '';
    const tl = editions.find((e) => e.edition?.identifier === 'en.transliteration')?.text ?? '';
    const out = { translation: tr, transliteration: tl };
    cache.set(verseKey, out);
    return out;
  } catch {
    return { translation: '', transliteration: '' };
  }
}

const HIGHLIGHTS_KEY = 'mushaf-highlights';

function readSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch { return new Set(); }
}

function writeSet(key: string, set: Set<string>) {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch {}
}

function isBookmarked(surahNum: number, ayahNum: number): boolean {
  try {
    const raw = localStorage.getItem('ayah-bookmarks');
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.some((b: any) => b.surahNumber === surahNum && b.ayahNumber === ayahNum);
  } catch { return false; }
}

function toggleBookmark(surahNum: number, ayahNum: number): boolean {
  try {
    const raw = localStorage.getItem('ayah-bookmarks');
    const arr: any[] = raw ? JSON.parse(raw) : [];
    const exists = arr.some(b => b.surahNumber === surahNum && b.ayahNumber === ayahNum);
    let next: any[];
    if (exists) {
      next = arr.filter(b => !(b.surahNumber === surahNum && b.ayahNumber === ayahNum));
    } else {
      next = [{ surahNumber: surahNum, ayahNumber: ayahNum, timestamp: Date.now() }, ...arr];
    }
    localStorage.setItem('ayah-bookmarks', JSON.stringify(next));
    return !exists;
  } catch { return false; }
}

const INITIAL_BACKDROP_GUARD_MS = 650;

const MushafAyahSheet: React.FC<MushafAyahSheetProps> = ({ verseKey, onClose, openedAt = 0 }) => {
  const [data, setData] = useState<AyahPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [highlighted, setHighlighted] = useState(false);
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio } = useAudio();
  const navigate = useNavigate();

  useEffect(() => {
    if (!verseKey) { setData(null); return; }
    setLoading(true);
    fetchAyahDetails(verseKey).then((d) => setData(d)).finally(() => setLoading(false));
    const [s, a] = verseKey.split(':').map(Number);
    setBookmarked(isBookmarked(s!, a!));
    setHighlighted(readSet(HIGHLIGHTS_KEY).has(verseKey));
  }, [verseKey]);

  if (!verseKey) return null;

  const [surahStr, ayahStr] = verseKey.split(':');
  const surahNum = Number(surahStr);
  const ayahNum = Number(ayahStr);
  const surah = surahMap.get(surahNum);
  const isThisTrack = currentTrack?.surahNumber === surahNum && currentTrack?.ayahNumber === ayahNum;
  const showPause = isThisTrack && isPlaying;

  const handlePlay = () => {
    if (showPause) pauseAudio();
    else playAyah(surahNum, ayahNum);
  };

  const handleBookmark = () => {
    const nowOn = toggleBookmark(surahNum, ayahNum);
    setBookmarked(nowOn);
    toast.success(nowOn ? 'Bookmarked' : 'Bookmark removed');
  };

  const handleHighlight = () => {
    const set = readSet(HIGHLIGHTS_KEY);
    if (set.has(verseKey)) { set.delete(verseKey); setHighlighted(false); toast.success('Highlight removed'); }
    else { set.add(verseKey); setHighlighted(true); toast.success('Highlighted'); }
    writeSet(HIGHLIGHTS_KEY, set);
  };

  const handleNote = () => {
    onClose();
    navigate(`/surah/${surahNum}?ayah=${ayahNum}`);
  };

  const shouldIgnoreInitialBackdrop = () => openedAt > 0 && Date.now() - openedAt < INITIAL_BACKDROP_GUARD_MS;

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (shouldIgnoreInitialBackdrop()) return;
    onClose();
  };

  const guardInitialBackdropRelease = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!shouldIgnoreInitialBackdrop()) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const actions = [
    {
      label: showPause ? 'Pause' : 'Play',
      icon: isLoading && isThisTrack ? Loader2 : showPause ? Pause : Play,
      onClick: handlePlay,
      active: isThisTrack,
      spin: isLoading && isThisTrack,
    },
    { label: bookmarked ? 'Saved' : 'Bookmark', icon: Bookmark, onClick: handleBookmark, active: bookmarked },
    { label: 'Note', icon: StickyNote, onClick: handleNote, active: false },
    { label: highlighted ? 'Highlighted' : 'Highlight', icon: Highlighter, onClick: handleHighlight, active: highlighted },
    { label: 'Open', icon: BookOpen, onClick: () => { onClose(); navigate(`/surah/${surahNum}?ayah=${ayahNum}`); }, active: false },
  ];

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center animate-in fade-in duration-150">
      <div
        className="absolute inset-0 bg-black/60"
        onPointerDown={guardInitialBackdropRelease}
        onPointerUp={guardInitialBackdropRelease}
        onClick={handleBackdropClick}
      />
      <div
        className="relative w-full max-w-lg rounded-t-3xl border-t border-x border-border/60 shadow-2xl animate-in slide-in-from-bottom duration-200"
        style={{
          backgroundColor: 'hsl(var(--card))',
          maxHeight: '75vh',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="flex justify-center pt-2">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {surah?.englishName ?? `Surah ${surahNum}`}
            </span>
            <span className="text-xs text-muted-foreground">·</span>
            <span className="text-xs font-medium text-foreground">Ayah {ayahNum}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-muted-foreground hover:bg-muted/40"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick actions row (quran.com-like) */}
        <div className="grid grid-cols-5 gap-1 px-3 pt-1 pb-3 border-b border-border/40">
          {actions.map(({ label, icon: Icon, onClick, active, spin }) => (
            <button
              key={label}
              onClick={onClick}
              className={cn(
                'flex flex-col items-center gap-1.5 py-2.5 rounded-xl transition-colors',
                active ? 'bg-primary/15 text-primary' : 'text-foreground/80 hover:bg-muted/40'
              )}
            >
              <Icon className={cn('w-5 h-5', spin && 'animate-spin', active && !spin && Icon === Bookmark ? 'fill-current' : '')} />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </button>
          ))}
        </div>

        <div className="px-5 py-4 overflow-y-auto scrollbar-hide" style={{ maxHeight: 'calc(75vh - 160px)' }}>
          {loading || !data ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-3">
              {data.transliteration && (
                <p className="text-sm italic text-muted-foreground leading-relaxed">
                  {data.transliteration}
                </p>
              )}
              {data.translation && (
                <p className="text-base text-foreground leading-relaxed">
                  {data.translation}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MushafAyahSheet;
