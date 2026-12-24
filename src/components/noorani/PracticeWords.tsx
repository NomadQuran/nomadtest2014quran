import { useState } from "react";

import { Card } from "@/components/ui/card";

import { Button } from "@/components/ui/button";

import { Volume2, Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

import type { PracticeWord } from "@/data/nooraniCurriculum";
import { resolveNooraniAudio, playNooraniAudio } from "@/lib/nooraniAudio";
import { TajweedText } from "./TajweedText";



interface PracticeWordsProps {

  words: PracticeWord[];

  audioBasePath?: string | undefined;

}



export function PracticeWords({ words, audioBasePath = "/audio/noorani" }: PracticeWordsProps) {

  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const [revealedNotes, setRevealedNotes] = useState<Set<string>>(new Set());



  const playAudio = async (audioKey: string) => {
    const resolved = resolveNooraniAudio(audioKey);
    if (!resolved) return;
    setPlayingKey(audioKey);
    await playNooraniAudio(resolved);
    setPlayingKey((prev) => (prev === audioKey ? null : prev));
  };




  const toggleNotes = (key: string) => {

    setRevealedNotes(prev => {

      const next = new Set(prev);

      if (next.has(key)) next.delete(key);

      else next.add(key);

      return next;

    });

  };



  return (

    <div className="space-y-3">

      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">

        <span className="w-1.5 h-1.5 rounded-full bg-primary" />

        Practice Words

        <span className="text-xs font-normal text-muted-foreground">({words.length} words)</span>

      </h3>



      <div className="grid gap-2">

        {words.map((word, idx) => {

          const isPlaying = playingKey === word.audioKey;

          const notesRevealed = revealedNotes.has(word.audioKey);

          const audio = resolveNooraniAudio(word.audioKey);



          return (

            <Card

              key={idx}

              className={cn(

                "bg-card/40 backdrop-blur-md border-border/30 p-3",

                "flex items-center justify-between gap-3",

                "transition-all duration-200",

                isPlaying && "border-primary/40 bg-primary/5"

              )}

            >

              <div className="flex items-center gap-3 min-w-0">

                <Button

                  variant="ghost"

                  size="icon"

                  className={cn(

                    "h-9 w-9 rounded-full shrink-0",

                    isPlaying && "text-primary animate-pulse"

                  )}

                  disabled={!audio}

                  title={audio ? `Recitation — Qur'an ${audio.reference}` : "Recitation coming soon"}

                  onClick={() => playAudio(word.audioKey)}

                >

                  <Volume2 className="w-4 h-4" />

                </Button>



                <div className="min-w-0">

                  <p className="text-xl leading-loose">
                    <TajweedText audioKey={word.audioKey} fallback={word.arabic} />
                  </p>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">

                    <span>{word.transliteration}</span>

                    <span className="w-px h-3 bg-border/50" />

                    <span>{word.translation}</span>

                    {audio && (

                      <>

                        <span className="w-px h-3 bg-border/50" />

                        <span className="text-[10px] text-primary/70">{audio.reference}</span>

                      </>

                    )}

                    {!audio && (

                      <>

                        <span className="w-px h-3 bg-border/50" />

                        <span className="text-[10px] text-muted-foreground/60">audio coming</span>

                      </>

                    )}

                  </div>

                </div>

              </div>



              {word.tajweedNotes && (

                <Button

                  variant="ghost"

                  size="icon"

                  className={cn(

                    "h-8 w-8 rounded-full shrink-0",

                    notesRevealed && "text-amber-500"

                  )}

                  onClick={() => toggleNotes(word.audioKey)}

                  title="Tajweed notes"

                >

                  {notesRevealed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}

                </Button>

              )}



              {notesRevealed && word.tajweedNotes && (

                <div className="absolute bottom-full right-0 mb-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-xs text-amber-200 max-w-[200px]">

                  {word.tajweedNotes}

                </div>

              )}

            </Card>

          );

        })}

      </div>

    </div>

  );

}