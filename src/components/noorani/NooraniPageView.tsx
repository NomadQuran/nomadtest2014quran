import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Ear,
  ListMusic,
  Gauge,
  Mic,
  Play,
  Maximize2,
  Minimize2,
  Repeat,
  RotateCw,
  Square,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getNooraniPage } from "@/data/nooraniPages.generated";
import { cellKey, getPageCells, getPageRows, type NooraniCell } from "@/lib/nooraniCellMap";
import { warmQaidaPages } from "@/lib/nooraniPageCache";
import {
  hasCellAudio,
  pageHasAnyCellAudio,
  playCellAudio,
  resolveCellAudio,
  stopCellAudio,
} from "@/lib/nooraniCellAudio";
import { playQaidaSequence, type QaidaSequence } from "@/lib/qaidaPlayer";
import {
  QAIDA_PROGRESS_EVENT,
  getResume,
  isCellLearned,
  learnedCount,
  markCellsLearned,
  setResume,
  toggleCellLearned,
} from "@/lib/qaidaCellProgress";
import { useHideBottomNav } from "@/hooks/useHideBottomNav";
import { CellRecorder } from "./CellRecorder";


interface NooraniPageViewProps {
  /** Printed page numbers that make up the lesson, in order. */
  pages: number[];
  /** Used for the resume bookmark, so the lesson reopens where it was left. */
  lessonId?: number;
}

const ZOOM_STEPS = [1, 1.5, 2];
const RATES = [0.75, 1];
const REPEATS = [1, 2, 3];

/**
 * The lesson reader: the real printed Qa'idah page, with every mapped cell as a
 * tap target. Tapping a cell highlights it and plays its recitation when a
 * recording verified for that exact cell exists; row, page and whole-lesson play
 * walk the cells with the highlight gliding across, optionally looping or
 * leaving an echo gap so the learner repeats after the reciter — the Qa'idah
 * teaching loop. Long-pressing a cell ticks it off as read.
 */
