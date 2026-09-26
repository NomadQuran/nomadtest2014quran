/**
 * Final review of a finished lesson plan.
 *
 * Two steps:
 *  1. Record the whole surah in one go.
 *  2. Listen back to that recording while stepping through the ayah cards by
 *     hand, marking each one as a pass or as needing more review.
 *
 * The recording, the date and the ayah-level marks are kept on the device so the
 * review can be reopened later from the lesson plan, or retried from scratch.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ListChecks,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  User,
  Volume2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import AyahCard from "@/components/surah/AyahCard";
import { surahMap } from "@/data/surahs";
import { getStreamingAudioUrl } from "@/data/reciters";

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
import {
  ayahAtTime,
  clearReviewResult,
  getReviewResult,
  loadReviewRecording,
  saveReviewResult,
  type AyahMark,
  type AyahTiming,
  retimeAfterReplace,
} from "@/lib/lessonPlanReview";
import { spliceSegment } from "@/lib/audio/audioSplicer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";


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
  // ?from=overview means the review was started straight from the lesson plan
  // overview card — backing out returns there, not the pace builder.
  const [searchParams] = useSearchParams();
  const backTarget =
    searchParams.get("from") === "overview" ? "/plan" : `/plan?surah=${surahNumber}`;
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
    selectedReciter,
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
  const takeBlobRef = useRef<Blob | null>(null);
  const restoredUrlRef = useRef<string | null>(null);

  // ── Comparing ─────────────────────────────────────────────────────────
  const [current, setCurrent] = useState(1);
  const [marks, setMarks] = useState<Record<number, AyahMark>>({});
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // Where each ayah sits inside the learner's own recording.
  const [timings, setTimings] = useState<Record<number, AyahTiming>>({});
  const [autoFollow, setAutoFollow] = useState(false);
  // Start time of the ayah currently on screen, used when it gets judged.
  const segStartRef = useRef(0);
  // Ayah marker circles stay hidden behind this toggle until asked for.
  const [markersOpen, setMarkersOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Ayah-for-ayah comparison: the reciter's recitation of the ayah on screen.
  const reciterAudioRef = useRef<HTMLAudioElement | null>(null);
  const [reciterPlaying, setReciterPlaying] = useState(false);
  const [reciterLoading, setReciterLoading] = useState(false);
  // When set, the learner's own recording pauses at this second (one ayah only).
  const segmentEndRef = useRef<number | null>(null);
  // True while only one ayah is being played back; the card must not follow then.
  const [segmentMode, setSegmentMode] = useState(false);
  // Moment of the last manual ayah jump; auto-follow pauses briefly after it.
  const manualJumpRef = useRef(0);





  const total = surah?.numberOfAyahs ?? 0;

  useEffect(() => {
    if (useTajweed && surahNumber) prefetchTajweedData(surahNumber);
  }, [surahNumber, useTajweed]);

  // Restore a previously saved review (marks + recording) for this surah.
  useEffect(() => {
    if (!surahNumber) return;
    let cancelled = false;
    const saved = getReviewResult(surahNumber);
    if (!saved) return;
    setMarks(saved.marks || {});
    setSavedAt(saved.completedAt);
    setTakeLength(saved.durationSeconds);
    const savedTimings = saved.ayahTimings || {};
    setTimings(savedTimings);
    // Only follow the recording automatically when every ayah has a timing.
    const surahTotal = surahMap.get(surahNumber)?.numberOfAyahs ?? 0;
    let complete = surahTotal > 0;
    for (let n = 1; n <= surahTotal; n += 1) {
      if (!savedTimings[n]) {
        complete = false;
        break;
      }
    }
    setAutoFollow(complete);
    if (!saved.hasRecording) return;
    void loadReviewRecording(surahNumber).then((blob) => {
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      restoredUrlRef.current = url;
      takeBlobRef.current = blob;
      setTakeUrl(url);
      setRecordingState("done");
      setPhase("compare");
    });
    return () => {
      cancelled = true;
    };
  }, [surahNumber]);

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
      if (restoredUrlRef.current) URL.revokeObjectURL(restoredUrlRef.current);
    },
    [],
  );

  /** Persist the current state of the review (recording + date + marks + timings). */
  const persist = useCallback(
    (nextMarks: Record<number, AyahMark>, nextTimings?: Record<number, AyahTiming>) => {
      if (!surahNumber || !total) return;
      const completedAt = savedAt ?? new Date().toISOString();
      setSavedAt(completedAt);
      void saveReviewResult(
        {
          surahNumber,
          completedAt,
          durationSeconds: takeLength,
          totalAyahs: total,
          marks: nextMarks,
          ayahTimings: nextTimings ?? timings,
        },
        takeBlobRef.current,
      );
    },
    [surahNumber, total, takeLength, savedAt, timings],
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
    takeBlobRef.current = result.blob;
    setTakeUrl(result.url);
    setTakeLength(result.durationSeconds);
    setRecordingState("done");
  }, []);

  /** Start over: clears the saved review for this surah. */
  const retake = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(false);
    setPosition(0);
    if (takeRef.current) URL.revokeObjectURL(takeRef.current.url);
    takeRef.current = null;
    if (restoredUrlRef.current) URL.revokeObjectURL(restoredUrlRef.current);
    restoredUrlRef.current = null;
    takeBlobRef.current = null;
    setTakeUrl(null);
    setTakeLength(0);
    setRecordingState("idle");
    setPhase("record");
    setMarks({});
    setCurrent(1);
    setSavedAt(null);
    setTimings({});
    setAutoFollow(false);
    setSegmentMode(false);
    segStartRef.current = 0;
    void clearReviewResult(surahNumber);
  }, [surahNumber]);

  const ensureAudio = useCallback((): HTMLAudioElement | null => {
    if (!takeUrl) return null;
    if (!audioRef.current) {
      const audio = new Audio(takeUrl);
      audio.playbackRate = playbackRate;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      audio.ontimeupdate = () => {
        setPosition(audio.currentTime);
        // Single-ayah compare: stop at the end of that ayah's slice.
        const stopAt = segmentEndRef.current;
        if (stopAt != null && audio.currentTime >= stopAt) {
          audio.pause();
          segmentEndRef.current = null;
          setPlaying(false);
        }
      };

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

  // Once every ayah has a timing, the card follows the recording on its own —
  // but only during full-recording playback, never when playing a single ayah
  // ("My recitation") or the reciter comparison.
  useEffect(() => {
    if (!autoFollow) return;
    if (segmentMode) return; // single-ayah compare playback
    if (!playing) return; // only follow while the full recording runs
    if (Date.now() - manualJumpRef.current < 900) return; // just jumped by hand
    const n = ayahAtTime(timings, position);
    if (n && n !== current) setCurrent(n);
  }, [autoFollow, segmentMode, playing, timings, position, current]);

  /** Stop the reciter's recitation, if it is playing. */
  const stopReciter = useCallback(() => {
    const a = reciterAudioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    setReciterPlaying(false);
    setReciterLoading(false);
  }, []);

  const togglePlayback = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    stopAudio();
    stopReciter();
    segmentEndRef.current = null;
    setSegmentMode(false);
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [ensureAudio, playing, stopAudio, stopReciter]);

  /** Play only the ayah on screen from the learner's own recording. */
  const playMyAyah = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    const timing = timings[current];
    if (!timing) {
      toast.error("This ayah has no timing yet — mark it while listening first.");
      return;
    }
    stopAudio();
    stopReciter();
    audio.currentTime = timing.start;
    setPosition(timing.start);
    segmentEndRef.current = timing.end;
    setSegmentMode(true);
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [ensureAudio, playing, timings, current, stopAudio, stopReciter]);

  /** Play the chosen reciter's recitation of the ayah on screen. */
  const toggleReciter = useCallback(() => {
    if (reciterPlaying) {
      stopReciter();
      return;
    }
    // Pause the learner's own take so only one voice is heard at a time.
    audioRef.current?.pause();
    setPlaying(false);
    segmentEndRef.current = null;
    stopAudio();

    const url = getStreamingAudioUrl(selectedReciter.id, surahNumber, current);
    if (!url) {
      toast.error("This reciter has no audio for that ayah.");
      return;
    }
    let audio = reciterAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.setAttribute("playsinline", "true");
      audio.preload = "auto";
      reciterAudioRef.current = audio;
    }
    audio.onended = () => setReciterPlaying(false);
    audio.onerror = () => {
      setReciterPlaying(false);
      setReciterLoading(false);
      toast.error("Could not load the reciter's audio.");
    };
    audio.oncanplay = () => setReciterLoading(false);
    if (audio.src !== url) {
      audio.src = url;
      audio.load();
    }
    audio.currentTime = 0;
    setReciterLoading(true);
    void audio
      .play()
      .then(() => setReciterPlaying(true))
      .catch(() => {
        setReciterPlaying(false);
        setReciterLoading(false);
      });
  }, [reciterPlaying, stopReciter, stopAudio, selectedReciter, surahNumber, current]);

  // Switching ayah stops the reciter so the two voices never overlap.
  useEffect(() => {
    stopReciter();
  }, [current, stopReciter]);

  useEffect(
    () => () => {
      const a = reciterAudioRef.current;
      if (a) {
        a.pause();
        a.onended = null;
        a.onerror = null;
        a.oncanplay = null;
        a.src = "";
        reciterAudioRef.current = null;
      }
    },
    [],
  );


  const seekTo = useCallback(
    (seconds: number) => {
      const audio = ensureAudio();
      if (!audio) return;
      segmentEndRef.current = null;
      setSegmentMode(false);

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

  /** Move to an ayah by hand; jumps the recording there once it has a timing. */
  const goToAyah = useCallback(
    (n: number) => {
      const clamped = Math.max(1, Math.min(total || 1, n));
      manualJumpRef.current = Date.now();
      setCurrent(clamped);
      const timing = timings[clamped];
      if (timing) {
        seekTo(timing.start);
        segStartRef.current = timing.start;
      } else {
        segStartRef.current = audioRef.current?.currentTime ?? position;
      }
    },
    [total, timings, seekTo, position],
  );

  /** Mark the ayah on screen. Tapping the same mark again clears it. */
  const setMark = useCallback(
    (n: number, mark: AyahMark) => {
      const at = audioRef.current?.currentTime ?? position;
      const nextMarks = { ...marks };
      const clearing = nextMarks[n] === mark;
      if (clearing) {
        delete nextMarks[n];
      } else {
        nextMarks[n] = mark;
      }

      // Capture where this ayah ends inside the recording, so a later replay
      // can switch the card on its own. Once every ayah has a timing, the map
      // is locked: marking pass/needs-work only changes the verdict, never the
      // timestamps (re-timing is done via "Redo ayah timings" or re-recording).
      let timingsComplete = total > 0;
      for (let i = 1; i <= total; i += 1) {
        if (!timings[i]) {
          timingsComplete = false;
          break;
        }
      }
      let nextTimings = timings;
      if (!clearing && !autoFollow && !timingsComplete) {
        const start = timings[n]?.start ?? segStartRef.current;
        if (at > start + 0.2) {
          nextTimings = { ...timings, [n]: { start, end: at } };
          segStartRef.current = at;
        }
      }

      setMarks(nextMarks);
      if (nextTimings !== timings) setTimings(nextTimings);
      // Only a pass moves on; "needs work" stays so the ayah can be re-recorded.
      if (!clearing && mark === "pass") setCurrent((c) => (c === n ? Math.min(total, c + 1) : c));

      if (timingsComplete) setAutoFollow(true);

      persist(nextMarks, nextTimings);
    },
    [total, persist, marks, timings, position, autoFollow],
  );

  // ── Re-recording one ayah inside the full take ─────────────────────────
  const [reRecordOpen, setReRecordOpen] = useState(false);
  const [reRecordState, setReRecordState] = useState<"idle" | "recording" | "done">("idle");
  const [reRecordElapsed, setReRecordElapsed] = useState(0);
  const [reRecordUrl, setReRecordUrl] = useState<string | null>(null);
  const [reRecordPlaying, setReRecordPlaying] = useState(false);
  const [splicing, setSplicing] = useState(false);
  const ayahRecorderRef = useRef<WavRecorder | null>(null);
  const ayahTakeRef = useRef<Blob | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Running timer while re-recording a single ayah.
  useEffect(() => {
    if (reRecordState !== "recording") return;
    const started = Date.now();
    setReRecordElapsed(0);
    const id = window.setInterval(() => setReRecordElapsed((Date.now() - started) / 1000), 250);
    return () => window.clearInterval(id);
  }, [reRecordState]);

  const resetAyahTake = useCallback(() => {
    ayahRecorderRef.current?.cancel();
    ayahRecorderRef.current = null;
    previewAudioRef.current?.pause();
    previewAudioRef.current = null;
    setReRecordPlaying(false);
    setReRecordUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    ayahTakeRef.current = null;
    setReRecordState("idle");
    setReRecordElapsed(0);
  }, []);

  const openReRecord = useCallback(() => {
    audioRef.current?.pause();
    setPlaying(false);
    segmentEndRef.current = null;
    setSegmentMode(false);
    stopReciter();
    resetAyahTake();
    setReRecordOpen(true);
  }, [stopReciter, resetAyahTake]);

  const closeReRecord = useCallback(() => {
    resetAyahTake();
    setReRecordOpen(false);
  }, [resetAyahTake]);

  const startAyahRecording = useCallback(async () => {
    stopAudio();
    const recorder = new WavRecorder();
    try {
      await recorder.start();
      ayahRecorderRef.current = recorder;
      setReRecordState("recording");
    } catch {
      recorder.cancel();
      toast.error("Microphone permission was denied or is unavailable here.");
    }
  }, [stopAudio]);

  const stopAyahRecording = useCallback(async () => {
    const recorder = ayahRecorderRef.current;
    if (!recorder?.recording) return;
    const result = await recorder.stop();
    ayahRecorderRef.current = null;
    if (isTooQuiet(result.blob, result.durationSeconds)) {
      URL.revokeObjectURL(result.url);
      setReRecordState("idle");
      toast.error("That take came out empty — try again closer to the microphone.");
      return;
    }
    ayahTakeRef.current = result.blob;
    setReRecordUrl(result.url);
    setReRecordElapsed(result.durationSeconds);
    setReRecordState("done");
  }, []);

  const togglePreview = useCallback(() => {
    if (!reRecordUrl) return;
    let audio = previewAudioRef.current;
    if (!audio || audio.src !== reRecordUrl) {
      audio?.pause();
      audio = new Audio(reRecordUrl);
      audio.onended = () => setReRecordPlaying(false);
      previewAudioRef.current = audio;
    }
    if (reRecordPlaying) {
      audio.pause();
      setReRecordPlaying(false);
      return;
    }
    audio.currentTime = 0;
    void audio
      .play()
      .then(() => setReRecordPlaying(true))
      .catch(() => setReRecordPlaying(false));
  }, [reRecordUrl, reRecordPlaying]);

  /** Put the new take in place of this ayah inside the full-surah recording. */
  const applyAyahRecording = useCallback(async () => {
    const full = takeBlobRef.current;
    const piece = ayahTakeRef.current;
    const timing = timings[current];
    if (!full || !piece || !timing) {
      toast.error("Mark this ayah while listening first, so we know where it sits.");
      return;
    }
    setSplicing(true);
    try {
      const result = await spliceSegment(full, piece, timing.start, timing.end);
      const nextTimings = retimeAfterReplace(timings, current, result.segmentSeconds);

      audioRef.current?.pause();
      audioRef.current = null;
      setPlaying(false);
      segmentEndRef.current = null;
      setSegmentMode(false);

      if (takeRef.current) {
        URL.revokeObjectURL(takeRef.current.url);
        takeRef.current = null;
      }
      if (restoredUrlRef.current) URL.revokeObjectURL(restoredUrlRef.current);
      const url = URL.createObjectURL(result.blob);
      restoredUrlRef.current = url;
      takeBlobRef.current = result.blob;
      setTakeUrl(url);
      setTakeLength(result.durationSeconds);
      setTimings(nextTimings);
      setPosition(0);

      const completedAt = savedAt ?? new Date().toISOString();
      setSavedAt(completedAt);
      await saveReviewResult(
        {
          surahNumber,
          completedAt,
          durationSeconds: result.durationSeconds,
          totalAyahs: total,
          marks,
          ayahTimings: nextTimings,
        },
        result.blob,
      );
      closeReRecord();
      toast.success(`Ayah ${current} replaced in your recording.`);
    } catch {
      toast.error("Could not put that take into your recording.");
    } finally {
      setSplicing(false);
    }
  }, [timings, current, savedAt, surahNumber, total, marks, closeReRecord]);


  const row = useMemo(() => ayahs.find((a) => a.number === current), [ayahs, current]);
  const isTajweed = !!(useTajweed && row?.hasTajweed);
  const markValues = Object.values(marks);
  const passCount = markValues.filter((m) => m === "pass").length;
  const reviewCount = markValues.filter((m) => m === "review").length;
  const judged = passCount + reviewCount;
  const currentMark = marks[current];
  const timingsComplete = useMemo(() => {
    if (!total) return false;
    for (let n = 1; n <= total; n += 1) if (!timings[n]) return false;
    return true;
  }, [total, timings]);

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
      {/* Just a small back arrow — no header bar */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-3 left-3 z-20 h-9 w-9 rounded-full bg-card/60 backdrop-blur-md"
        onClick={() => navigate(backTarget)}
        aria-label="Back to plan"
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>


      {/* Record this one ayah again and drop it into the full recording */}
      <Dialog
        open={reRecordOpen}
        onOpenChange={(open) => {
          if (!open) closeReRecord();
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Record ayah {current} again</DialogTitle>
            <DialogDescription>
              Recite just this ayah. It replaces that part of your full recording, and the
              rest stays as it is.
            </DialogDescription>
          </DialogHeader>

          {row && (
            <p
              className="text-center leading-loose text-foreground"
              style={{ fontSize: `${arabicFontSize * 0.9}px` }}
              dir="rtl"
            >
              {row.plainArabic}
            </p>
          )}

          <div className="text-center text-2xl font-semibold tabular-nums text-foreground">
            {formatTime(reRecordElapsed)}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {reRecordState === "recording" ? (
              <Button
                variant="destructive"
                className="rounded-full"
                onClick={() => void stopAyahRecording()}
              >
                <Square className="w-4 h-4 mr-2" /> Stop
              </Button>
            ) : reRecordState === "done" ? (
              <>
                <Button variant="outline" className="rounded-full" onClick={togglePreview}>
                  {reRecordPlaying ? (
                    <Pause className="w-4 h-4 mr-2" />
                  ) : (
                    <Play className="w-4 h-4 mr-2" />
                  )}
                  Listen
                </Button>
                <Button
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => {
                    resetAyahTake();
                  }}
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Again
                </Button>
                <Button
                  className="rounded-full"
                  disabled={splicing}
                  onClick={() => void applyAyahRecording()}
                >
                  <Check className="w-4 h-4 mr-2" />
                  {splicing ? "Saving…" : "Use this take"}
                </Button>
              </>
            ) : (
              <Button className="rounded-full" onClick={() => void startAyahRecording()}>
                <Mic className="w-4 h-4 mr-2" /> Start recording
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>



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
                <Button
                  className="rounded-full"
                  onClick={() => {
                    setPhase("compare");
                    persist(marks);
                  }}
                >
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
              <div className="flex items-center justify-end mb-2 text-xs text-muted-foreground px-1">
                <span className={cn(playing && "text-primary")}>
                  {formatTime(position)} / {formatTime(takeLength)}
                </span>
              </div>

              <div className="mb-2 flex items-center justify-center gap-2 px-1 text-xs text-muted-foreground">
                <span>
                  Ayah {current} of {total}
                </span>
                {timingsComplete && (
                  <button
                    type="button"
                    onClick={() => setAutoFollow((a) => !a)}
                    aria-pressed={autoFollow}
                    className={cn(
                      "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
                      autoFollow
                        ? "bg-primary/20 border-primary/50 text-primary"
                        : "bg-muted/40 border-border/60 text-muted-foreground",
                    )}
                  >
                    <Crosshair className="w-3 h-3" />
                    {autoFollow ? "Auto-follow on" : "Auto-follow off"}
                  </button>
                )}
              </div>

              {/* Ayah markers hidden behind a toggle; they expand and push content down */}
              <div className="mb-3 px-1">
                <button
                  type="button"
                  onClick={() => setMarkersOpen((o) => !o)}
                  aria-expanded={markersOpen}
                  aria-label={markersOpen ? "Hide ayah markers" : "Show ayah markers"}
                  className="mx-auto flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/60 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors active:bg-muted/60"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  {judged}/{total} checked
                  <ChevronDown
                    className={cn("w-3.5 h-3.5 transition-transform", markersOpen && "rotate-180")}
                  />
                </button>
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
              {markersOpen && (
                <div className="mb-3 flex flex-wrap gap-1.5 justify-center px-1 animate-fade-in">
                {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
                  const mark = marks[n];
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        goToAyah(n);
                        setMarkersOpen(false);
                      }}
                      aria-label={`Ayah ${n}${mark === "pass" ? " — passed" : mark === "review" ? " — needs review" : ""}`}
                      aria-current={n === current}
                      className={cn(
                        "h-7 min-w-7 px-1 rounded-full text-[11px] font-medium tabular-nums border transition-colors",
                        mark === "pass" &&
                          "bg-primary/20 border-primary/50 text-primary",
                        mark === "review" &&
                          "bg-destructive/15 border-destructive/50 text-destructive",
                        !mark && "bg-muted/40 border-border/60 text-muted-foreground",
                        n === current && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                      )}
                    >
                      {n}
                    </button>
                  );
                })}
                </div>
              )}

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

              {/* Ayah-for-ayah compare: your voice vs the chosen reciter */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button
                  variant={playing && segmentMode ? "default" : "outline"}
                  size="sm"
                  className="rounded-full"
                  onClick={playMyAyah}
                  disabled={!timings[current]}
                  aria-label="Play my recitation of this ayah"
                >
                  {playing ? <Pause className="w-3.5 h-3.5 mr-1.5" /> : <User className="w-3.5 h-3.5 mr-1.5" />}
                  My recitation
                </Button>
                <Button
                  variant={reciterPlaying ? "default" : "outline"}
                  size="sm"
                  className="rounded-full"
                  onClick={toggleReciter}
                  aria-label={`Play ${selectedReciter.name} reciting this ayah`}
                >
                  {reciterPlaying ? (
                    <Pause className="w-3.5 h-3.5 mr-1.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {reciterLoading ? "Loading…" : "Reciter"}
                </Button>
              </div>

              <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                {timings[current]
                  ? `Compare ayah ${current} with ${selectedReciter.name}`
                  : `Mark this ayah first to play just your ayah ${current}`}
              </p>

              <Progress value={(judged / Math.max(1, total)) * 100} className="h-1.5 mt-4" />


              {/* Did this ayah match your recording? */}
              <div className="mt-4 flex items-center justify-center gap-1.5">
                <Button
                  size="sm"
                  className={cn(
                    "rounded-full px-3 h-9 text-xs",
                    currentMark === "pass"
                      ? "bg-green-600 text-white border border-green-600 hover:bg-green-600"
                      : "bg-transparent border border-primary text-foreground hover:bg-muted/50 ring-1 ring-primary",
                  )}
                  onClick={() => setMark(current, "pass")}
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  {currentMark === "pass" ? "Passed" : "It matched"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full px-3 h-9 text-xs bg-transparent"
                  onClick={openReRecord}
                >
                  <Mic className="w-3.5 h-3.5 mr-1" />
                  Re-record
                </Button>
                <Button
                  size="sm"
                  className={cn(
                    "rounded-full px-3 h-9 text-xs",
                    currentMark === "review"
                      ? "bg-red-600 text-white border border-red-600 hover:bg-red-600"
                      : "bg-transparent border border-primary text-foreground hover:bg-muted/50 ring-1 ring-primary",
                  )}
                  onClick={() => setMark(current, "review")}
                >
                  <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                  {currentMark === "review" ? "Needs review" : "Needs work"}
                </Button>
              </div>
            </div>
          </main>

          {/* Bottom controls: your own recording + manual ayah stepping */}
          <div className="border-t border-border/40 bg-card/80 backdrop-blur-md p-4 sticky bottom-0 z-10">
            <div className="max-w-xl mx-auto space-y-3">
              {/* Ayah-for-ayah compare: your voice vs the chosen reciter — once all timings are captured */}
              {timingsComplete && (
                <div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={playing && segmentMode ? "default" : "outline"}
                      size="sm"
                      className="rounded-full"
                      onClick={playMyAyah}
                      disabled={!timings[current]}
                      aria-label="Play my recitation of this ayah"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5 mr-1.5" /> : <User className="w-3.5 h-3.5 mr-1.5" />}
                      My recitation
                    </Button>
                    <Button
                      variant={reciterPlaying ? "default" : "outline"}
                      size="sm"
                      className="rounded-full"
                      onClick={toggleReciter}
                      aria-label={`Play ${selectedReciter.name} reciting this ayah`}
                    >
                      {reciterPlaying ? (
                        <Pause className="w-3.5 h-3.5 mr-1.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 mr-1.5" />
                      )}
                      {reciterLoading ? "Loading…" : "Reciter"}
                    </Button>
                  </div>
                  <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                    {timings[current]
                      ? `Compare ayah ${current} with ${selectedReciter.name}`
                      : `Mark this ayah first to play just your ayah ${current}`}
                  </p>
                </div>
              )}

              {/* Did this ayah match your recording? */}
              <div className="flex items-center justify-center gap-1.5">
                <Button
                  size="sm"
                  className={cn(
                    "rounded-full px-3 h-9 text-xs",
                    currentMark === "pass"
                      ? "bg-green-600 text-white border border-green-600 hover:bg-green-600"
                      : "bg-transparent border border-primary text-foreground hover:bg-muted/50 ring-1 ring-primary",
                  )}
                  onClick={() => setMark(current, "pass")}
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  {currentMark === "pass" ? "Passed" : "It matched"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full px-3 h-9 text-xs bg-transparent"
                  onClick={openReRecord}
                >
                  <Mic className="w-3.5 h-3.5 mr-1" />
                  Re-record
                </Button>
                <Button
                  size="sm"
                  className={cn(
                    "rounded-full px-3 h-9 text-xs",
                    currentMark === "review"
                      ? "bg-red-600 text-white border border-red-600 hover:bg-red-600"
                      : "bg-transparent border border-primary text-foreground hover:bg-muted/50 ring-1 ring-primary",
                  )}
                  onClick={() => setMark(current, "review")}
                >
                  <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                  {currentMark === "review" ? "Needs review" : "Needs work"}
                </Button>
              </div>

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
                  onClick={() => goToAyah(current - 1)}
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
                  onClick={() => goToAyah(current + 1)}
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

            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LessonPlanReviewPage;
