import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PhoneRecorderButton } from "@/components/learn/PhoneRecorderButton";
import type { WavRecording } from "@/lib/audio/wavRecorder";
import { Mic, Square, Play, RotateCcw, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReciteMicProps {
  targetWord: string;
  transliteration: string;
  audioBasePath?: string | undefined;
  onComplete?: ((score: number) => void) | undefined;
}

type RecState = "idle" | "recording" | "recorded" | "playing";

export function ReciteMic({ targetWord, transliteration, audioBasePath = "/audio/noorani", onComplete }: ReciteMicProps) {
  const [state, setState] = useState<RecState>("idle");
  const [feedback, setFeedback] = useState<{ type: "success" | "info" | "neutral"; text: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedUrlRef = useRef<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = URL.createObjectURL(blob);
        stream.getTracks().forEach((t) => t.stop());
        setState("recorded");
        setFeedback({ type: "success", text: "Recorded! Tap play to compare with the target audio." });
        onComplete?.(10);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setState("recording");
      setFeedback({ type: "info", text: "Recording... recite the word now." });
    } catch {
      setFeedback({ type: "neutral", text: "Microphone permission denied or unavailable." });
    }
  }, [onComplete]);

  const importRecording = useCallback((result: WavRecording) => {
    if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
    recordedUrlRef.current = result.url;
    setState("recorded");
    setFeedback({ type: "success", text: "Imported! Tap play to compare with the target audio." });
    onComplete?.(10);
  }, [onComplete]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
  }, []);

  const playRecording = useCallback(() => {
    if (!recordedUrlRef.current) return;
    const audio = new Audio(recordedUrlRef.current);
    audioElRef.current = audio;
    setState("playing");
    audio.onended = () => setState("recorded");
    audio.onerror = () => setState("recorded");
    audio.play().catch(() => setState("recorded"));
  }, []);

  const playTarget = useCallback(() => {
    const audio = new Audio(`${audioBasePath}/target.mp3`);
    audio.play().catch(() => {
      setFeedback({ type: "neutral", text: "A verified reference recording is not available for this exercise yet." });
    });
  }, [audioBasePath]);

  const reset = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setState("idle");
    setFeedback(null);
  }, []);

  return (
    <Card className="p-4 space-y-4 bg-card/50 backdrop-blur-md border-border/40">
      <div className="text-center space-y-1">
        <p className="text-3xl font-arabic text-foreground" dir="rtl">{targetWord}</p>
        <p className="text-xs text-muted-foreground italic">{transliteration}</p>
      </div>

      {state === "idle" && <PhoneRecorderButton onRecording={importRecording} />}

      <div className="flex justify-center gap-2">
        <Button variant="outline" size="sm" onClick={playTarget} className="text-xs">
          <Volume2 className="w-3.5 h-3.5 mr-1.5" />
          Hear target
        </Button>

        {state === "idle" && (
          <Button size="sm" onClick={startRecording} className="text-xs bg-rose-500/90 hover:bg-rose-500">
            <Mic className="w-3.5 h-3.5 mr-1.5" />
            Record
          </Button>
        )}

        {state === "recording" && (
          <Button size="sm" onClick={stopRecording} className={cn("text-xs bg-rose-600 hover:bg-rose-700", "animate-pulse")}>
            <Square className="w-3.5 h-3.5 mr-1.5" />
            Stop
          </Button>
        )}

        {(state === "recorded" || state === "playing") && (
          <>
            <Button size="sm" variant="secondary" onClick={playRecording} disabled={state === "playing"} className="text-xs">
              <Play className="w-3.5 h-3.5 mr-1.5" />
              {state === "playing" ? "Playing…" : "Play yours"}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset} className="text-xs">
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Retry
            </Button>
          </>
        )}
      </div>

      {feedback && (
        <div className={cn(
          "text-[11px] text-center rounded-md py-2 px-3",
          feedback.type === "success" && "bg-emerald-500/10 text-emerald-400",
          feedback.type === "info" && "bg-sky-500/10 text-sky-400",
          feedback.type === "neutral" && "bg-muted/20 text-muted-foreground"
        )}>
          {feedback.text}
        </div>
      )}

      <p className="text-[10px] text-muted-foreground text-center">
        Full speech-to-text comparison coming in a future update.
        For now, record yourself and compare with the target audio.
      </p>
    </Card>
  );
}
