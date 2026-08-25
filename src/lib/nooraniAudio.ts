/**
 * Noorani Qa'idah audio.
 *
 * There is no openly licensed studio Qa'idah recording set, so every sound in
 * the course is served from real qari recitation of the Qur'an itself:
 *   - words / short phrases  -> Quran.com word-by-word audio (Shaykh Wisam)
 *   - full ayahs             -> EveryAyah (Mishary Alafasy, 128 kbps)
 *
 * Letter-grid cells additionally get a Qur'anic *example word* that begins with
 * that letter (and that harakah), so tapping a letter always plays authentic
 * Arabic instead of a robotic speech-synthesis voice. When a curriculum item
 * has no verified recitation, the UI shows an explicit "audio coming" state —
 * we never fall back to text-to-speech.
 */

import { NOORANI_AUDIO_REFS, NOORANI_LETTER_EXAMPLES } from "@/data/nooraniAudio.generated";
import type { NooraniAudioRef } from "@/data/nooraniAudioTypes";

export type { NooraniAudioRef };

export const NOORANI_AUDIO_CACHE = "noorani-audio-v1";

const pad3 = (n: number) => String(n).padStart(3, "0");

export const wordAudioUrl = (surah: number, ayah: number, word: number) =>
  `https://audio.qurancdn.com/wbw/${pad3(surah)}_${pad3(ayah)}_${pad3(word)}.mp3`;

export const ayahAudioUrl = (surah: number, ayah: number) =>
  `https://everyayah.com/data/Alafasy_128kbps/${pad3(surah)}${pad3(ayah)}.mp3`;

/** Every URL that makes up a reference, in playback order. */
export function urlsForRef(ref: NooraniAudioRef): string[] {
  if (ref.type === "ayah") return [ayahAudioUrl(ref.surah, ref.ayah)];
  const urls: string[] = [];
  for (let w = ref.from; w <= ref.to; w++) urls.push(wordAudioUrl(ref.surah, ref.ayah, w));
  return urls;
}

export interface ResolvedNooraniAudio {
  urls: string[];
  ref: NooraniAudioRef;
  /** Qur'anic text this audio actually recites (for example-word labelling). */
  arabic?: string;
  /** True when the audio is an example word rather than the item itself. */
  isExample: boolean;
  reference: string;
}

const refLabel = (ref: NooraniAudioRef) =>
  ref.type === "ayah" ? `${ref.surah}:${ref.ayah}` : `${ref.surah}:${ref.ayah}`;

/** Resolves a curriculum `audioKey` to playable recitation, or null when none exists yet. */
export function resolveNooraniAudio(audioKey?: string | null): ResolvedNooraniAudio | null {
  if (!audioKey) return null;
  const direct = NOORANI_AUDIO_REFS[audioKey];
  if (direct) {
    return { urls: urlsForRef(direct), ref: direct, isExample: false, reference: refLabel(direct) };
  }
  const example = NOORANI_LETTER_EXAMPLES[audioKey];
  if (example) {
    return {
      urls: urlsForRef(example.ref),
      ref: example.ref,
      arabic: example.arabic,
      isExample: true,
      reference: refLabel(example.ref),
    };
  }
  return null;
}

export const hasNooraniAudio = (audioKey?: string | null) => resolveNooraniAudio(audioKey) !== null;

/** All distinct audio URLs used by the whole course (for offline download). */
export function allNooraniAudioUrls(): string[] {
  const urls = new Set<string>();
  for (const ref of Object.values(NOORANI_AUDIO_REFS)) urlsForRef(ref).forEach((u) => urls.add(u));
  for (const ex of Object.values(NOORANI_LETTER_EXAMPLES)) urlsForRef(ex.ref).forEach((u) => urls.add(u));
  return [...urls];
}

// ── Playback ────────────────────────────────────────────────────────────────
// A single element plays the queue so overlapping taps never stack voices.

let element: HTMLAudioElement | null = null;
let token = 0;

const getElement = () => {
  if (!element) {
    element = new Audio();
    element.preload = "auto";
  }
  return element;
};

export function stopNooraniAudio() {
  token++;
  const el = element;
  if (!el) return;
  try {
    el.pause();
    el.removeAttribute("src");
  } catch {
    /* ignore */
  }
}

/**
 * Plays a resolved reference end to end (word clips are chained gaplessly).
 * Resolves when playback finishes, is superseded, or fails.
 */
export async function playNooraniAudio(
  audio: ResolvedNooraniAudio | string | null | undefined,
  opts: { rate?: number } = {},
): Promise<boolean> {
  const resolved = typeof audio === "string" ? resolveNooraniAudio(audio) : audio;
  if (!resolved || resolved.urls.length === 0) return false;

  stopNooraniAudio();
  const mine = ++token;
  const el = getElement();
  el.playbackRate = opts.rate ?? 1;

  for (const url of resolved.urls) {
    if (mine !== token) return false;
    const ok = await new Promise<boolean>((resolve) => {
      const done = (value: boolean) => {
        el.onended = null;
        el.onerror = null;
        resolve(value);
      };
      el.onended = () => done(true);
      el.onerror = () => done(false);
      el.src = url;
      el.play().catch(() => done(false));
    });
    if (!ok) return false;
  }
  return mine === token;
}