export function NooraniPageView({ pages, lessonId }: NooraniPageViewProps) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [echoing, setEchoing] = useState(false);
  const [playingRow, setPlayingRow] = useState<number | null>(null);
  const [playingPage, setPlayingPage] = useState(false);
  const [playingLesson, setPlayingLesson] = useState(false);
  const [loop, setLoop] = useState(false);
  const [rateIdx, setRateIdx] = useState(1);
  const [repeatIdx, setRepeatIdx] = useState(0);
  const [echo, setEcho] = useState(false);
  const [version, setVersion] = useState(0);
  const [progressVersion, setProgressVersion] = useState(0);
  const [recordKey, setRecordKey] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useHideBottomNav(fullscreen);

  const seqRef = useRef<QaidaSequence | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());
  const longPressRef = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false });
  const lessonPlayRef = useRef(false);


  const pageList = useMemo(() => (pages.length ? pages : []), [pages]);
  const page = pageList[Math.min(index, pageList.length - 1)] ?? pageList[0];
  const meta = page ? getNooraniPage(page) : undefined;

  // Admin cell/audio corrections are stored per page; re-read when they change.
  const cells = useMemo(() => (page ? getPageCells(page) : []), [page, version]);
  const rows = useMemo(() => (page ? getPageRows(page) : []), [page, version]);

  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    const onProgress = () => setProgressVersion((v) => v + 1);
    window.addEventListener("qaida-cells-changed", onChange);
    window.addEventListener("qaida-audio-changed", onChange);
    window.addEventListener(QAIDA_PROGRESS_EVENT, onProgress);
    return () => {
      window.removeEventListener("qaida-cells-changed", onChange);
      window.removeEventListener("qaida-audio-changed", onChange);
      window.removeEventListener(QAIDA_PROGRESS_EVENT, onProgress);
    };
  }, []);

  // Reopen the lesson on the page the learner left off on.
  useEffect(() => {
    const resume = lessonId ? getResume() : null;
    const at = resume && resume.lessonId === lessonId ? pageList.indexOf(resume.page) : -1;
    setIndex(at >= 0 ? at : 0);
  }, [pageList, lessonId]);

  useEffect(() => {
    if (page && lessonId) setResume(lessonId, page);
  }, [page, lessonId]);

  useEffect(() => {
    if (page) void warmQaidaPages(page);
  }, [page]);

  // Never leave audio running when the learner leaves the lesson.
  useEffect(
    () => () => {
      seqRef.current?.stop();
      stopCellAudio();
    },
    [],
  );

  const stopPlayback = useCallback(() => {
    lessonPlayRef.current = false;
    seqRef.current?.stop();
    seqRef.current = null;
    stopCellAudio();
    setPlayingRow(null);
    setPlayingPage(false);
    setPlayingLesson(false);
    setActiveKey(null);
    setEchoing(false);
  }, []);

  // Changing page must never leave a highlight or a voice from the old page.
  const goToIndex = useCallback(
    (next: number) => {
      stopPlayback();
      setIndex(next);
    },
    [stopPlayback],
  );


  /** Keeps the cell being recited in view during row/page play. */
  const revealCell = useCallback((key: string) => {
    const node = cellRefs.current.get(key);
    const container = scrollRef.current;
    if (!node || !container) return;
    const nodeBox = node.getBoundingClientRect();
    const box = container.getBoundingClientRect();
    const offset = nodeBox.top - box.top - box.height / 2 + nodeBox.height / 2;
    if (Math.abs(offset) > 24) container.scrollBy({ top: offset, behavior: "smooth" });
  }, []);

  const runSequence = useCallback(
    (keys: string[], onDone: () => void, opts: { loop?: boolean } = {}) => {
      stopPlayback();
      seqRef.current = playQaidaSequence(
        keys,
        {
          rate: RATES[rateIdx],
          repeatEach: REPEATS[repeatIdx],
          echo,
          loop: opts.loop,
        },
        {
          onCell: (key, state) => {
            setActiveKey(key);
            setEchoing(state.echoing);
            if (!state.echoing) revealCell(key);
          },
          onDone: () => {
            setActiveKey(null);
            setEchoing(false);
            onDone();
          },
        },
      );
    },
    [echo, rateIdx, repeatIdx, revealCell, stopPlayback],
  );

  const playCell = useCallback(
    async (cell: NooraniCell) => {
      if (!page) return;
      stopPlayback();
      const key = cellKey(page, cell);
      setActiveKey(key);
      const audio = resolveCellAudio(key);
      if (audio) await playCellAudio(audio, { rate: RATES[rateIdx] });
    },
    [page, rateIdx, stopPlayback],
  );

  const playRow = useCallback(
    (row: NooraniCell[], rowNumber: number) => {
      if (!page) return;
      setPlayingRow(rowNumber);
      runSequence(
        row.map((c) => cellKey(page, c)),
        () => setPlayingRow(null),
        { loop },
      );
    },
    [loop, page, runSequence],
  );

  const playPage = useCallback(() => {
    if (!page) return;
    setPlayingPage(true);
    runSequence(
      rows.flat().map((c) => cellKey(page, c)),
      () => setPlayingPage(false),
      { loop },
    );
  }, [loop, page, rows, runSequence]);

  /**
   * Whole-lesson read-through: walks every page of the lesson in order, turning
   * the page itself when its cells are done — the "play all" of the Qa'idah apps.
   */
  const playLesson = useCallback(() => {
    if (!pageList.length) return;
    stopPlayback();
    lessonPlayRef.current = true;
    setPlayingLesson(true);

    const step = (at: number) => {
      if (!lessonPlayRef.current) return;
      if (at >= pageList.length) {
        if (loop) return step(0);
        lessonPlayRef.current = false;
        setPlayingLesson(false);
        return;
      }
      setIndex(at);
      const target = pageList[at];
      const keys = getPageRows(target)
        .flat()
        .map((c) => cellKey(target, c));
      if (!keys.length) return step(at + 1);
      runSequence(keys, () => step(at + 1));
    };

    step(index);
  }, [index, loop, pageList, runSequence, stopPlayback]);

  /** Long press ticks a cell off as read (or un-ticks it). */
  const startLongPress = useCallback((key: string) => {
    longPressRef.current.fired = false;
    longPressRef.current.timer = setTimeout(() => {
      longPressRef.current.fired = true;
      toggleCellLearned(key);
    }, 500);
  }, []);

  const endLongPress = useCallback(() => {
    if (longPressRef.current.timer) clearTimeout(longPressRef.current.timer);
    longPressRef.current.timer = undefined;
  }, []);

  const scale = ZOOM_STEPS[zoom];
  const pageHasAudio = page ? pageHasAnyCellAudio(page) : false;
  const activeHasAudio = hasCellAudio(activeKey);
  const isBusy = playingPage || playingLesson || playingRow !== null || !!activeKey;

  const pageKeys = useMemo(
    () => (page ? cells.map((c) => cellKey(page, c)) : []),
    [cells, page],
  );
  const readCount = useMemo(
    () => learnedCount(pageKeys),
    [pageKeys, progressVersion],
  );


  if (!page) return null;

  return (
    <div
      className={cn(
        "space-y-3",
        fullscreen &&
          "fixed inset-0 z-[150] flex min-h-[100dvh] flex-col overflow-y-auto scrollbar-none bg-background/95 px-3 pt-[env(safe-area-inset-top)] pb-6 backdrop-blur-xl",
      )}
    >
      <div className={cn("flex items-center justify-between gap-2", fullscreen && "pt-3")}>
        {/* Right-to-left book: the right chevron steps backwards. */}
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full border-border/40 bg-background/30"
            disabled={index === 0}
            aria-label="Previous page"
            onClick={() => goToIndex(Math.max(0, index - 1))}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums px-1">
            {meta?.label ?? `Page ${page}`}
            {pageList.length > 1 && (
              <span className="text-muted-foreground/60">
                {" "}
                · {index + 1}/{pageList.length}
              </span>
            )}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full border-border/40 bg-background/30"
            disabled={index >= pageList.length - 1}
            aria-label="Next page"
            onClick={() => goToIndex(Math.min(pageList.length - 1, index + 1))}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-9 w-9 rounded-full", fullscreen && "text-primary")}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={() => setFullscreen((f) => !f)}
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full"
            disabled={zoom === 0}
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0, z - 1))}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full"
            disabled={zoom >= ZOOM_STEPS.length - 1}
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(ZOOM_STEPS.length - 1, z + 1))}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          {isBusy && (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-primary"
              aria-label="Stop"
              onClick={stopPlayback}
            >
              <Square className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      <Card
        ref={scrollRef}
        className={cn(
          "card-frosted border-border/40 overflow-auto scrollbar-none p-2",
          fullscreen
            ? "max-h-[82dvh] shrink-0 bg-transparent border-0 shadow-none p-0"
            : "max-h-[70vh]",
        )}
      >
        <div
          className="relative mx-auto origin-top"
          style={{ width: `${scale * 100}%`, transition: "width 200ms ease-out" }}
        >
          {meta && (
            <img
              src={meta.imageUrl}
              alt={`Qa'idah ${meta.label}`}
              className="block w-full rounded-lg select-none bg-background/20"
              style={{ aspectRatio: "1 / 1.414", height: "auto", objectFit: "contain" }}
              draggable={false}
              loading="eager"
            />
          )}

          {cells.map((cell) => {
            const key = cellKey(page, cell);
            const isActive = key === activeKey;
            const isRead = progressVersion >= 0 && isCellLearned(key);
            return (
              <button
                key={key}
                ref={(node) => {
                  if (node) cellRefs.current.set(key, node);
                  else cellRefs.current.delete(key);
                }}
                onClick={() => {
                  // A long press marked the cell — don't also play it.
                  if (longPressRef.current.fired) {
                    longPressRef.current.fired = false;
                    return;
                  }
                  void playCell(cell);
                }}
                onPointerDown={() => startLongPress(key)}
                onPointerUp={endLongPress}
                onPointerLeave={endLongPress}
                onPointerCancel={endLongPress}
                onContextMenu={(e) => e.preventDefault()}
                aria-label={`Row ${cell.row}, cell ${cell.col}${isRead ? " — read" : ""}`}
                className={cn(
                  "absolute rounded-[3px] transition-[background-color,box-shadow] duration-200 will-change-[background-color]",
                  isActive && echoing
                    ? "bg-emerald-400/25 ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.4)]"
                    : isActive
                      ? "bg-amber-400/35 ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
                      : isRead
                        ? "bg-emerald-400/10 ring-1 ring-emerald-400/40"
                        : "bg-transparent hover:bg-primary/15 active:bg-primary/25",
                )}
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

      {rows.length > 0 ? (
        <>
          {/* Cell-by-cell progress through the printed page. */}
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-muted/30 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400/70 transition-[width] duration-300"
                style={{ width: `${pageKeys.length ? (readCount / pageKeys.length) * 100 : 0}%` }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
              {readCount}/{pageKeys.length} read
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 rounded-full text-[10px] gap-1 text-emerald-400 hover:text-emerald-300"
              onClick={() => markCellsLearned(pageKeys)}
            >
              <CheckCheck className="w-3 h-3" /> Page done
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              className="h-8 rounded-full text-[11px] gap-1.5"
              onClick={() => (playingPage ? stopPlayback() : playPage())}
            >
              {playingPage ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {playingPage ? "Stop" : "Play page"}
            </Button>

            {pageList.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5",
                  playingLesson && "border-primary/50 text-primary",
                )}
                onClick={() => (playingLesson ? stopPlayback() : playLesson())}
              >
                {playingLesson ? <Square className="w-3 h-3" /> : <ListMusic className="w-3 h-3" />}
                {playingLesson ? "Stop lesson" : "Play lesson"}
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5",
                loop && "border-primary/50 text-primary",
              )}
              onClick={() => setLoop((l) => !l)}
              aria-label="Loop"
            >
              <RotateCw className="w-3 h-3" /> Loop
            </Button>


            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5"
              onClick={() => setRateIdx((i) => (i + 1) % RATES.length)}
              aria-label="Playback speed"
            >
              <Gauge className="w-3 h-3" />
              {RATES[rateIdx] === 1 ? "Normal" : "Slow"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5",
                REPEATS[repeatIdx] > 1 && "border-primary/50 text-primary",
              )}
              onClick={() => setRepeatIdx((i) => (i + 1) % REPEATS.length)}
              aria-label="Repeat each cell"
            >
              <Repeat className="w-3 h-3" />×{REPEATS[repeatIdx]}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5",
                echo && "border-emerald-400/50 text-emerald-400",
              )}
              onClick={() => setEcho((e) => !e)}
              aria-label="Repeat after me"
            >
              <Ear className="w-3 h-3" />
              Echo
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {rows.map((row, i) => {
              const rowNumber = row[0]?.row ?? i + 1;
              const isPlaying = playingRow === rowNumber;
              return (
                <Button
                  key={rowNumber}
                  variant="outline"
                  size="sm"
                  className={cn(
                    "h-8 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5",
                    isPlaying && "border-primary/50 text-primary",
                  )}
                  onClick={() => (isPlaying ? stopPlayback() : playRow(row, rowNumber))}
                >
                  <Play className="w-3 h-3" />
                  Row {rowNumber}
                </Button>
              );
            })}
          </div>
        </>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          This page is an instructional spread — read it through; there are no drill cells to tap.
        </p>
      )}

      <p className="text-[10px] text-muted-foreground flex items-start gap-1.5">
        {echoing ? (
          <>
            <Mic className="w-3 h-3 mt-0.5 shrink-0 text-emerald-400" /> Your turn — repeat this cell
          </>
        ) : activeHasAudio ? (
          <>
            <Volume2 className="w-3 h-3 mt-0.5 shrink-0" /> Playing the verified recording for this cell
          </>
        ) : (
          <>
            <VolumeX className="w-3 h-3 mt-0.5 shrink-0" />
            {pageHasAudio
              ? "This cell has no verified recording yet — tapping highlights it so you can read along."
              : "Recitation for this page is not available yet. Tapping or playing walks the cells so you can read along at a steady pace."}
          </>
        )}
      </p>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground/70">
          Long-press a cell to tick it off as read. Record yourself to compare with the reference when a cell has verified audio.
        </p>
        {activeKey && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 shrink-0 rounded-full border-border/40 bg-background/30 text-[11px] gap-1.5"
            onClick={() => setRecordKey(activeKey)}
            disabled={!activeHasAudio}
          >
            <Mic className="w-3 h-3" /> Record
          </Button>
        )}
      </div>

      {recordKey && (
        <CellRecorder cellKey={recordKey} onClose={() => setRecordKey(null)} />
      )}
    </div>
  );
}
