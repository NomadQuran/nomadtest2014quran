import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Mic, Play, Square, RotateCcw, Volume2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { playCellAudio, resolveCellAudio, stopCellAudio } from "@/lib/nooraniCellAudio";

interface CellRecorderProps {
  cellKey: string;
  onClose: () => void;
}

type RecordingState = "idle" | "recording" | "recorded" | "playing";

/** Records a learner's attempt locally and puts it beside the verified target. */
export function CellRecorder({ cellKey, onClose }: CellRecorderProps) {
  const [state, setState] = useState<RecordingState>("idle");
  const [message, setMessage] = useState("Hear the reference, then record yourself.");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingUrlRef = useRef<string | null>(null);
  const target = resolveCellAudio(cellKey);

  useEffect(() => () => {
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    stopCellAudio();
  }, []);

  const hearTarget = useCallback(async () => {
    if (!target) {
      setMessage("A verified reference recording is not available for this cell yet.");
      return;
    }
    setMessage("Playing the verified reference…");
    await playCellAudio(target);
    setMessage("Now record yourself and compare both attempts.");
  }, [target]);

  const start = useCallback(async () => {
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
        setMessage("Recorded locally. Play your attempt and the reference to compare.");
      };
      recorderRef.current = recorder;
      recorder.start();
      setState("recording");
      setMessage("Recording… recite the highlighted cell now.");
    } catch {
      setMessage("Microphone permission was denied or is unavailable in this browser.");
    }
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const playMine = useCallback(() => {
    const url = recordingUrlRef.current;
    if (!url) return;
    const audio = new Audio(url);
    audioRef.current?.pause();
    audioRef.current = audio;
    setState("playing");
    audio.onended = () => setState("recorded");
    audio.onerror = () => setState("recorded");
    audio.play().catch(() => setState("recorded"));
  }, []);

  const reset = useCallback(() => {
    audioRef.current?.pause();
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    recordingUrlRef.current = null;
    setState("idle");
    setMessage("Hear the reference, then record yourself.");
  }, []);

  return (
    <Card className="card-frosted border-primary/30 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Recite this cell</h3>
          <p className="text-[11px] text-muted-foreground">Your recording stays on this device.</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={onClose} aria-label="Close recorder">
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void hearTarget()} disabled={!target}>
          <Volume2 className="w-3.5 h-3.5 mr-1.5" /> Hear reference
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
      {!target && <p className="text-[10px] text-muted-foreground">A reference must be timed by an admin before comparison is available.</p>}
    </Card>
  );
}
