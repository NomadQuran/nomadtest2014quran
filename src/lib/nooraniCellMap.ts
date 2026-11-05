/**
 * Cell map for the Qa'idah page scans.
 *
 * The committed baseline comes from grid detection on the printed page rules
 * (`nooraniCells.generated.ts`). Admin corrections made in the cell editor are
 * stored per page in localStorage and always win over the generated baseline,
 * so a mis-detected page can be fixed without a regeneration pass.
 */

import { NOORANI_CELLS, type NooraniCell } from "@/data/nooraniCells.generated";

export type { NooraniCell };

const STORAGE_KEY = "qaida-cell-overrides-v1";

type OverrideMap = Record<string, NooraniCell[]>;

const readOverrides = (): OverrideMap => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as OverrideMap;
  } catch {
    return {};
  }
};

const writeOverrides = (map: OverrideMap) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent("qaida-cells-changed"));
};

/** Cells for a page, admin corrections first. */
export function getPageCells(page: number): NooraniCell[] {
  const overrides = readOverrides()[String(page)];
  if (overrides) return overrides;
  return NOORANI_CELLS[page] ?? [];
}

/**
 * Renumbers every row's boxes 1..n in reading order (right to left, by the
 * box's right edge), so adding or moving a box keeps numbering sequential.
 */
export function renumberCells(cells: NooraniCell[]): NooraniCell[] {
  const sorted = [...cells].sort(
    (a, b) => a.row - b.row || (b.x + b.width) - (a.x + a.width),
  );
  const counts = new Map<number, number>();
  return sorted.map((c) => {
    const col = (counts.get(c.row) ?? 0) + 1;
    counts.set(c.row, col);
    return { ...c, col };
  });
}

export function setPageCells(page: number, cells: NooraniCell[]): void {
  const map = readOverrides();
  map[String(page)] = renumberCells(cells);
  writeOverrides(map);
}

export function resetPageCells(page: number): void {
  const map = readOverrides();
  delete map[String(page)];
  writeOverrides(map);
}

export function hasCellOverride(page: number): boolean {
  return !!readOverrides()[String(page)];
}

/** Stable identity for a cell, used as the review/audio key. */
export const cellKey = (page: number, cell: Pick<NooraniCell, "row" | "col">) =>
  `cell:${page}:${cell.row}:${cell.col}`;

/** Cells grouped by printed row, in reading order (right to left). */
export function getPageRows(page: number): NooraniCell[][] {
  const rows = new Map<number, NooraniCell[]>();
  for (const cell of getPageCells(page)) {
    const list = rows.get(cell.row) ?? [];
    list.push(cell);
    rows.set(cell.row, list);
  }
  return [...rows.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, list]) => list.sort((a, b) => a.col - b.col));
}
