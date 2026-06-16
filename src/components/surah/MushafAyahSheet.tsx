import React, { useEffect, useState } from 'react';
import { X, Play, Pause, Loader2, BookOpen } from 'lucide-react';
import { surahMap } from '@/data/surahs';
import { useAudio } from '@/context/AudioContext';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface MushafAyahSheetProps {
  verseKey: string | null;
  onClose: () => void;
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

const MushafAyahSheet: React.FC<MushafAyahSheetProps> = ({ verseKey, onClose }) => {
  const [data, setData] = useState<AyahPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const { isPlaying, isLoading, currentTrack, playAyah, pauseAudio } = useAudio();
  const navigate = useNavigate();

  useEffect(() => {
    if (!verseKey) {
      setData(null);
      return;
    }
    setLoading(true);
    fetchAyahDetails(verseKey)
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [verseKey]);

  if (!verseKey) return null;

  const [surahStr, ayahStr] = verseKey.split(':');
  const surahNum = Number(surahStr);
  const ayahNum = Number(ayahStr);
  const surah = surahMap.get(surahNum);
  const isThisTrack = currentTrack?.surahNumber === surahNum && currentTrack?.ayahNumber === ayahNum;
  const showPause = isThisTrack && isPlaying;

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center animate-in fade-in duration-150">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl border-t border-x border-border/60 shadow-2xl animate-in slide-in-from-bottom duration-200"
        style={{
          backgroundColor: 'hsl(var(--card))',
          maxHeight: '75vh',
        }}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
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

        <div className="px-5 pb-5 overflow-y-auto scrollbar-hide" style={{ maxHeight: 'calc(75vh - 56px)' }}>
          {loading || !data ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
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
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  variant={showPause ? 'secondary' : 'default'}
                  onClick={() => {
                    if (showPause) pauseAudio();
                    else playAyah(surahNum, ayahNum);
                  }}
                  className="flex-1 gap-2"
                >
                  {isLoading && isThisTrack ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : showPause ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  {showPause ? 'Pause' : 'Play'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onClose();
                    navigate(`/surah/${surahNum}?ayah=${ayahNum}`);
                  }}
                  className="gap-2"
                >
                  <BookOpen className="w-4 h-4" />
                  Open
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MushafAyahSheet;
