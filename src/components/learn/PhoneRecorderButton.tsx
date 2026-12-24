import { useRef, useState } from "react";
import { FolderOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { importAudioFile, isTooQuiet, type WavRecording } from "@/lib/audio/wavRecorder";

interface Props {
  onRecording: (result: WavRecording) => void;
  disabled?: boolean | undefined;
}

/** Pick an already-saved recording from the phone's files. */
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

  return (
    <div className="flex flex-col items-center gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.m4a,.aac,.mp3,.wav"
        className="hidden"
        onChange={(e) => void handle(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="rounded-full text-muted-foreground"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FolderOpen className="w-4 h-4 mr-2" />}
        {busy ? "Opening…" : "Import audio file"}
      </Button>
      {!busy && (
        <p className="text-[10px] text-muted-foreground text-center">
          Pick a saved recording from your phone's files
        </p>
      )}
    </div>
  );
}
