import { useState } from "react";

import { Card } from "@/components/ui/card";

import { Button } from "@/components/ui/button";

import { Volume2, ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

import type { TheoryCard as TheoryCardType } from "@/data/nooraniCurriculum";



interface TheoryCardProps {

  card: TheoryCardType;

  index: number;

  audioBasePath?: string;

}



export function TheoryCardComponent({ card, index, audioBasePath = "/audio/noorani" }: TheoryCardProps) {

  const [isExpanded, setIsExpanded] = useState(index === 0);

  const [isPlaying, setIsPlaying] = useState(false);



  const playAudio = async () => {

    if (!card.audioKey) return;

    const audioUrl = `${audioBasePath}/${card.audioKey}.mp3`;

    setIsPlaying(true);

    

    try {

      const audio = new Audio(audioUrl);

      audio.onended = () => setIsPlaying(false);

      audio.onerror = () => setIsPlaying(false);

      await audio.play();

    } catch {

      setIsPlaying(false);

    }

  };



  return (

    <Card

      className={cn(

        "bg-card/50 backdrop-blur-md border-border/40 overflow-hidden",

        "transition-all duration-300"

      )}

    >

      <button

        onClick={() => setIsExpanded(!isExpanded)}

        className="w-full flex items-center justify-between p-4 text-left"

      >

        <div className="flex items-center gap-3">

          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-bold">

            {index + 1}

          </span>

          <div>

            <h3 className="font-semibold text-foreground text-sm">{card.title}</h3>

            <p className="text-xs text-muted-foreground font-arabic" dir="rtl">

              {card.titleAr}

            </p>

          </div>

        </div>

        <div className="flex items-center gap-2">

          {card.audioKey && (

            <Button

              variant="ghost"

              size="icon"

              className={cn(

                "h-8 w-8 rounded-full",

                isPlaying && "text-primary animate-pulse"

              )}

              onClick={(e) => {

                e.stopPropagation();

                playAudio();

              }}

            >

              <Volume2 className="w-4 h-4" />

            </Button>

          )}

          {isExpanded ? (

            <ChevronUp className="w-4 h-4 text-muted-foreground" />

          ) : (

            <ChevronDown className="w-4 h-4 text-muted-foreground" />

          )}

        </div>

      </button>



      <div

        className={cn(

          "overflow-hidden transition-all duration-300",

          isExpanded ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"

        )}

      >

        <div className="px-4 pb-4 space-y-3">

          <p className="text-sm text-foreground/90 leading-relaxed">{card.content}</p>



          <div className="bg-primary/5 rounded-lg p-3 border border-primary/10">

            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">

              Example

            </p>

            <div className="flex items-center gap-4">

              <span

                className="arabic-text text-2xl text-foreground"

                dir="rtl"

                style={{ fontFamily: "'KFGQPC HAFS Uthmanic Script', 'Scheherazade New', 'Amiri Quran', serif" }}

              >

                {card.exampleAr}

              </span>

              <span className="text-sm text-muted-foreground">{card.example}</span>

            </div>

          </div>

        </div>

      </div>

    </Card>

  );

}
