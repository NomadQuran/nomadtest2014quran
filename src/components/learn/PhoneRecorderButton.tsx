import { useRef, useState } from "react";
import { Upload, Smartphone, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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

  return (
    <div className="flex flex-col items-center gap-1">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={android ? "audio/*" : "audio/*,.m4a,.aac,.mp3,.wav"}
        {...(android ? { capture: "user" as unknown as boolean } : {})}
        onChange={(e) => void handle(e.target.files?.[0])}
      />
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full text-muted-foreground"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : android ? (
          <Smartphone className="w-4 h-4 mr-2" />
        ) : (
          <Upload className="w-4 h-4 mr-2" />
        )}
        {busy ? "Opening…" : android ? "Use phone recorder" : "Import Voice Memo"}
      </Button>
      {!android && !busy && (
        <p className="text-[10px] text-muted-foreground text-center">
          Voice Memos → Share → Save to Files, then import here
        </p>
      )}
    </div>
  );
}
