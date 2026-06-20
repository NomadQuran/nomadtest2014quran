import { useState } from "react";
import { cn } from "@/lib/utils";
import { Volume2 } from "lucide-react";
import type { LetterGridItem } from "@/data/nooraniCurriculum";

interface LetterGridProps {
  grid: LetterGridItem[][];
  audioBasePath?: string;
}

const harakatColors: Record<string, string> = {
  fatha: "border-amber-500/40 bg-amber-500/5",
  kasra: "border-emerald-500/40 bg-emerald-500/5",
  damma: "border-sky-500/40 bg-sky-500/5",
  "tanween-fatha": "border-amber-600/40 bg-amber-600/10",
  "tanween-kasra": "border-emerald-600/40 bg-emerald-600/10",
  "tanween-damma": "border-sky-600/40 bg-sky-600/10",
  sukoon: "border-rose-500/40 bg-rose-500/5",
  shaddah: "border-violet-500/40 bg-violet-500/5",
  madd: "border-amber-400/40 bg-amber-400/10",
  none: "border-border/30 bg-background/40",
};

const harakatLabels: Record<string, string> = {
  fatha: "Fatha",
  kasra: "Kasra",
  damma: "Damma",
  "tanween-fatha": "Tanween Fath",
  "tanween-kasra": "Tanween Kasr",
  "tanween-damma": "Tanween Damm",
  sukoon: "Sukoon",
  shaddah: "Shaddah",
  madd: "Madd",
  none: "",
};

export function LetterGrid({ grid, audioBasePath = "/audio/noorani" }: LetterGridProps) {
  const [playingCell, setPlayingCell] = useState<string | null>(null);

  const playAudio = async (audioKey: string) => {
    const audioUrl = `${audioBasePath}/${audioKey}.mp3`;
    setPlayingCell(audioKey);
    
    try {
      const audio = new Audio(audioUrl);
      audio.onended = () => setPlayingCell(null);
      audio.onerror = () => setPlayingCell(null);
      await audio.play();
    } catch {
      if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(audioKey);
        utterance.lang = "ar-SA";
        utterance.onend = () => setPlayingCell(null);
        speechSynthesis.speak(utterance);
      } else {
        setPlayingCell(null);
      }
    }
  };

  if (!grid || grid.length === 0) return null;

  const cols = grid[0]?.length || 7;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 text-[10px] text-muted-foreground">
        {Object.entries(harakatLabels)
          .filter(([_, label]) => label)
          .map(([key, label]) => (
            <span key={key} className="flex items-center gap-1">
              <span className={cn("w-2 h-2 rounded-full", harakatColors[key]?.split(" ")[0]?.replace("border-", "bg-")?.replace("/40", "/60"))} />
              {label}
            </span>
          ))}
      </div>

      <div
        className="bg-card/50 backdrop-blur-md rounded-xl border border-border/40 p-3 sm:p-4"
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.02'%3E%3Cpath d='M30 0l30 30-30 30L0 30z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      >
        <div
          className="grid gap-1.5 sm:gap-2"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {grid.flat().map((item, idx) => {
            const isPlaying = playingCell === item.audioKey;
            const colorClass = harakatColors[item.harakat] || harakatColors.none;

            return (
              <button
                key={idx}
                onClick={() => playAudio(item.audioKey)}
                className={cn(
                  "relative aspect-square rounded-lg border",
                  "flex flex-col items-center justify-center",
                  "transition-all duration-200 cursor-pointer",
                  "hover:scale-105 active:scale-95",
                  "group overflow-hidden",
                  colorClass,
                  isPlaying && "ring-2 ring-primary/50 scale-105"
                )}
              >
                {isPlaying && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                )}

                <span
                  className={cn(
                    "arabic-text text-lg sm:text-xl md:text-2xl leading-none",
                    "text-foreground transition-colors",
                    isPlaying && "text-primary"
                  )}
                  style={{ fontFamily: "'KFGQPC HAFS Uthmanic Script', 'Scheherazade New', 'Amiri Quran', serif" }}
                >
                  {item.letter}
                </span>

                <span className="text-[8px] sm:text-[10px] text-muted-foreground mt-0.5 truncate max-w-full px-1">
                  {item.transliteration}
                </span>

                <Volume2
                  className={cn(
                    "absolute bottom-1 right-1 w-3 h-3 text-muted-foreground/40",
                    "opacity-0 group-hover:opacity-100 transition-opacity",
                    isPlaying && "opacity-100 text-primary"
                  )}
                />

                {isPlaying && (
                  <span className="absolute inset-0 rounded-lg bg-primary/10 animate-ping" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
