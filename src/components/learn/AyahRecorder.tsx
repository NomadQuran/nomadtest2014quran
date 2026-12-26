import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Mic,
  Play,
  Square,
  RotateCcw,
  Volume2,
  X,
  Sparkles,
  Loader2,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAudio } from "@/context/AudioContext";
import {
  WavRecorder,
  isTooQuiet,
  type WavRecording,
} from "@/lib/audio/wavRecorder";
import { PhoneRecorderButton } from "@/components/learn/PhoneRecorderButton";
import { getExpectedAyah } from "@/lib/ai/recitationCheck";
import type { PhonemizedAyah } from "@/lib/tajweed/phonemizer";
import ExpectedPronunciation from "./ExpectedPronunciation";
import RecitationReport from "./RecitationReport";
import {
  checkWithTajweedFormer,
  warmTajweedModel,
  type CalibratedReportData,
} from "@/lib/tajweed/quranlabClient";
import {
  loadFollower,
  startLiveFollow,
  type LiveFollower,
} from "@/lib/audio/liveFollower";

interface AyahRecorderProps {
  surahNumber: number;
  ayahNumber: number;
  onClose?: (() => void) | undefined;
  hideHearReciter?: boolean | undefined;
  onRecorded?: (() => void) | undefined;
}

type RecordingState = "idle" | "recording" | "recorded" | "playing";

const IDLE_LESSON = "Hear the reciter, then record yourself.";
const IDLE_PRACTICE =
  "Record yourself first, then listen to the reciter to compare.";

