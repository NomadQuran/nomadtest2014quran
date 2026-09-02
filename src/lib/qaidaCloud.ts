/**
 * Publishing layer for admin Qa'idah work.
 *
 * The cell editor and the audio timing tool both write to localStorage while an
 * admin is working, which is per-device and invisible to learners. Saving pushes
 * the work to the database so every device — and every learner — picks it up.
 * Hydration pulls the published rows back into the same local stores the reader
 * already reads from, so nothing downstream needs to change.
 */

import { supabase } from "@/integrations/supabase/client";
import { setPageCells, type NooraniCell } from "@/lib/nooraniCellMap";
import {
  exportAudioOverrides,
  getPageTrack,
  setCellSlice,
  setPageTrack,
  type QaidaCellSlice,
  type QaidaPageTrack,
} from "@/lib/nooraniCellAudio";

// ── Cell boxes ──────────────────────────────────────────────────────────────

/** Saves one page's annotation boxes for everyone. */
export async function publishPageCells(page: number, cells: NooraniCell[]): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("qaida_cell_maps")
    .upsert(
      { page, cells: cells as unknown as never, updated_by: auth.user?.id ?? null },
      { onConflict: "page" },
    );
  if (error) throw error;
}

/** Removes a page's published boxes, falling back to grid detection. */
export async function unpublishPageCells(page: number): Promise<void> {
  const { error } = await supabase.from("qaida_cell_maps").delete().eq("page", page);
  if (error) throw error;
}

// ── Audio timings ───────────────────────────────────────────────────────────

/** Saves one page's track plus its cell slices for everyone. */
export async function publishPageAudio(page: number): Promise<number> {
  const track = getPageTrack(page);
  const { slices } = exportAudioOverrides();
  const prefix = `cell:${page}:`;
  const pageSlices: Record<string, QaidaCellSlice> = {};
  for (const [key, slice] of Object.entries(slices)) {
    if (key.startsWith(prefix)) pageSlices[key] = slice;
  }

  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("qaida_page_audio").upsert(
    {
      page,
      track: (track ?? null) as unknown as never,
      slices: pageSlices as unknown as never,
      updated_by: auth.user?.id ?? null,
    },
    { onConflict: "page" },
  );
  if (error) throw error;
  return Object.keys(pageSlices).length;
}

// ── Hydration ───────────────────────────────────────────────────────────────

let hydrated = false;

/** Pulls all published boxes and timings into the local stores. Runs once. */
export async function hydrateQaidaCloud(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const [cellRes, audioRes] = await Promise.all([
      supabase.from("qaida_cell_maps").select("page, cells"),
      supabase.from("qaida_page_audio").select("page, track, slices"),
    ]);

    for (const row of cellRes.data ?? []) {
      const cells = row.cells as unknown as NooraniCell[] | null;
      if (Array.isArray(cells) && cells.length) setPageCells(row.page, cells);
    }

    for (const row of audioRes.data ?? []) {
      const track = row.track as unknown as QaidaPageTrack | null;
      if (track?.url) setPageTrack(row.page, track);
      const slices = (row.slices as unknown as Record<string, QaidaCellSlice> | null) ?? {};
      for (const [key, slice] of Object.entries(slices)) {
        if (slice && typeof slice.start === "number" && typeof slice.end === "number") {
          setCellSlice(key, slice);
        }
      }
    }
  } catch {
    /* offline or unreachable — local baseline still works */
  }
}
