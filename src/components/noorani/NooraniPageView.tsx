import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Square, Volume2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { getNooraniPage } from "@/data/nooraniPages.generated";
import { cellKey, getPageCells, getPageRows, type NooraniCell } from "@/lib/nooraniCellMap";
import { warmQaidaPages } from "@/lib/nooraniPageCache";
import { playNooraniAudio, resolveNooraniAudio, stopNooraniAudio } from "@/lib/nooraniAudio";

interface NooraniPageViewProps {
  /** Printed page numbers that make up the lesson, in order. */
  pages: number[];
}

const ZOOM_STEPS = [1, 1.5, 2];

/**
 * The lesson reader: the real printed Qa'idah page, with every detected cell as
 * a tap target. Tapping a cell highlights it and plays its recitation when one
 * is verified; row play walks a row cell by cell with the highlight gliding
 * across, the same feel as the mushaf range player.
 */
export function NooraniPageView({ pages }: NooraniPageViewProps) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [playingRow, setPlayingRow] = useState<number | null>(null);
  const stopRef = useRef(false);

  const page = pages[Math.min(index, pages.length - 1)] ?? pages[0];
  const meta = getNooraniPage(page);
  const cells = useMemo(() => getPageCells(page), [page]);
  const rows = useMemo(() => getPageRows(page), [page]);

  useEffect(() => {
    setIndex(0);
  }, [pages.join(",")]);

  useEffect(() => {
    void warmQaidaPages(page);
  }, [page]);

  // Never leave audio running when the learner leaves the lesson.
  useEffect(() => () => {
    stopRef.current = true;
    stopNooraniAudio();
  }, []);

  const stopPlayback = useCallback(() => {
    stopRef.current = true;
    stopNooraniAudio();
    setPlayingRow(null);
    setActiveKey(null);
  }, []);

  const playCell = useCallback(async (cell: NooraniCell) => {
    stopPlayback();
    stopRef.current = false;
    const key = cellKey(page, cell);
    setActiveKey(key);
    const audio = resolveNooraniAudio(key);
    if (audio) await playNooraniAudio(audio);
  }, [page, stopPlayback]);

  const playRow = useCallback(async (row: NooraniCell[], rowNumber: number) => {
    stopPlayback();
    stopRef.current = false;
    setPlayingRow(rowNumber);
    for (const cell of row) {
      if (stopRef.current) break;
      const key = cellKey(page, cell);
      setActiveKey(key);
      const audio = resolveNooraniAudio(key);
      if (audio) await playNooraniAudio(audio);
      else await new Promise((r) => setTimeout(r, 450));
    }
    if (!stopRef.current) {
      setPlayingRow(null);
      setActiveKey(null);
    }
  }, [page, stopPlayback]);

  const scale = ZOOM_STEPS[zoom];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full border-border/40 bg-background/30"
            disabled={index === 0}
            onClick={() => { stopPlayback(); setIndex((i) => Math.max(0, i - 1)); }}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums px-1">
            {meta?.label ?? `Page ${page}`}
            {pages.length > 1 && <span className="text-muted-foreground/60"> · {index + 1}/{pages.length}</span>}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full border-border/40 bg-background/30"
            disabled={index >= pages.length - 1}
            onClick={() => { stopPlayback(); setIndex((i) => Math.min(pages.length - 1, i + 1)); }}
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
            onClick={() => setZoom((z) => Math.max(0, z - 1))}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full"
            disabled={zoom >= ZOOM_STEPS.length - 1}
            onClick={() => setZoom((z) => Math.min(ZOOM_STEPS.length - 1, z + 1))}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          {(playingRow !== null || activeKey) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-primary"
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
              className="block w-full h-auto rounded-lg select-none"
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
                  "absolute rounded-[3px] transition-[background-color,box-shadow,transform] duration-200",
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

      <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
        {resolveNooraniAudio(activeKey ?? "") ? (
          <><Volume2 className="w-3 h-3" /> Playing verified recitation</>
        ) : (
          <><VolumeX className="w-3 h-3" /> Cell recitation is still being recorded — tapping highlights the cell so you can read along</>
        )}
      </p>
    </div>
  );
}
