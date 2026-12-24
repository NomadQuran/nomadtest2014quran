/**
 * Listening session for a recitation shared by a friend or posted in a league.
 *
 * Modeled on the lesson plan's final review: the sender's full-surah recording
 * plays with a seek bar and speed control, the ayah cards follow the recording
 * on their own using the sender's captured timings, and each ayah can be heard
 * from the sender's own voice or from the listener's chosen reciter for an
 * ayah-for-ayah comparison. The verse text uses the listener's own display
 * settings (Tajweed, font size, transliteration, translation).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "@/lib/router-compat";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  User,
  Volume2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import AyahCard from "@/components/surah/AyahCard";
import { surahMap } from "@/data/surahs";
import { getStreamingAudioUrl } from "@/data/reciters";

import { useAudio } from "@/context/AudioContext";
import { useQuran } from "@/context/QuranContext";
import { useQuranData } from "@/hooks/useQuranData";
import { useHideBottomNav } from "@/hooks/useHideBottomNav";
import {
  buildTajweedForSurah,
  ensureColrv2TajweedForSurah,
  prefetchTajweedData,
} from "@/lib/tajweedOverlay";
import { ayahAtTime } from "@/lib/lessonPlanReview";
import {
  getSharedRecitation,
  getSharedRecitationUrl,
  reportRecitationDownloaded,
  type SharedRecitation,
} from "@/lib/recitationShare";
import {
  cacheSharedRecitation,
  loadCachedSharedRecitation,
} from "@/lib/sharedRecitationCache";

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

const SharedRecitationSessionPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  useHideBottomNav(true);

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

  const [shared, setShared] = useState<SharedRecitation | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [ayahs, setAyahs] = useState<AyahRow[]>([]);
  const [textLoading, setTextLoading] = useState(true);
  const [ayahCardOpacity] = useState(() =>
    parseFloat(localStorage.getItem("ayah-card-opacity") || "0.85"),
  );

  const [current, setCurrent] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [autoFollow, setAutoFollow] = useState(true);
  const [markersOpen, setMarkersOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const reciterAudioRef = useRef<HTMLAudioElement | null>(null);
  const [reciterPlaying, setReciterPlaying] = useState(false);
  const [reciterLoading, setReciterLoading] = useState(false);
  // When set, the sender's recording pauses at this second (one ayah only).
  const segmentEndRef = useRef<number | null>(null);
  const [segmentMode, setSegmentMode] = useState(false);
  const manualJumpRef = useRef(0);

  const surahNumber = shared?.surahNumber ?? 0;
  const surah = surahNumber ? surahMap.get(surahNumber) : undefined;
  const total = shared?.totalAyahs || surah?.numberOfAyahs || 0;
  const timings = shared?.ayahTimings ?? {};
  const marks = shared?.marks ?? {};

  // Load the shared recitation, keeping a copy on this device. Once a friend's
  // recording is saved here the cloud copy is deleted; league posts also get
  // cached so they keep playing after their three days are up.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    void getSharedRecitation(id).then(async (row) => {
      if (cancelled) return;
      setShared(row);
      if (!row) {
        setLoading(false);
        return;
      }
      setLength(row.durationSeconds);

      const cached = await loadCachedSharedRecitation(row.id);
      if (cached) {
        objectUrl = URL.createObjectURL(cached);
        if (!cancelled) setAudioUrl(objectUrl);
      } else if (!row.audioDeletedAt) {
        const url = await getSharedRecitationUrl(row.audioPath);
        if (url) {
          try {
            const blob = await fetch(url).then((r) => r.blob());
            await cacheSharedRecitation(row.id, blob);
            objectUrl = URL.createObjectURL(blob);
            if (!cancelled) setAudioUrl(objectUrl);
            void reportRecitationDownloaded(row.id);
          } catch {
            if (!cancelled) setAudioUrl(url);
          }
        }
      }
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);


  useEffect(() => {
    if (useTajweed && surahNumber) prefetchTajweedData(surahNumber);
  }, [surahNumber, useTajweed]);

  // Load the surah text with the listener's own display preferences.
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

  const ensureAudio = useCallback((): HTMLAudioElement | null => {
    if (!audioUrl) return null;
    if (!audioRef.current) {
      const audio = new Audio(audioUrl);
      audio.setAttribute("playsinline", "true");
      audio.playbackRate = playbackRate;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      audio.ontimeupdate = () => {
        setPosition(audio.currentTime);
        const stopAt = segmentEndRef.current;
        if (stopAt != null && audio.currentTime >= stopAt) {
          audio.pause();
          segmentEndRef.current = null;
          setPlaying(false);
        }
      };
      audio.onloadedmetadata = () => {
        if (audio.duration && isFinite(audio.duration)) setLength(audio.duration);
      };
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [audioUrl, playbackRate]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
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

  const timingsComplete = useMemo(() => {
    if (!total) return false;
    for (let n = 1; n <= total; n += 1) if (!timings[n]) return false;
    return true;
  }, [total, timings]);

  // The card follows the recording on its own during full playback only.
  useEffect(() => {
    if (!autoFollow || segmentMode || !playing) return;
    if (Date.now() - manualJumpRef.current < 900) return;
    const n = ayahAtTime(timings, position);
    if (n && n !== current) setCurrent(n);
  }, [autoFollow, segmentMode, playing, timings, position, current]);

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

  /** Play only the ayah on screen, from the sender's own recitation. */
  const playTheirAyah = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    const timing = timings[current];
    if (!timing) {
      toast.error("This ayah has no timing in the shared recitation.");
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

  /** Play the listener's chosen reciter reciting the same ayah. */
  const toggleReciter = useCallback(() => {
    if (reciterPlaying) {
      stopReciter();
      return;
    }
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

  useEffect(() => {
    stopReciter();
  }, [current, stopReciter]);

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = ensureAudio();
      if (!audio) return;
      segmentEndRef.current = null;
      setSegmentMode(false);
      audio.currentTime = Math.max(0, Math.min(audio.duration || length, seconds));
      setPosition(audio.currentTime);
    },
    [ensureAudio, length],
  );

  const restart = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    audio.currentTime = 0;
    setPosition(0);
  }, [ensureAudio]);

  const goToAyah = useCallback(
    (n: number) => {
      const clamped = Math.max(1, Math.min(total || 1, n));
      manualJumpRef.current = Date.now();
      setCurrent(clamped);
      const timing = timings[clamped];
      if (timing) seekTo(timing.start);
    },
    [total, timings, seekTo],
  );

  const row = useMemo(() => ayahs.find((a) => a.number === current), [ayahs, current]);
  const isTajweed = !!(useTajweed && row?.hasTajweed);
  const markValues = Object.values(marks);
  const passCount = markValues.filter((m) => m === "pass").length;
  const reviewCount = markValues.filter((m) => m === "review").length;
  const currentMark = marks[current];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!shared) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-muted-foreground text-center">
          This recitation isn't available any more.
        </p>
        <Button onClick={() => navigate(-1)}>Go back</Button>
      </div>
    );
  }

  if (!audioUrl) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-muted-foreground text-center">
          {shared.targetType === "league"
            ? "This recitation has passed its three days and is no longer available."
            : "This recitation is no longer available."}
        </p>
        <Button onClick={() => navigate(-1)}>Go back</Button>
      </div>
    );
  }


  return (
    <div className="min-h-screen flex flex-col">
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-3 left-3 z-20 h-9 w-9 rounded-full bg-card/60 backdrop-blur-md"
        onClick={() => navigate(-1)}
        aria-label="Back"
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>

      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-xl">
          <Card className="card-frosted border-primary/30 p-3 mb-3 text-center">
            <p className="text-sm font-semibold text-foreground">
              {surah?.englishName || `Surah ${surahNumber}`}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Recited by {shared.senderName || "a friend"} · {passCount} passed ·{" "}
              {reviewCount} need review
            </p>
          </Card>

          <div className="flex items-center justify-end mb-2 text-xs text-muted-foreground px-1">
            <span className={cn(playing && "text-primary")}>
              {formatTime(position)} / {formatTime(length)}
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

          {/* Ayah markers, coloured by how the sender graded themselves */}
          <div className="mb-3 px-1">
            <button
              type="button"
              onClick={() => setMarkersOpen((o) => !o)}
              aria-expanded={markersOpen}
              className="mx-auto flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/60 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors active:bg-muted/60"
            >
              <ListChecks className="w-3.5 h-3.5" />
              {passCount + reviewCount}/{total} checked
              <ChevronDown
                className={cn("w-3.5 h-3.5 transition-transform", markersOpen && "rotate-180")}
              />
            </button>
          </div>

          <div className="mb-3 px-1">
            <Slider
              value={[position]}
              max={length || 1}
              step={0.1}
              onValueChange={(v) => seekTo(v[0]!)}
              className="w-full"
              aria-label="Seek recitation"
            />
            <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
              <span>{formatTime(position)}</span>
              <span>{formatTime(length)}</span>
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
                    aria-current={n === current}
                    aria-label={`Ayah ${n}`}
                    className={cn(
                      "h-7 min-w-7 px-1 rounded-full text-[11px] font-medium tabular-nums border transition-colors",
                      mark === "pass" && "bg-primary/20 border-primary/50 text-primary",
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
              onPlayAyah={async () => undefined}
              onStopAudio={stopAudio}
              hideActions
              hideNumber
            />
          ) : null}

          {/* Ayah-for-ayah compare: their voice vs your reciter */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant={playing && segmentMode ? "default" : "outline"}
              size="sm"
              className="rounded-full"
              onClick={playTheirAyah}
              disabled={!timings[current]}
              aria-label="Play their recitation of this ayah"
            >
              {playing ? (
                <Pause className="w-3.5 h-3.5 mr-1.5" />
              ) : (
                <User className="w-3.5 h-3.5 mr-1.5" />
              )}
              {shared.senderName ? `${shared.senderName}` : "Their recitation"}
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
              : `No timing saved for ayah ${current}`}
            {currentMark === "review" && " · they marked this one as needing work"}
          </p>
        </div>
      </main>

      {/* Bottom transport: restart, step ayahs, play/pause, speed */}
      <div className="border-t border-border/40 bg-card/80 backdrop-blur-md p-4 sticky bottom-0 z-10">
        <div className="max-w-xl mx-auto flex items-center justify-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-full shrink-0"
            onClick={restart}
            aria-label="Restart recitation"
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
            aria-label={playing ? "Pause recitation" : "Play recitation"}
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
              setPlaybackRate(speeds[(idx + 1) % speeds.length]!);
            }}
            aria-label={`Playback speed ${playbackRate}x`}
          >
            {playbackRate}x
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SharedRecitationSessionPage;
