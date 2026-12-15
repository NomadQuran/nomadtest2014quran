/** Recorded Tajweed checks reuse Mushaf's Tilawa Lite; no separate large download. */
import { getExpectedAyah } from '@/lib/ai/recitationCheck';
import { loadTilawa } from '@/lib/audio/tilawaFollower';
import { evaluateTajweed, toRecitationReport } from './tilawaTajweed';
export const MODEL_SIZE_MB = 24.9;

/** Decode locally, closing the audio context even when decoding fails. */
async function to16k(blob: Blob): Promise<Float32Array> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  let decoded: AudioBuffer;
  try { decoded = await ctx.decodeAudioData(await blob.arrayBuffer()); }
  finally { await ctx.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}
export async function checkOnDevice(surah: number, ayah: number, audio: Blob, onProgress?: (p: number) => void, signal?: AbortSignal) {
  const samples = await to16k(audio);
  signal?.throwIfAborted();
  const expected = await getExpectedAyah(surah, ayah);
  if (!expected) throw new Error('Could not load the verse text for comparison.');
  const engine = await loadTilawa(onProgress);
  signal?.throwIfAborted();
  const check = await evaluateTajweed(engine, surah, ayah, samples, expected.words.length, signal);
  return { report: toRecitationReport(expected, check), expected, check };
}
