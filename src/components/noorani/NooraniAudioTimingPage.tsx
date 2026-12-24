import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shield,
  SkipBack,
  Square,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useProfile } from "@/context/ProfileContext";
import { supabase } from "@/integrations/supabase/client";
import { NOORANI_PAGES } from "@/data/nooraniPages.generated";
import { QAIDA_LESSON_AUDIO } from "@/data/nooraniQaidaAudioCatalog";
import { cellKey, getPageCells, type NooraniCell } from "@/lib/nooraniCellMap";
import { publishPageAudio } from "@/lib/qaidaCloud";
import {
  exportAudioOverrides,
  getCellSlice,
  getPageTrack,
  playCellAudio,
  resolveCellAudio,
  setCellSlice,
  setPageTrack,
  stopCellAudio,
  type QaidaPageTrack,
} from "@/lib/nooraniCellAudio";

const NUDGE = 0.05;
const RATES = [0.5, 0.75, 1, 1.25];

const fmt = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00.00";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
};

export default function NooraniAudioTimingPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useProfile();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [page, setPage] = useState(7);
  const [cells, setCells] = useState<NooraniCell[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("Internet Archive — NuraniQaida");
  const [start, setStart] = useState("0");
  const [end, setEnd] = useState("1");
  const [testing, setTesting] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // ── Continuous track transport ───────────────────────────────────────────
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const load = useCallback(() => {
    setCells(getPageCells(page));
    const track = getPageTrack(page);
    setUrl(track?.url ?? "");
    setSource(track?.source ?? "Internet Archive — NuraniQaida");
    setSelectedKey(null);
  }, [page]);

  useEffect(() => {
    load();
    return () => stopCellAudio();
  }, [load]);

  // Keep the transport element in sync with the URL field, no save required.
  useEffect(() => {
    const el = audioEl;
    if (!el) return;
    setLoaded(false);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    if (!url.trim()) {
      el.removeAttribute("src");
      return;
    }
    el.src = url.trim();
    el.load();
  }, [url, audioEl]);

  useEffect(() => {
    if (audioEl) audioEl.playbackRate = rate;
  }, [rate, loaded, audioEl]);

  // Bumped whenever a track or timing changes, so the coverage strip stays live.
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const bump = () => setRevision((v) => v + 1);
    window.addEventListener("qaida-audio-changed", bump);
    window.addEventListener("qaida-cells-changed", bump);
    return () => {
      window.removeEventListener("qaida-audio-changed", bump);
      window.removeEventListener("qaida-cells-changed", bump);
    };
  }, []);

  /** Per-page mapping progress across the whole book, for the coverage strip. */
  const coverage = useMemo(() => {
    void revision;
    return NOORANI_PAGES.map((_, index) => {
      const pageNumber = index + 1;
      const pageCells = getPageCells(pageNumber);
      const marked = pageCells.filter((cell) => getCellSlice(cellKey(pageNumber, cell))).length;
      return {
        page: pageNumber,
        cells: pageCells.length,
        marked,
        hasTrack: !!getPageTrack(pageNumber),
      };
    });
  }, [revision]);

  const totals = useMemo(() => {
    const cellsTotal = coverage.reduce((sum, p) => sum + p.cells, 0);
    const markedTotal = coverage.reduce((sum, p) => sum + p.marked, 0);
    const done = coverage.filter((p) => p.cells > 0 && p.marked === p.cells).length;
    const unmapped = coverage.filter((p) => p.cells === 0).length;
    return { cellsTotal, markedTotal, done, unmapped };
  }, [coverage]);

  const keys = useMemo(() => cells.map((cell) => cellKey(page, cell)), [cells, page]);
  const selectedIndex = selectedKey ? keys.indexOf(selectedKey) : -1;
  const selected = selectedIndex >= 0 ? cells[selectedIndex] : undefined;

  // Set by "Mark end → next cell" so the carried-over start is not overwritten
  // by the slice-loading effect below when the selection advances.
  const carriedStartRef = useRef<{ key: string; start: number; end: number } | null>(null);

  useEffect(() => {
    if (!selectedKey) return;
    const carried = carriedStartRef.current;
    if (carried && carried.key === selectedKey) {
      carriedStartRef.current = null;
      setStart(String(carried.start));
      setEnd(String(carried.end));
      return;
    }
    const slice = getCellSlice(selectedKey);
    setStart(String(slice?.start ?? 0));
    setEnd(String(slice?.end ?? 1));
  }, [selectedKey]);


  const chooseCatalogTrack = (lessonId: number) => {
    const track = QAIDA_LESSON_AUDIO.find((item) => item.lesson === lessonId);
    if (!track) return;
    setUrl(track.url);
    setSource(track.source);
    toast.info(`Lesson ${lessonId} track loaded — press play and mark along.`);
  };

  const toggleTransport = () => {
    const el = audioEl;
    if (!el || !url.trim()) {
      toast.error("Load a lesson track first");
      return;
    }
    stopCellAudio();
    if (el.paused) void el.play().catch(() => toast.error("Could not play this track"));
    else el.pause();
  };

  const seek = (to: number) => {
    const el = audioEl;
    if (!el || !loaded) return;
    el.currentTime = Math.max(0, Math.min(duration || 0, to));
    setTime(el.currentTime);
  };

  const saveTrack = () => {
    if (!url.trim()) {
      toast.error("Add a verified audio URL first");
      return;
    }
    const track: QaidaPageTrack = {
      url: url.trim(),
      source: source.trim() || "Unspecified source",
      license: "unclear",
    };
    setPageTrack(page, track);
    toast.success(`Saved page ${page} track`);
  };

  const publishAudio = async () => {
    if (!url.trim()) {
      toast.error("Attach a track before publishing audio");
      return;
    }
    setPageTrack(page, {
      url: url.trim(),
      source: source.trim() || "Unspecified source",
      license: "unclear",
    });
    setPublishing(true);
    try {
      const count = await publishPageAudio(page);
      toast.success(`Published page ${page} audio and ${count} cell timings`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not publish audio");
    } finally {
      setPublishing(false);
    }
  };

  const saveSliceValues = (key: string, from: number, to: number) => {
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from) {
      toast.error("End must be greater than start");
      return false;
    }
    if (!getPageTrack(page)) {
      const track: QaidaPageTrack = {
        url: url.trim(),
        source: source.trim() || "Unspecified source",
        license: "unclear",
      };
      if (!track.url) {
        toast.error("Load a track first");
        return false;
      }
      setPageTrack(page, track);
    }
    setCellSlice(key, { start: from, end: to });
    return true;
  };

  const saveSlice = () => {
    if (!selectedKey) {
      toast.error("Select a cell first");
      return;
    }
    if (saveSliceValues(selectedKey, Number(start), Number(end))) toast.success("Cell timing saved");
  };

  /** Mark the playhead as the start of the selected cell. */
  const markStart = () => {
    if (!selectedKey) return toast.error("Select a cell first");
    setStart(String(Math.round(time * 100) / 100));
  return undefined;
};

  /**
   * The surah-style flow: while the track keeps playing, the playhead becomes
   * the end of this cell and the start of the next one, and selection advances.
   */
  const markEndAndAdvance = () => {
    if (!selectedKey) return toast.error("Select a cell first");
    const boundary = Math.round(time * 100) / 100;
    if (!saveSliceValues(selectedKey, Number(start), boundary)) return;
    const next = keys[selectedIndex + 1];
    if (!next) {
      toast.success("Last cell on this page marked");
      return;
    }
    carriedStartRef.current = {
      key: next,
      start: boundary,
      end: Math.round((boundary + 1) * 100) / 100,
    };
    setSelectedKey(next);
    setStart(String(boundary));
    setEnd(String(Math.round((boundary + 1) * 100) / 100));
  return undefined;
};

  /**

   * Repairs pages marked before the carry-over fix: every cell that starts at 0
   * (other than the first) is re-anchored to the previous cell's end, so cells
   * play only their own window instead of the whole track up to that point.
   */
  const chainStarts = () => {
    let previousEnd = 0;
    let fixed = 0;
    for (const key of keys) {
      const slice = getCellSlice(key);
      if (!slice) continue;
      if (slice.start !== previousEnd && slice.end > previousEnd) {
        setCellSlice(key, { start: previousEnd, end: slice.end });
        fixed++;
      }
      previousEnd = slice.end;
    }
    if (selectedKey) {
      const slice = getCellSlice(selectedKey);
      setStart(String(slice?.start ?? 0));
      setEnd(String(slice?.end ?? 1));
    }
    toast.success(fixed ? `Re-anchored ${fixed} cell timings` : "All timings already chained");
  };



  const nudge = (field: "start" | "end", amount: number) => {
    const setter = field === "start" ? setStart : setEnd;
    const value = Number(field === "start" ? start : end);
    setter(String(Math.max(0, Math.round((value + amount) * 100) / 100)));
  };

  const test = async () => {
    if (!selectedKey) return;
    audioEl?.pause();
    setTesting(true);
    await playCellAudio(resolveCellAudio(selectedKey), { rate });
    setTesting(false);
  };

  const previewDraft = async () => {
    if (!url.trim()) return;
    const from = Number(start);
    const to = Number(end);
    if (!(to > from)) return toast.error("End must be greater than start");
    audioEl?.pause();
    setTesting(true);
    await playCellAudio({ url: url.trim(), start: from, end: to }, { rate });
    setTesting(false);
  return undefined;
};

  const downloadExport = () => {
    const blob = new Blob([JSON.stringify(exportAudioOverrides(), null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "qaida-audio-overrides.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (!isAuthenticated || isAdmin === null)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  if (!isAdmin)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Shield className="w-12 h-12 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Admins only.</p>
        </div>
      </div>
    );

  const markedCount = keys.filter((key) => getCellSlice(key)).length;

  return (
    <div className="min-h-screen pb-40">
      <audio
        ref={setAudioEl}
        preload="auto"
        crossOrigin="anonymous"
        onLoadedMetadata={(e) => {
          setLoaded(true);
          setDuration(e.currentTarget.duration || 0);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setLoaded(false);
          setPlaying(false);
        }}
      />

      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/noorani")} aria-label="Back to Noorani Qa'idah">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">Qa'idah audio timing</h1>
            <p className="text-[11px] text-muted-foreground">Play the lesson track and mark each cell as you hear it</p>
          </div>
          <Button variant="outline" size="sm" onClick={downloadExport}>
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export
          </Button>
        </div>
      </div>

      <main className="max-w-5xl mx-auto p-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="card-frosted border-border/40 p-3 lg:col-span-2 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-sm font-semibold">Book coverage</h2>
            <span className="text-[11px] text-muted-foreground">
              {totals.markedTotal}/{totals.cellsTotal} cells timed · {totals.done}/{NOORANI_PAGES.length} pages complete
              {totals.unmapped > 0 && ` · ${totals.unmapped} pages have no cell boxes yet`}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto h-7 text-[11px]"
              onClick={() => navigate("/admin/noorani-annotator")}
            >
              Cell boxes
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {coverage.map((p) => {
              const state =
                p.cells === 0
                  ? "none"
                  : p.marked === 0
                    ? "empty"
                    : p.marked === p.cells
                      ? "done"
                      : "partial";
              return (
                <button
                  key={p.page}
                  type="button"
                  onClick={() => setPage(p.page)}
                  title={
                    p.cells === 0
                      ? `Page ${p.page} — no cell boxes drawn yet`
                      : `Page ${p.page} — ${p.marked}/${p.cells} cells timed${p.hasTrack ? ", track attached" : ", no track"}`
                  }
                  className={`w-8 h-8 rounded-md text-[11px] font-mono border transition-colors ${
                    p.page === page ? "ring-2 ring-primary " : ""
                  }${
                    state === "done"
                      ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-200"
                      : state === "partial"
                        ? "border-amber-400/60 bg-amber-400/20 text-amber-100"
                        : state === "empty"
                          ? "border-border bg-background/40 text-muted-foreground"
                          : "border-dashed border-border/60 bg-background/20 text-muted-foreground/50"
                  }`}
                >
                  {p.page}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-muted-foreground">
            Green = fully timed, amber = partly timed, plain = boxes drawn but nothing timed, dashed = no cell boxes yet
            (draw them first in the cell box editor).
          </p>
        </Card>

        <Card className="card-frosted border-border/40 p-3">
          <div className="flex items-center gap-2 mb-3">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Input
              type="number"
              min={1}
              max={NOORANI_PAGES.length}
              value={page}
              onChange={(e) => setPage(Math.max(1, Math.min(NOORANI_PAGES.length, Number(e.target.value) || 1)))}
              className="w-20"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPage((p) => Math.min(NOORANI_PAGES.length, p + 1))}
              disabled={page >= NOORANI_PAGES.length}
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <span className="text-[11px] text-muted-foreground">
              {markedCount}/{cells.length} cells marked
            </span>
          </div>

          <div className="relative w-full rounded-lg overflow-hidden bg-background/30">
            <img
              src={NOORANI_PAGES[page - 1]?.imageUrl}
              alt={`Qa'idah page ${page}`}
              className="block w-full h-auto pointer-events-none"
            />
            {cells.map((cell) => {
              const key = cellKey(page, cell);
              const active = key === selectedKey;
              const done = !!getCellSlice(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Select row ${cell.row}, cell ${cell.col}`}
                  onClick={() => setSelectedKey(key)}
                  className={`absolute border-2 transition-colors ${
                    active
                      ? "border-primary bg-primary/25"
                      : done
                        ? "border-emerald-400/70 bg-emerald-400/15"
                        : "border-primary/30 hover:bg-primary/10"
                  }`}
                  style={{
                    left: `${cell.x}%`,
                    top: `${cell.y}%`,
                    width: `${cell.width}%`,
                    height: `${cell.height}%`,
                  }}
                />
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <h2 className="text-sm font-semibold">Lesson track</h2>
            <select
              value=""
              onChange={(e) => chooseCatalogTrack(Number(e.target.value))}
              className="w-full h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground"
            >
              <option value="">Load an Archive.org lesson track…</option>
              {QAIDA_LESSON_AUDIO.map((track) => (
                <option key={track.lesson} value={track.lesson}>
                  Lesson {track.lesson} · {Math.round(track.durationSeconds / 60)} min
                </option>
              ))}
            </select>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Verified MP3 URL" />
            <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source / attribution" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="outline" onClick={saveTrack}>
                <Save className="w-3.5 h-3.5 mr-1.5" /> Save track locally
              </Button>
              <Button onClick={() => void publishAudio()} disabled={publishing}>
                {publishing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                Publish audio
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Publish after marking timings so the track and all timings are available to learners on every device.
            </p>
          </Card>

          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Cell timing</h2>
              {selected && (
                <span className="text-[10px] text-muted-foreground">
                  Row {selected.row}, cell {selected.col} · {selectedIndex + 1}/{cells.length}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-muted-foreground">Start (s)</label>
                <Input type="number" step="0.01" min="0" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground">End (s)</label>
                <Input type="number" step="0.01" min="0" value={end} onChange={(e) => setEnd(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1">
              <Button variant="outline" size="sm" onClick={() => nudge("start", -NUDGE)}>- start</Button>
              <Button variant="outline" size="sm" onClick={() => nudge("start", NUDGE)}>+ start</Button>
              <Button variant="outline" size="sm" onClick={() => nudge("end", -NUDGE)}>- end</Button>
              <Button variant="outline" size="sm" onClick={() => nudge("end", NUDGE)}>+ end</Button>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={saveSlice} disabled={!selectedKey}>
                <Save className="w-3.5 h-3.5 mr-1.5" /> Save timing
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void previewDraft()}
                disabled={!url.trim() || testing}
                aria-label="Preview this start/end window"
              >
                {testing ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void test()}
                disabled={!selectedKey || testing}
                aria-label="Play the saved timing"
              >
                <Check className="w-4 h-4" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={chainStarts}
            >
              Chain starts to previous ends
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                if (selectedKey) {
                  setCellSlice(selectedKey, null);
                  toast.info("Cell timing removed");
                }
              }}
              disabled={!selectedKey}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Clear timing
            </Button>

          </Card>
        </div>
      </main>

      {/* Continuous transport + live marking, always reachable */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3 space-y-2">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" onClick={() => seek(0)} aria-label="Back to start">
              <SkipBack className="w-4 h-4" />
            </Button>
            <Button size="icon" onClick={toggleTransport} aria-label={playing ? "Pause track" : "Play track"}>
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
            <span className="text-[11px] font-mono text-muted-foreground w-[104px]">
              {fmt(time)} / {fmt(duration)}
            </span>
            <Slider
              value={[time]}
              min={0}
              max={Math.max(duration, 0.1)}
              step={0.01}
              onValueChange={([v]) => seek(v!)}
              className="flex-1"
              aria-label="Track position"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length]!)}
              className="font-mono"
            >
              {rate}x
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => seek(time - 1)}>-1s</Button>
            <Button variant="outline" size="sm" onClick={() => seek(time + 1)}>+1s</Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={markStart} disabled={!selectedKey}>
              Mark start here
            </Button>
            <Button size="sm" className="flex-1" onClick={markEndAndAdvance} disabled={!selectedKey}>
              Mark end → next cell
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Select the first cell, press play, then tap “Mark end → next cell” each time the reciter finishes one — the
            next cell starts where this one ended.
          </p>
        </div>
      </div>
    </div>
  );
}
