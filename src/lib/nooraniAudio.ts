/**
 * Legacy curriculum audio compatibility layer.
 *
 * The book-first Qa'idah reader intentionally does not resolve curriculum keys
 * to Qur'an words or ayahs. Those clips do not recite the printed Qa'idah item.
 * Exact page-cell audio is resolved by `nooraniCellAudio.ts` after an admin has
 * verified a recording and saved its timing.
 */

import type { NooraniAudioRef } from "@/data/nooraniAudioTypes";

export type { NooraniAudioRef };
export const NOORANI_AUDIO_CACHE = "noorani-audio-v3";

export interface ResolvedNooraniAudio {
  urls: string[];
  ref: NooraniAudioRef;
  arabic?: string | undefined;
  isExample: boolean;
  reference: string;
}

/** No curriculum key is considered playable unless it is exact page-cell audio. */
export function resolveNooraniAudio(_audioKey?: string | null): ResolvedNooraniAudio | null {
  return null;
}

export const hasNooraniAudio = (_audioKey?: string | null) => false;
export function allNooraniAudioUrls(): string[] { return []; }

/** Kept for old callers; playback is intentionally a no-op for mismatched clips. */
export function stopNooraniAudio() { /* exact Qa'idah audio uses nooraniCellAudio */ }
export async function playNooraniAudio(
  _audio: ResolvedNooraniAudio | string | null | undefined,
  _opts: { rate?: number | undefined } = {},
): Promise<boolean> {
  return false;
}
