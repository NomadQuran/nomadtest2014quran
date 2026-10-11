import { useRef, useState } from "react";
import { Upload, Smartphone, Loader2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { importAudioFile, isAndroid, isTooQuiet, type WavRecording } from "@/lib/audio/wavRecorder";

interface Props {
  onRecording: (result: WavRecording) => void;
  disabled?: boolean;
}

/** Android: opens the phone's own voice recorder. iPhone: pick a Voice Memo saved to Files. */
export function PhoneRecorderButton({ onRecording, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const android = isAndroid();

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
      {/* Visually hidden (not display:none) so Android still honours the click. No `capture` — Android's chooser then offers Voice Recorder and saved files. */}
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        accept="audio/*,audio/mp4,audio/m4a,audio/x-m4a,audio/aac,audio/wav,audio/mpeg,audio/3gpp,audio/amr,audio/ogg,.m4a,.aac,.mp3,.wav,.3gp,.amr,.ogg"
        onChange={(e) => void handle(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={off}
        onClick={() => inputRef.current?.click()}
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "rounded-full text-muted-foreground",
        )}
      >
        {busy ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : android ? (
          <Smartphone className="w-4 h-4 mr-2" />
        ) : (
          <Upload className="w-4 h-4 mr-2" />
        )}
        {busy ? "Opening…" : android ? "Use phone recorder" : "Import Voice Memo"}
      </button>
      {!android && !busy && (
        <p className="text-[10px] text-muted-foreground text-center">
          Voice Memos → Share → Save to Files, then import here
        </p>
      )}
    </div>
  );
}
