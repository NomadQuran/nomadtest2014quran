/**
 * Final review of a finished lesson plan.
 *
 * Two steps:
 *  1. Record the whole surah in one go.
 *  2. Listen back to that recording while stepping through the ayah cards by
 *     hand, ticking off whichever ones matched.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trophy,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import AyahCard from "@/components/surah/AyahCard";
import { surahMap } from "@/data/surahs";
import { useAudio } from "@/context/AudioContext";
import { useQuran } from "@/context/QuranContext";
import { useQuranData } from "@/hooks/useQuranData";
import {
  buildTajweedForSurah,
  ensureColrv2TajweedForSurah,
  prefetchTajweedData,
} from "@/lib/tajweedOverlay";
import { useHideBottomNav } from "@/hooks/useHideBottomNav";
import { WavRecorder, isTooQuiet, type WavRecording } from "@/lib/audio/wavRecorder";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface AyahRow {
  number: number;
  plainArabic: string;
  tajweedHtml: string;
  hasTajweed: boolean;
  translation: string;
  transliteration: string;
}

const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const LessonPlanReviewPage: React.FC = () => {
  const { surahNumber: surahParam } = useParams();
  const surahNumber = Number(surahParam);
  const navigate = useNavigate();
  useHideBottomNav(true);

  const surah = surahMap.get(surahNumber);
  const {
    selectedEdition,
    useTajweed,
    showTranslation,
    showTransliteration,
    arabicFontSize,
    tajweedFontSize,
    tajweedColorMode,
    updateProgress,
  } = useQuran();
  const { fetchSurah } = useQuranData();
  const { stopAudio } = useAudio();

  const [ayahs, setAyahs] = useState<AyahRow[]>([]);
  const [textLoading, setTextLoading] = useState(true);
  const [ayahCardOpacity] = useState(() =>
    parseFloat(localStorage.getItem("ayah-card-opacity") || "0.85"),
  );

  // ── Recording ─────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<"record" | "compare">("record");
  const [recordingState, setRecordingState] = useState<"idle" | "recording" | "done">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [takeUrl, setTakeUrl] = useState<string | null>(null);
  const [takeLength, setTakeLength] = useState(0);
  const recorderRef = useRef<WavRecorder | null>(null);
  const takeRef = useRef<WavRecording | null>(null);

  // ── Comparing ─────────────────────────────────────────────────────────
  const [current, setCurrent] = useState(1);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const total = surah?.numberOfAyahs ?? 0;

  useEffect(() => {
    if (useTajweed && surahNumber) prefetchTajweedData(surahNumber);
  }, [surahNumber, useTajweed]);

  // Load the surah text with the learner's display preferences.
  useEffect(() => {
    if (!surahNumber) return;
    let cancelled = false;
    setTextLoading(true);
    setAyahs([]);
    const lang = selectedEdition?.languageCode || "en";
    fetchSurah(surahNumber, false, lang, selectedEdition, { skipTransliteration: false })
      .then(async (data) => {
        if (cancelled || !data) return;
        const tr = new Map(data.translation.map((a) => [a.numberInSurah, a.text] as const));
        const tl = new Map(data.transliteration.map((a) => [a.numberInSurah, a.text] as const));
        setAyahs(
          data.arabic.map((a) => ({
            number: a.numberInSurah,
            plainArabic: a.text,
            tajweedHtml: a.text,
            hasTajweed: false,
            translation: tr.get(a.numberInSurah) || "",
            transliteration: tl.get(a.numberInSurah) || "",
          })),
        );
        if (useTajweed) {
          const needsDarkTajweedFont = tajweedColorMode === "dark";
          const map = await buildTajweedForSurah(
            surahNumber,
            data.arabic.map((a) => ({ verse: a.numberInSurah, text: a.text })),
            { loadFonts: needsDarkTajweedFont ? "none" : "await" },
          );
          if (needsDarkTajweedFont) {
            await ensureColrv2TajweedForSurah(surahNumber, { loadFonts: "await" });
          }
          if (cancelled || map.size === 0) return;
          setAyahs((prev) =>
            prev.map((r) => {
              const html = map.get(r.number);
              return html ? { ...r, tajweedHtml: html, hasTajweed: true } : r;
            }),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTextLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [surahNumber, selectedEdition, fetchSurah, useTajweed, tajweedColorMode]);

  // Running timer while recording.
  useEffect(() => {
    if (recordingState !== "recording") return;
    const started = Date.now();
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((Date.now() - started) / 1000), 250);
    return () => window.clearInterval(id);
  }, [recordingState]);

  useEffect(
    () => () => {
      recorderRef.current?.cancel();
      audioRef.current?.pause();
      if (takeRef.current) URL.revokeObjectURL(takeRef.current.url);
    },
    [],
  );

  const startRecording = useCallback(async () => {
    stopAudio();
    const recorder = new WavRecorder();
    try {
      await recorder.start();
      recorderRef.current = recorder;
      setRecordingState("recording");
    } catch {
      recorder.cancel();
      toast.error("Microphone permission was denied or is unavailable here.");
    }
  }, [stopAudio]);

  const stopRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder?.recording) return;
    const result = await recorder.stop();
    recorderRef.current = null;
    if (isTooQuiet(result.blob, result.durationSeconds)) {
      URL.revokeObjectURL(result.url);
      setRecordingState("idle");
      toast.error("That recording came out empty — try again closer to the microphone.");
      return;
    }
    if (takeRef.current) URL.revokeObjectURL(takeRef.current.url);
    takeRef.current = result;
    setTakeUrl(result.url);
    setTakeLength(result.durationSeconds);
    setRecordingState("done");
  }, []);

  const retake = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(false);
    setPosition(0);
    if (takeRef.current) URL.revokeObjectURL(takeRef.current.url);
    takeRef.current = null;
    setTakeUrl(null);
    setTakeLength(0);
    setRecordingState("idle");
    setPhase("record");
  }, []);

  const ensureAudio = useCallback((): HTMLAudioElement | null => {
    if (!takeUrl) return null;
    if (!audioRef.current) {
      const audio = new Audio(takeUrl);
      audio.playbackRate = playbackRate;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      audio.ontimeupdate = () => setPosition(audio.currentTime);
      audio.onloadedmetadata = () => {
        if (audio.duration && isFinite(audio.duration)) {
          setTakeLength(audio.duration);
        }
      };
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [takeUrl, playbackRate]);

  // Keep playback rate in sync when it changes.
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  const togglePlayback = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    stopAudio();
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [ensureAudio, playing, stopAudio]);

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = ensureAudio();
      if (!audio) return;
      audio.currentTime = Math.max(0, Math.min(audio.duration || takeLength, seconds));
      setPosition(audio.currentTime);
    },
    [ensureAudio, takeLength],
  );

  const restart = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    audio.currentTime = 0;
    setPosition(0);
  }, [ensureAudio]);

  const seekBy = useCallback(
    (delta: number) => {
      const audio = ensureAudio();
      if (!audio) return;
      audio.currentTime = Math.max(0, Math.min(audio.duration || takeLength, audio.currentTime + delta));
      setPosition(audio.currentTime);
    },
    [ensureAudio, takeLength],
  );

  const toggleMatched = useCallback((n: number) => {
    setMatched((prev) => {
      const next = new Set(prev);
      if (next.has(n)) {
        next.delete(n);
      } else {
        next.add(n);
        // Auto-advance to the next ayah when marking as matched.
        setCurrent((c) => Math.min(total, c + 1));
      }
      return next;
    });
  }, [total]);

  const row = useMemo(() => ayahs.find((a) => a.number === current), [ayahs, current]);
  const isTajweed = !!(useTajweed && row?.hasTajweed);
  const matchedCount = matched.size;

  if (!surah) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-muted-foreground text-center">This surah isn't available.</p>
        <Button onClick={() => navigate("/plan")}>Back to plan</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-border/40 bg-card/80 backdrop-blur-md sticky top-0 z-20">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(`/plan?surah=${surahNumber}`)}
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold truncate flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-primary shrink-0" />
            Final review
          </h1>
          <p className="text-xs text-muted-foreground truncate">
            {surah.englishName} ·{" "}
            {phase === "record" ? "Recite the whole surah" : `${matchedCount} / ${total} matched`}
          </p>
        </div>
      </div>

      {/* ── Step 1: record the whole surah ─────────────────────────────── */}
      {phase === "record" ? (
        <main className="flex-1 flex flex-col items-center justify-center p-4">
          <Card className="card-frosted border-primary/30 p-6 w-full max-w-xl space-y-4 text-center">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Recite {surah.englishName} from memory
              </h2>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Record the whole surah in one go — all {total} ayahs, without stopping. Your
                recording stays on this device.
              </p>
            </div>

            <div className="text-3xl font-semibold text-foreground tabular-nums">
              {formatTime(recordingState === "recording" ? elapsed : takeLength)}
            </div>

            {recordingState === "recording" ? (
              <Button
                size="lg"
                variant="destructive"
                className="rounded-full"
                onClick={() => void stopRecording()}
              >
                <Square className="w-4 h-4 mr-2" /> Stop recording
              </Button>
            ) : recordingState === "done" ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button className="rounded-full" onClick={() => setPhase("compare")}>
                  <Play className="w-4 h-4 mr-2" /> Listen and compare
                </Button>
                <Button variant="ghost" className="rounded-full" onClick={retake}>
                  <RotateCcw className="w-4 h-4 mr-2" /> Record again
                </Button>
              </div>
            ) : (
              <Button size="lg" className="rounded-full" onClick={() => void startRecording()}>
                <Mic className="w-4 h-4 mr-2" /> Start recording
              </Button>
            )}

            {recordingState === "recording" && (
              <p className="text-[11px] text-primary">Recording… recite now.</p>
            )}
          </Card>
        </main>
      ) : (
        /* ── Step 2: listen back, step through the ayahs by hand ───────── */
        <>
          <main className="flex-1 flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-xl">
              <div className="flex items-center justify-between mb-2 text-xs text-muted-foreground px-1">
                <span>
                  Ayah {current} of {total}
                </span>
                <span className={cn(playing && "text-primary")}>
                  {formatTime(position)} / {formatTime(takeLength)}
                </span>
              </div>

              {/* Recording progress bar — always visible during compare */}
              <div className="mb-3 px-1">
                <Slider
                  value={[position]}
                  max={takeLength || 1}
                  step={0.1}
                  onValueChange={(v) => seekTo(v[0])}
                  className="w-full"
                  aria-label="Seek recording"
                />
                <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                  <span>{formatTime(position)}</span>
                  <span>{formatTime(takeLength)}</span>
                </div>
              </div>

              {textLoading ? (
                <div className="space-y-4 animate-pulse card-frosted border border-border/50 rounded-lg p-6 sm:p-8">
                  <div className="h-8 bg-muted/50 rounded" />
                  <div className="h-8 bg-muted/50 rounded w-5/6 mx-auto" />
                  <div className="h-4 bg-muted/30 rounded mt-6" />
                </div>
              ) : row ? (
                <AyahCard
                  key={row.number}
                  surahNumber={surahNumber}
                  ayahNumber={row.number}
                  arabicText={isTajweed ? row.tajweedHtml : row.plainArabic}
                  translation={row.translation}
                  transliteration={row.transliteration}
                  isTajweed={isTajweed}
                  index={current - 1}
                  skipAnimation
                  ayahCardOpacity={ayahCardOpacity}
                  showTransliteration={showTransliteration}
                  showTranslation={showTranslation}
                  useTajweed={useTajweed}
                  tajweedColorMode={tajweedColorMode}
                  arabicFontSize={arabicFontSize}
                  tajweedFontSize={tajweedFontSize}
                  onUpdateProgress={updateProgress}
                  isThisPlaying={false}
                  isThisLoading={false}
                  isCurrentAyah={false}
                  onPlayAyah={() => undefined}
                  onStopAudio={stopAudio}
                  hideActions
                  hideNumber
                />
              ) : null}

              <Progress value={(current / Math.max(1, total)) * 100} className="h-1.5 mt-4" />

              {/* Did this ayah match? */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <Button
                  variant={matched.has(current) ? "default" : "outline"}
                  size="sm"
                  className="rounded-full"
                  onClick={() => toggleMatched(current)}
                >
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  {matched.has(current) ? "Matched" : "Mark as matched"}
                </Button>
                {matched.has(current) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full"
                    onClick={() => toggleMatched(current)}
                    aria-label="Clear match"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </main>

          {/* Bottom controls: your own recording + manual ayah stepping */}
          <div className="border-t border-border/40 bg-card/80 backdrop-blur-md p-4 sticky bottom-0 z-10">
            <div className="max-w-xl mx-auto space-y-3">
              {/* Playback controls: restart, seek back, play/pause, seek fwd, speed */}
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full shrink-0"
                  onClick={restart}
                  aria-label="Restart recording"
                >
                  <RotateCcw className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full shrink-0"
                  disabled={current <= 1}
                  onClick={() => setCurrent((n) => Math.max(1, n - 1))}
                  aria-label="Previous ayah"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>

                <Button
                  size="icon"
                  className="h-14 w-14 rounded-full"
                  onClick={togglePlayback}
                  aria-label={playing ? "Pause my recording" : "Play my recording"}
                >
                  {playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
                </Button>

                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full shrink-0"
                  disabled={current >= total}
                  onClick={() => setCurrent((n) => Math.min(total, n + 1))}
                  aria-label="Next ayah"
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>

                <Button
                  variant={playbackRate !== 1 ? "default" : "ghost"}
                  size="sm"
                  className="h-10 rounded-full shrink-0 min-w-[3.5rem] font-medium tabular-nums"
                  onClick={() => {
                    const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
                    const idx = speeds.indexOf(playbackRate);
                    setPlaybackRate(speeds[(idx + 1) % speeds.length]);
                  }}
                  aria-label={`Playback speed ${playbackRate}x`}
                >
                  {playbackRate}x
                </Button>
              </div>

              {/* Secondary row: fine seek + retake */}
              <div className="flex items-center justify-center gap-2">
                <Button variant="ghost" size="sm" className="rounded-full" onClick={() => seekBy(-5)}>
                  −5s
                </Button>
                <Button variant="ghost" size="sm" className="rounded-full" onClick={() => seekBy(5)}>
                  +5s
                </Button>
                <Button variant="ghost" size="sm" className="rounded-full" onClick={retake}>
                  <Mic className="w-3.5 h-3.5 mr-1.5" /> Record again
                </Button>
              </div>

              <p className="text-center text-[11px] text-muted-foreground">
                Listen to your own recitation and skip between ayahs to check it matches.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LessonPlanReviewPage;
