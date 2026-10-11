import { useRef, useState } from "react";
import { FolderOpen, Loader2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { importAudioFile, isTooQuiet, type WavRecording } from "@/lib/audio/wavRecorder";

interface Props {
  onRecording: (result: WavRecording) => void;
  disabled?: boolean;
}

/** Pick an already-saved recording (Voice Memos, Samsung Voice Recorder, Files…). */
export function PhoneRecorderButton({ onRecording, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handle = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const result = await importAudioFile(file);
      if (isTooQuiet(result.blob, result.durationSeconds)) {
        URL.revokeObjectURL(result.url);
        toast.error("That audio file seems empty — try another one.");
        return;
      }
      onRecording(result);
    } catch {
      toast.error("Couldn't open that audio file. Try an .m4a, .mp3 or .wav file.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const off = disabled || busy;

  return (
    <div className="flex flex-col items-center gap-1">
      <label
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "relative overflow-hidden rounded-full text-muted-foreground cursor-pointer",
          off && "pointer-events-none opacity-50",
        )}
      >
        {/* Real file input covering the button: the tap lands on it directly, no scripted click. */}
        <input
          ref={inputRef}
          type="file"
          accept="audio/*,.m4a,.aac,.mp3,.wav,.3gp,.amr,.ogg"
          disabled={off}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          onChange={(e) => void handle(e.target.files?.[0])}
        />
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FolderOpen className="w-4 h-4 mr-2" />}
        {busy ? "Opening…" : "Open saved recording"}
      </label>
      {!busy && (
        <p className="text-[10px] text-muted-foreground text-center">
          Pick a recording from Voice Memos, your voice recorder or Files
        </p>
      )}
    </div>
  );
}
