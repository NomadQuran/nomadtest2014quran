import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Square, Volume2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { getNooraniPage } from "@/data/nooraniPages.generated";
import { cellKey, getPageCells, getPageRows, type NooraniCell } from "@/lib/nooraniCellMap";
import { warmQaidaPages } from "@/lib/nooraniPageCache";
import { pageHasAnyCellAudio, playCellAudio, resolveCellAudio, stopCellAudio } from "@/lib/nooraniCellAudio";

interface NooraniPageViewProps {
  /** Printed page numbers that make up the lesson, in order. */
  pages: number[];
}

const ZOOM_STEPS = [1, 1.5, 2];
/** Read-along pacing when a cell has no verified recording. */
const SILENT_CELL_MS = 900;

/**
 * The lesson reader: the real printed Qa'idah page, with every mapped cell as a
 * tap target. Tapping a cell highlights it and plays its recitation when a
 * recording verified for that exact cell exists; row play walks the row with
 * the highlight gliding across, the same feel as the mushaf range player.
 */
export function NooraniPageView({ pages }: NooraniPageViewProps) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [playingRow, setPlayingRow] = useState<number | null>(null);
  const [cellsVersion, setCellsVersion] = useState(0);
  const stopRef = useRef(false);

  const pageList = useMemo(() => (pages.length ? pages : []), [pages]);
  const page = pageList[Math.min(index, pageList.length - 1)] ?? pageList[0];
  const meta = page ? getNooraniPage(page) : undefined;

  // Admin cell corrections are stored per page; re-read when they change.
  const cells = useMemo(
    () => (page ? getPageCells(page) : []),
    [page, cellsVersion],
  );
  const rows = useMemo(
    () => (page ? getPageRows(page) : []),
    [page, cellsVersion],
  );

  useEffect(() => {
    const onChange = () => setCellsVersion((v) => v + 1);
    window.addEventListener("qaida-cells-changed", onChange);
    return () => window.removeEventListener("qaida-cells-changed", onChange);
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [pageList]);

  useEffect(() => {
    if (page) void warmQaidaPages(page);
  }, [page]);

  // Never leave audio running when the learner leaves the lesson.
  useEffect(() => () => {
    stopRef.current = true;
    stopCellAudio();
  }, []);

  const stopPlayback = useCallback(() => {
    stopRef.current = true;
    stopCellAudio();
    setPlayingRow(null);
    setActiveKey(null);
  }, []);

  // Changing page must never leave a highlight or a voice from the old page.
  const goToIndex = useCallback((next: number) => {
    stopPlayback();
    setIndex(next);
  }, [stopPlayback]);

  const playCell = useCallback(async (cell: NooraniCell) => {
    if (!page) return;
    stopPlayback();
    stopRef.current = false;
    const key = cellKey(page, cell);
    setActiveKey(key);
    const audio = resolveCellAudio(key);
    if (audio) await playCellAudio(audio);
  }, [page, stopPlayback]);

  const playRow = useCallback(async (row: NooraniCell[], rowNumber: number) => {
    if (!page) return;
    stopPlayback();
    stopRef.current = false;
    setPlayingRow(rowNumber);
    for (const cell of row) {
      if (stopRef.current) break;
      const key = cellKey(page, cell);
      setActiveKey(key);
      const audio = resolveCellAudio(key);
      if (audio) await playCellAudio(audio);
      else await new Promise((r) => setTimeout(r, SILENT_CELL_MS));
    }
    if (!stopRef.current) {
      setPlayingRow(null);
      setActiveKey(null);
    }
  }, [page, stopPlayback]);

  const scale = ZOOM_STEPS[zoom];
  const pageHasAudio = page ? pageHasAnyCellAudio(page) : false;
  const activeHasAudio = !!resolveCellAudio(activeKey);

  if (!page) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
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
              <span className="text-muted-foreground/60"> · {index + 1}/{pageList.length}</span>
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
          {(playingRow !== null || activeKey) && (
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

      <Card className="card-frosted border-border/40 overflow-auto scrollbar-none p-2">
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
            return (
              <button
                key={key}
                onClick={() => void playCell(cell)}
                aria-label={`Row ${cell.row}, cell ${cell.col}`}
                className={cn(
                  "absolute rounded-[3px] transition-[background-color,box-shadow] duration-200 will-change-[background-color]",
                  isActive
                    ? "bg-amber-400/35 ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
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
                onClick={() => (isPlaying ? stopPlayback() : void playRow(row, rowNumber))}
              >
                <Play className="w-3 h-3" />
                Row {rowNumber}
              </Button>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          This page is an instructional spread — read it through; there are no drill cells to tap.
        </p>
      )}

      <p className="text-[10px] text-muted-foreground flex items-start gap-1.5">
        {activeHasAudio ? (
          <><Volume2 className="w-3 h-3 mt-0.5 shrink-0" /> Playing the verified recording for this cell</>
        ) : (
          <>
            <VolumeX className="w-3 h-3 mt-0.5 shrink-0" />
            {pageHasAudio
              ? "This cell has no verified recording yet — tapping highlights it so you can read along."
              : "Recitation for this page is not available yet. Tapping or playing a row walks the cells so you can read along at a steady pace."}
          </>
        )}
      </p>
    </div>
  );
}