/** Local recording, comparison playback and one on-device Tajweed check. */
export function AyahRecorder({
  surahNumber,
  ayahNumber,
  onClose,
  hideHearReciter = false,
  onRecorded,
}: AyahRecorderProps) {
  const { playAyah, stopAudio } = useAudio();
  const [state, setState] = useState<RecordingState>("idle");
  const [message, setMessage] = useState(
    hideHearReciter ? IDLE_PRACTICE : IDLE_LESSON,
  );
  const [expected, setExpected] = useState<PhonemizedAyah | null>(null);
  const [report, setReport] = useState<CalibratedReportData | null>(null);
  const [showExpected, setShowExpected] = useState(false);
  const [checking, setChecking] = useState(false);
  const [dl, setDl] = useState<number | null>(null);
  const checkRef = useRef<AbortController | null>(null);

  const [followN, setFollowN] = useState(0);
  const followRef = useRef<LiveFollower | null>(null);
  const recorderRef = useRef<WavRecorder | null>(null);
  const recordingRef = useRef<WavRecording | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const releaseRecording = useCallback(() => {
    if (recordingRef.current) URL.revokeObjectURL(recordingRef.current.url);
    recordingRef.current = null;
  }, []);

  // Reset whenever the ayah changes
  useEffect(() => {
    checkRef.current?.abort();
    recorderRef.current?.cancel();
    followRef.current?.stop();
    releaseRecording();
    setState("idle");
    setReport(null);
    setChecking(false);
    setDl(null);
    setMessage(hideHearReciter ? IDLE_PRACTICE : IDLE_LESSON);
  }, [surahNumber, ayahNumber, releaseRecording, hideHearReciter]);

  useEffect(() => {
    let active = true;
    void getExpectedAyah(surahNumber, ayahNumber).then((value) => {
      if (active) setExpected(value);
    });
    return () => {
      active = false;
    };
  }, [surahNumber, ayahNumber]);

  useEffect(
    () => () => {
      checkRef.current?.abort();
      recorderRef.current?.cancel();
      followRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (recordingRef.current) URL.revokeObjectURL(recordingRef.current.url);
    },
    [],
  );

  const hearReference = useCallback(() => {
    setMessage("Playing the reciter…");
    void playAyah(surahNumber, ayahNumber);
  }, [playAyah, surahNumber, ayahNumber]);

  // Warm the live follower model and prefetch TajweedFormer ahead of use.
  useEffect(() => {
    void loadFollower().catch(() => undefined);
    warmTajweedModel();
  }, []);

  const start = useCallback(async () => {
    stopAudio();
    setReport(null);
    const recorder = new WavRecorder();
    try {
      await recorder.start();
      recorderRef.current = recorder;
      setState("recording");
      setMessage("Recording… recite this ayah now.");
      setFollowN(0);
      if (expected) {
        try {
          followRef.current = startLiveFollow(
            expected.words.map((w) => w.text),
            recorder,
            setFollowN,
          );
        } catch {
          followRef.current = null;
        }
      }
    } catch {
      recorder.cancel();
      setMessage("Microphone permission was denied or is unavailable here.");
    }
  }, [stopAudio, expected]);

  const accept = useCallback(
    (result: WavRecording) => {
      releaseRecording();
      recordingRef.current = result;
      setState("recorded");
      setMessage(
        "Saved on this device. Compare by ear, or check your Tajweed.",
      );
      onRecorded?.();
    },
    [releaseRecording, onRecorded],
  );

  const stop = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder?.recording) return;
    followRef.current?.stop();
    followRef.current = null;
    const result = await recorder.stop();
    recorderRef.current = null;

    if (isTooQuiet(result.blob, result.durationSeconds)) {
      releaseRecording();
      setState("idle");
      setMessage(
        "That recording came out empty — try again a little closer to the microphone.",
      );
      return;
    }
    accept(result);
  }, [accept, releaseRecording]);

  const playMine = useCallback(() => {
    const recording = recordingRef.current;
    if (!recording) return;
    stopAudio();
    const audio = new Audio(recording.url);
    audioRef.current?.pause();
    audioRef.current = audio;
    setState("playing");
    audio.onended = () => setState("recorded");
    audio.onerror = () => setState("recorded");
    audio.play().catch(() => setState("recorded"));
  }, [stopAudio]);

  const reset = useCallback(() => {
    audioRef.current?.pause();
    releaseRecording();
    setReport(null);
    checkRef.current?.abort();
    setChecking(false);
    setDl(null);
    setState("idle");
    setMessage(hideHearReciter ? IDLE_PRACTICE : IDLE_LESSON);
  }, [releaseRecording, hideHearReciter]);

  const runOnDevice = useCallback(async () => {
    const recording = recordingRef.current;
    if (!recording || checking) return;
    const controller = new AbortController();
    checkRef.current?.abort();
    checkRef.current = controller;
    audioRef.current?.pause();
    stopAudio();
    setState("recorded");
    setChecking(true);
    setMessage("Checking your recitation with TajweedFormer on this device…");
    try {
      const result = await checkWithTajweedFormer(
        surahNumber,
        ayahNumber,
        recording.checkBlob ?? recording.blob,
        (p) => {
          if (controller.signal.aborted) return;
          setDl(p);
          setMessage(`Loading TajweedFormer… ${Math.round(p * 100)}%`);
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setDl(null);
      setReport(result.report);
      setExpected(result.expected);
      setMessage(
        result.report.calibrationMissing
          ? "Showing what was heard."
          : "Here is what was heard compared with the ayah.",
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      toast.error((error as Error).message);
      setMessage("The Tajweed check could not be completed.");
    } finally {
      if (checkRef.current === controller && !controller.signal.aborted) {
        setDl(null);
        setChecking(false);
      }
    }
  }, [ayahNumber, surahNumber, checking, stopAudio]);

  return (
    <Card className="card-frosted rounded-2xl border-border/40 shadow-soft p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Recite ayah {ayahNumber}
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Your recording stays on this device.
          </p>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full"
            onClick={onClose}
            aria-label="Close recorder"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {hideHearReciter ? null : (
          <Button size="sm" variant="outline" onClick={hearReference}>
            <Volume2 className="w-3.5 h-3.5 mr-1.5" /> Hear reciter
          </Button>
        )}
        {state === "recording" ? (
          <Button size="sm" variant="destructive" onClick={() => void stop()}>
            <Square className="w-3.5 h-3.5 mr-1.5" /> Stop
          </Button>
        ) : state === "idle" ? (
          <Button size="sm" onClick={() => void start()}>
            <Mic className="w-3.5 h-3.5 mr-1.5" /> Record
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={playMine}
              disabled={state === "playing" || checking}
            >
              <Play className="w-3.5 h-3.5 mr-1.5" /> Play yours
            </Button>
            {!report ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void runOnDevice()}
                disabled={checking}
              >
                {checking ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                )}
                Check my Tajweed
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={reset}>
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Retry
            </Button>
          </>
        )}
      </div>

      {state === "recording" && expected && (
        <p
          dir="rtl"
          lang="ar"
          className="text-xl leading-[2.2] text-center"
          style={{ fontFamily: "'KFGQPC Hafs Letters', serif" }}
        >
          {expected.words.map((w, i) => (
            <span
              key={i}
              className={cn(
                "transition-colors duration-200",
                i < followN
                  ? "text-primary"
                  : i === followN
                    ? "rounded-md bg-primary/15 text-foreground"
                    : "text-muted-foreground/60",
              )}
            >
              {w.text}{" "}
            </span>
          ))}
        </p>
      )}

      {state === "idle" && expected && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShowExpected((v) => !v)}
        >
          <Eye className="w-3.5 h-3.5 mr-1.5" />
          {showExpected
            ? "Hide expected pronunciation"
            : "Show expected pronunciation"}
        </Button>
      )}
      {state === "idle" && showExpected && expected && (
        <ExpectedPronunciation expected={expected} />
      )}

      {state === "idle" && <PhoneRecorderButton onRecording={accept} />}

      <p
        className={cn(
          "text-[11px]",
          state === "recording" ? "text-primary" : "text-muted-foreground",
        )}
      >
        {message}
      </p>

      {dl !== null && (
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${Math.round(dl * 100)}%` }}
          />
        </div>
      )}

      {report && expected && (
        <RecitationReport
          expected={expected}
          report={report}
          onHearReciter={hideHearReciter ? undefined : hearReference}
          onRetry={reset}
        />
      )}
    </Card>
  );
}

export default AyahRecorder;
