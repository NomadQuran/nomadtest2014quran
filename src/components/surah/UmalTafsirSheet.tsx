import React, { useEffect, useRef } from 'react';
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useAudio } from '@/context/AudioContext';
import { findUmalLesson } from '@/data/umalTafsir';
import { surahMap } from '@/data/surahs';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  ayahNumber: number;
}

const surahName = (n: number) => (surahMap as any)?.get?.(n)?.englishName ?? (surahMap as any)?.[n]?.englishName ?? `Surah ${n}`;

/** Somali audio Tafsir by Sheikh Maxamed Cabdi Umal for the lesson covering this ayah. */
const UmalTafsirSheet: React.FC<Props> = ({ open, onOpenChange, surahNumber, ayahNumber }) => {
  const { stopAudio, stopRangePlayback } = useAudio();
  const ref = useRef<HTMLAudioElement>(null);
  const lesson = findUmalLesson(surahNumber, ayahNumber);

  useEffect(() => {
    if (!open) ref.current?.pause();
  }, [open]);

  const handlePlay = () => {
    // Keep a single voice: stop the recitation while the Tafsir plays.
    try { stopRangePlayback(); stopAudio(); } catch { /* noop */ }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-card/70 backdrop-blur-xl border-border/40">
        <div className="mx-auto w-full max-w-md px-5 pb-8 pt-3">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Tafsiir Af-Soomaali</p>
          <DrawerTitle className="mt-1 text-lg font-semibold text-foreground">Sheekh Maxamed Cabdi Umal</DrawerTitle>
          <DrawerDescription className="mt-1 text-sm text-muted-foreground">
            {surahName(surahNumber)} · Ayah {ayahNumber}
          </DrawerDescription>
          {lesson ? (
            <div className="mt-5 rounded-2xl border border-border/40 bg-background/30 p-4">
              <p className="text-sm text-foreground">
                Cashar {lesson.lesson} — starts at {surahName(lesson.surah)} {lesson.ayah}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">The lesson explains a passage; this ayah is inside it.</p>
              <audio
                ref={ref}
                key={lesson.url}
                src={lesson.url}
                controls
                preload="metadata"
                onPlay={handlePlay}
                className="mt-4 w-full"
              />
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">No Somali Tafsir lesson is available for this ayah yet.</p>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default UmalTafsirSheet;
