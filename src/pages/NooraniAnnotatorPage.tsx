import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, RotateCcw, Save, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Header from "@/components/layout/Header";
import { getNooraniPage, NOORANI_PAGES } from "@/data/nooraniPages.generated";
import {
  cellKey,
  getPageCells,
  hasCellOverride,
  autoGroupRows,
  renumberCells,
  resetPageCells,
  setPageCells,
  type NooraniCell,
} from "@/lib/nooraniCellMap";

type DragKind = "move" | "n" | "s" | "e" | "w";
type EditMode = "draw" | "edit";

const HANDLE_STYLE = "absolute bg-primary border-2 border-background rounded-full shadow-md touch-none";
const HSIZE = 22;

/**
 * Admin-only editor for the Qa'idah cell map. Same interaction model as the
 * mushaf annotator: draw to add a cell, drag edges to refine, tap to select.
 * Corrections are stored per page and always override grid detection.
 */
const NooraniAnnotatorPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useProfile();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  const [page, setPage] = useState(7);
  const [cells, setCells] = useState<NooraniCell[]>([]);
  const [mode, setMode] = useState<EditMode>("edit");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [row, setRow] = useState("1");
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLDivElement>(null);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ key: string; kind: DragKind; startPos: { x: number; y: number }; original: NooraniCell } | null>(null);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const load = useCallback(() => {
    setCells(getPageCells(page));
    setSelectedKey(null);
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const meta = getNooraniPage(page);

  const localPos = (clientX: number, clientY: number) => {
    const rect = imgRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const persist = (next: NooraniCell[]) => {
    const prevSel = next.find((c) => cellKey(page, c) === selectedKey);
    const numbered = renumberCells(next);
    setCells(numbered);
    setPageCells(page, numbered);
    // Keep the same box selected after its number changes.
    const moved = prevSel && numbered.find((c) => c.row === prevSel.row && c.x === prevSel.x && c.y === prevSel.y);
    setSelectedKey(moved ? cellKey(page, moved) : null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const { publishPageCells } = await import("@/lib/qaidaCloud");
      await publishPageCells(page, cells);
      toast.success(`Page ${page} annotations saved for everyone`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save annotations");
    } finally {
      setSaving(false);
    }
  };

  // ── Draw ──────────────────────────────────
  const onCanvasPointerDown = (e: React.PointerEvent) => {
    if (mode !== "draw") return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = localPos(e.clientX, e.clientY);
    setDrawStart(p);
    setDrawCurrent(p);
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (mode !== "draw" || !drawStart) return;
    setDrawCurrent(localPos(e.clientX, e.clientY));
  };

  const onCanvasPointerUp = () => {
    if (mode !== "draw" || !drawStart || !drawCurrent) {
      setDrawStart(null);
      setDrawCurrent(null);
      return;
    }
    const x = Math.min(drawStart.x, drawCurrent.x);
    const y = Math.min(drawStart.y, drawCurrent.y);
    const width = Math.abs(drawStart.x - drawCurrent.x);
    const height = Math.abs(drawStart.y - drawCurrent.y);
    setDrawStart(null);
    setDrawCurrent(null);
    if (width < 1 || height < 1) return;

    const rowNumber = parseInt(row, 10);
    if (!rowNumber) { toast.error("Enter a row number first"); return; }

    persist([...cells, { row: rowNumber, col: 999, x, y, width, height }]);
    toast.success(`Added box to row ${rowNumber}`);
  };

  // ── Edit ──────────────────────────────────
  const beginEdit = (e: React.PointerEvent, cell: NooraniCell, kind: DragKind) => {
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const key = cellKey(page, cell);
    setSelectedKey(key);
    setDragging(true);
    dragRef.current = { key, kind, startPos: localPos(e.clientX, e.clientY), original: { ...cell } };
  };

  const onEditPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const cur = localPos(e.clientX, e.clientY);
    const dx = cur.x - d.startPos.x;
    const dy = cur.y - d.startPos.y;
    const o = d.original;
    let { x, y, width, height } = o;
    switch (d.kind) {
      case "move":
        x = Math.max(0, Math.min(100 - o.width, o.x + dx));
        y = Math.max(0, Math.min(100 - o.height, o.y + dy));
        break;
      case "e":
        width = Math.max(1, Math.min(100 - o.x, o.width + dx));
        break;
      case "w":
        x = Math.max(0, Math.min(o.x + o.width - 1, o.x + dx));
        width = o.width + (o.x - x);
        break;
      case "s":
        height = Math.max(1, Math.min(100 - o.y, o.height + dy));
        break;
      case "n":
        y = Math.max(0, Math.min(o.y + o.height - 1, o.y + dy));
        height = o.height + (o.y - y);
        break;
    }
    setCells((prev) => prev.map((c) => (cellKey(page, c) === d.key ? { ...c, x, y, width, height } : c)));
  };

  const onEditPointerUp = () => {
    if (dragRef.current) persist(cells);
    setDragging(false);
    dragRef.current = null;
  };

  const selected = cells.find((c) => cellKey(page, c) === selectedKey) ?? null;

  const deleteSelected = () => {
    if (!selected) return;
    persist(cells.filter((c) => c !== selected));
    setSelectedKey(null);
  };

  const adjustSelected = (dx: number, dy: number, dw: number, dh: number) => {
    if (!selected) return;
    const width = Math.max(1, Math.min(100, selected.width + dw));
    const height = Math.max(1, Math.min(100, selected.height + dh));
    const x = Math.max(0, Math.min(100 - width, selected.x + dx));
    const y = Math.max(0, Math.min(100 - height, selected.y + dy));
    persist(cells.map((c) => (c === selected ? { ...c, x, y, width, height } : c)));
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const col = cells.filter((c) => c.row === selected.row).length + 1;
    const x = Math.max(0, selected.x - selected.width);
    persist([...cells, { ...selected, col, x }]);
    toast.success(`Duplicated into row ${selected.row}`);
  };

  const splitSelected = (dir: "rows" | "cols", n: number) => {
    if (!selected || n < 2) return;
    const parts: NooraniCell[] = Array.from({ length: n }, (_, i) =>
      dir === "rows"
        ? { ...selected, y: selected.y + (selected.height / n) * i, height: selected.height / n }
        : { ...selected, col: 999, x: selected.x + (selected.width / n) * i, width: selected.width / n },
    );
    const next = [...cells.filter((c) => c !== selected), ...parts];
    persist(dir === "rows" ? autoGroupRows(next) : next);
    setSelectedKey(null);
    toast.success(dir === "rows" ? `Split into ${n} rows and renumbered` : `Split into ${n} boxes`);
  };

  const deleteSelectedRow = () => {
    if (!selected || !confirm(`Delete every box in row ${selected.row}?`)) return;
    persist(cells.filter((c) => c.row !== selected.row));
    setSelectedKey(null);
  };

  const clearPage = () => {
    if (!confirm(`Delete all ${cells.length} boxes on page ${page}?`)) return;
    persist([]);
    setSelectedKey(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && selected && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const drawnRect = useMemo(() => {
    if (!drawStart || !drawCurrent) return null;
    return {
      left: Math.min(drawStart.x, drawCurrent.x),
      top: Math.min(drawStart.y, drawCurrent.y),
      width: Math.abs(drawStart.x - drawCurrent.x),
      height: Math.abs(drawStart.y - drawCurrent.y),
    };
  }, [drawStart, drawCurrent]);

  if (!isAuthenticated || isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen pb-20">
        <Header title="Qa'idah Cell Editor" subtitle="Admin tool" />
        <div className="max-w-lg mx-auto px-4 py-8 text-center">
          <Shield className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Admins only.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-[50vh]">
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate("/noorani")} className="p-1"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="text-lg font-semibold flex-1">Qa&apos;idah Cell Editor</h1>
          <span className="text-xs text-muted-foreground">
            {cells.length} cells{hasCellOverride(page) ? " · edited" : ""}
          </span>
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-2 flex gap-2">
          <Button size="sm" variant={mode === "draw" ? "default" : "outline"} className="flex-1"
            onClick={() => { setMode("draw"); setSelectedKey(null); }}>Draw</Button>
          <Button size="sm" variant={mode === "edit" ? "default" : "outline"} className="flex-1"
            onClick={() => setMode("edit")}>Edit</Button>
          <Button size="sm" variant="outline" className="gap-1"
            onClick={() => { resetPageCells(page); load(); toast.info("Page reset to detection"); }}>
            <RotateCcw className="w-4 h-4" /> Reset
          </Button>
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-2">
          <Button size="sm" className="w-full gap-2" disabled={saving} onClick={save}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save page {page} for everyone
          </Button>
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-3 grid grid-cols-2 md:grid-cols-3 gap-2 items-end">
          <div>
            <label className="text-xs text-muted-foreground">Page</label>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Input
                type="number"
                min={1}
                max={NOORANI_PAGES.length}
                value={page}
                onChange={(e) => setPage(Math.max(1, Math.min(NOORANI_PAGES.length, parseInt(e.target.value, 10) || 1)))}
              />
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(NOORANI_PAGES.length, p + 1))}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Row for new cells</label>
            <Input type="number" min={1} value={row} onChange={(e) => setRow(e.target.value)} />
          </div>
          <div className="text-xs text-muted-foreground md:text-right">
            {mode === "draw" ? `Drag to add a cell to row ${row}` : "Tap a cell to select, drag edges to resize"}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-4 space-y-3">
        <div
          ref={imgRef}
          className={`relative w-full select-none rounded-lg overflow-hidden bg-white ${mode === "draw" || dragging ? "touch-none" : ""}`}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={(e) => { onCanvasPointerMove(e); onEditPointerMove(e); }}
          onPointerUp={() => { onCanvasPointerUp(); onEditPointerUp(); }}
          onPointerCancel={() => { setDrawStart(null); setDrawCurrent(null); onEditPointerUp(); }}
        >
          {meta && (
            <img
              src={meta.imageUrl}
              alt={meta.label}
              className="block w-full h-auto pointer-events-none"
              draggable={false}
            />
          )}

          {cells.map((cell) => {
            const key = cellKey(page, cell);
            const isSel = key === selectedKey;
            return (
              <div
                key={key}
                onPointerDown={(e) => {
                  if (mode !== "edit") return;
                  if (isSel) beginEdit(e, cell, "move");
                  else {
                    e.stopPropagation();
                    setSelectedKey(key);
                    setRow(String(cell.row));
                  }
                }}
                className={`absolute border ${isSel ? "border-primary border-2 bg-primary/20" : "border-primary/60 bg-primary/10"} ${mode === "edit" ? "cursor-move" : "pointer-events-none"}`}
                style={{
                  left: `${cell.x}%`,
                  top: `${cell.y}%`,
                  width: `${cell.width}%`,
                  height: `${cell.height}%`,
                  touchAction: isSel ? "none" : "auto",
                }}
              >
                <span className="absolute -top-4 left-0 text-[9px] bg-primary text-primary-foreground rounded px-1 whitespace-nowrap">
                  {cell.row}.{cell.col}
                </span>

                {isSel && mode === "edit" && (
                  <div className={`transition-opacity duration-75 ${dragging ? "opacity-0" : "opacity-100"}`}>
                    {([["n", 50, 0], ["w", 0, 50], ["e", 100, 50], ["s", 50, 100]] as [DragKind, number, number][]).map(
                      ([kind, px, py]) => (
                        <div
                          key={kind}
                          onPointerDown={(e) => beginEdit(e, cell, kind)}
                          className={HANDLE_STYLE}
                          style={{
                            width: HSIZE,
                            height: HSIZE,
                            left: `${px}%`,
                            top: `${py}%`,
                            transform: "translate(-50%, -50%)",
                          }}
                        />
                      ),
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {drawnRect && (
            <div
              className="absolute border-2 border-dashed border-primary bg-primary/10 pointer-events-none"
              style={{
                left: `${drawnRect.left}%`,
                top: `${drawnRect.top}%`,
                width: `${drawnRect.width}%`,
                height: `${drawnRect.height}%`,
              }}
            />
          )}
        </div>
      </div>

      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur shadow-lg pb-[env(safe-area-inset-bottom)]">
       <div className="max-w-4xl mx-auto px-3 py-2 space-y-2 max-h-[45vh] overflow-y-auto scrollbar-hide">
        {selected && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm">Row {selected.row}, cell {selected.col}</span>
              <Button size="sm" variant="destructive" className="gap-1 ml-auto" onClick={deleteSelected}>
                <Trash2 className="w-4 h-4" /> Delete box
              </Button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {([["←", -0.25, 0, 0, 0], ["→", 0.25, 0, 0, 0], ["↑", 0, -0.25, 0, 0], ["↓", 0, 0.25, 0, 0],
                 ["Wider", 0, 0, 0.25, 0], ["Narrower", 0, 0, -0.25, 0], ["Taller", 0, 0, 0, 0.25], ["Shorter", 0, 0, 0, -0.25]] as [string, number, number, number, number][]).map(
                ([label, dx, dy, dw, dh]) => (
                  <Button key={label} size="sm" variant="outline" onClick={() => adjustSelected(dx, dy, dw, dh)}>{label}</Button>
                ),
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => splitSelected("rows", 2)}>Split rows ↕</Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={() => splitSelected("cols", 2)}>Split half ↔</Button>
              <Button size="sm" variant="outline" onClick={() => {
                const v = prompt("Split into how many rows? (add 'c' for boxes side by side, e.g. 4c)", "3");
                if (!v) return;
                const n = parseInt(v, 10);
                splitSelected(/c/i.test(v) ? "cols" : "rows", n);
              }}>Split N…</Button>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={duplicateSelected}>Duplicate</Button>
              <Button size="sm" variant="outline" className="flex-1 text-destructive" onClick={deleteSelectedRow}>
                Delete row {selected.row}
              </Button>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <span className="text-sm flex-1 self-center">Page {page}: {cells.length} boxes</span>
          <Button size="sm" variant="outline" disabled={!cells.length}
            onClick={() => { persist(autoGroupRows(cells)); setSelectedKey(null); toast.success("Rows renumbered by position"); }}>
            Auto-number
          </Button>
          <Button size="sm" variant="destructive" className="gap-1" disabled={!cells.length} onClick={clearPage}>
            <Trash2 className="w-4 h-4" /> Delete all boxes
          </Button>
        </div>
       </div>
      </div>
    </div>
  );
};

export default NooraniAnnotatorPage;
