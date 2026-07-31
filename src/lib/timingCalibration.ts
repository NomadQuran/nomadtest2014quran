/**
 * Admin timing calibration store.
 *
 * Lets an admin hand-align per-ayah start times against the continuous
 * chapter recording of a given reciter. Calibrations are stored locally
 * (localStorage) and are read by `quranComTimings` as the highest-priority
 * override, so they immediately drive highlighting and seek-to-ayah.
 *
 * Timings are milliseconds from the start of the chapter MP3.
 * The special key `999` marks the end of the last ayah.
 */

const PREFIX = 'nomad-timing-cal:';

export interface TimingCalibration {
  reciterId: string;
  surah: number;
  /** Ayah number (as string) -> ms offset. `999` = end of surah. */
  timingsMs: Record<string, number>;
  updatedAt: number;
}

const key = (reciterId: string, surah: number) => `${PREFIX}${reciterId}:${surah}`;

export function getCalibration(reciterId: string, surah: number): TimingCalibration | null {
  try {
    const raw = localStorage.getItem(key(reciterId, surah));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.timingsMs && typeof parsed.timingsMs === 'object') {
      return parsed as TimingCalibration;
    }
  } catch {}
  return null;
}

export function saveCalibration(
  reciterId: string,
  surah: number,
  timingsMs: Record<string, number>
): TimingCalibration {
  const data: TimingCalibration = {
    reciterId,
    surah,
    timingsMs,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(key(reciterId, surah), JSON.stringify(data));
  } catch {}
  return data;
}

export function deleteCalibration(reciterId: string, surah: number): void {
  try {
    localStorage.removeItem(key(reciterId, surah));
  } catch {}
}

export function listCalibrations(): TimingCalibration[] {
  const out: TimingCalibration[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.timingsMs) out.push(parsed as TimingCalibration);
      } catch {}
    }
  } catch {}
  return out.sort((a, b) => a.reciterId.localeCompare(b.reciterId) || a.surah - b.surah);
}

/** Format ms as `m:ss.mmm` for display. */
export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const total = Math.round(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rest = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(rest).padStart(3, '0')}`;
}
