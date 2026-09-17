import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Mic, Play, Square, RotateCcw, Volume2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAudio } from "@/context/AudioContext";

interface AyahRecorderProps {
  surahNumber: number;
  ayahNumber: number;
  onClose: () => void;
}

type RecordingState = "idle" | "recording" | "recorded" | "playing";

/**
 * Records the learner's recitation of one ayah locally so they can compare it
 * against the reciter's audio — the same flow as the Qa'idah cell recorder.
 */
export function AyahRecorder({ surahNumber, ayahNumber, onClose }: AyahRecorderProps) {
  const { playAyah, stopAudio } = useAudio();
  const [state, setState] = useState<RecordingState>("idle");
  const [message, setMessage] = useState("Hear the reciter, then record yourself.");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingUrlRef = useRef<string | null>(null);

  // Reset whenever the ayah changes
  useEffect(() => {
    if (recordingUrlRef.current) {
      URL.revokeObjectURL(recordingUrlRef.current);
      recordingUrlRef.current = null;
    }
    setState("idle");
    setMessage("Hear the reciter, then record yourself.");
  }, [surahNumber, ayahNumber]);

  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
  }, []);

  const hearReference = useCallback(() => {
    setMessage("Playing the reciter…");
    void playAyah(surahNumber, ayahNumber);
  }, [playAyah, surahNumber, ayahNumber]);

  const start = useCallback(async () => {
    stopAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
        recordingUrlRef.current = URL.createObjectURL(blob);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setState("recorded");
        setMessage("Saved on this device. Compare yours with the reciter.");
      };
      recorderRef.current = recorder;
      recorder.start();
      setState("recording");
      setMessage("Recording… recite this ayah now.");
    } catch {
      setMessage("Microphone permission was denied or is unavailable here.");
    }
  }, [stopAudio]);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const playMine = useCallback(() => {
    const url = recordingUrlRef.current;
    if (!url) return;
    stopAudio();
    const audio = new Audio(url);
    audioRef.current?.pause();
    audioRef.current = audio;
    setState("playing");
    audio.onended = () => setState("recorded");
    audio.onerror = () => setState("recorded");
    audio.play().catch(() => setState("recorded"));
  }, [stopAudio]);

  const reset = useCallback(() => {
    audioRef.current?.pause();
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    recordingUrlRef.current = null;
    setState("idle");
    setMessage("Hear the reciter, then record yourself.");
  }, []);

  return (
    <Card className="card-frosted border-primary/30 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Recite ayah {ayahNumber}</h3>
          <p className="text-[11px] text-muted-foreground">Your recording stays on this device.</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          onClick={onClose}
          aria-label="Close recorder"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={hearReference}>
          <Volume2 className="w-3.5 h-3.5 mr-1.5" /> Hear reciter
        </Button>
        {state === "recording" ? (
          <Button size="sm" variant="destructive" onClick={stop}>
            <Square className="w-3.5 h-3.5 mr-1.5" /> Stop
          </Button>
        ) : state === "idle" ? (
          <Button size="sm" onClick={() => void start()}>
            <Mic className="w-3.5 h-3.5 mr-1.5" /> Record
          </Button>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={playMine} disabled={state === "playing"}>
              <Play className="w-3.5 h-3.5 mr-1.5" /> Play yours
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Retry
            </Button>
          </>
        )}
      </div>

      <p className={cn("text-[11px]", state === "recording" ? "text-primary" : "text-muted-foreground")}>
        {message}
      </p>
    </Card>
  );
}

export default AyahRecorder;
