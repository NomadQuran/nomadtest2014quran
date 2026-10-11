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
      <label
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "relative overflow-hidden rounded-full text-muted-foreground cursor-pointer",
          off && "pointer-events-none opacity-50",
        )}
      >
        {/* Real input stretched over the button so the tap reaches it directly (Android blocks scripted clicks). */}
        <input
          ref={inputRef}
          type="file"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          accept="audio/*,.m4a,.aac,.mp3,.wav,.3gp,.amr,.ogg"
          {...(android ? { capture: "microphone" as unknown as boolean } : {})}
          disabled={off}
          onChange={(e) => void handle(e.target.files?.[0])}
        />
        {busy ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : android ? (
          <Smartphone className="w-4 h-4 mr-2" />
        ) : (
          <Upload className="w-4 h-4 mr-2" />
        )}
        {busy ? "Opening…" : android ? "Use phone recorder" : "Import Voice Memo"}
      </label>
      {!android && !busy && (
        <p className="text-[10px] text-muted-foreground text-center">
          Voice Memos → Share → Save to Files, then import here
        </p>
      )}
    </div>
  );
}
