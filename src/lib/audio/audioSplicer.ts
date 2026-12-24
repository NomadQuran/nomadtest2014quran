/**
 * Replace one slice of a recording with a freshly recorded take.
 *
 * Used by the final review: when a learner is unhappy with a single ayah they
 * record just that ayah, and it is spliced into the full-surah WAV in place of
 * the old slice. Short crossfades at both cut points keep the joins inaudible.
 */

const FADE_SECONDS = 0.005;

export interface SpliceResult {
  /** The rebuilt full recording. */
  blob: Blob;
  /** Length of the rebuilt recording. */
  durationSeconds: number;
  /** Length of the slice that was inserted. */
  segmentSeconds: number;
  /** New length minus old length (can be negative). */
  deltaSeconds: number;
}

const decode = async (blob: Blob, rate?: number): Promise<AudioBuffer> => {
  const Ctor: typeof AudioContext =
    (window as unknown as { AudioContext: typeof AudioContext }).AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  // Giving the context the target rate makes decodeAudioData resample for us.
  const ctx = rate ? new Ctor({ sampleRate: rate }) : new Ctor();
  try {
    return await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void ctx.close();
  }
};

/** Mono mixdown of an AudioBuffer. */
const toMono = (buffer: AudioBuffer): Float32Array => {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0).slice();
  const out = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < out.length; i += 1) out[i]! += data[i]!;
  }
  for (let i = 0; i < out.length; i += 1) out[i]! /= buffer.numberOfChannels;
  return out;
};

const fadeIn = (samples: Float32Array, count: number) => {
  const n = Math.min(count, samples.length);
  for (let i = 0; i < n; i += 1) samples[i]! *= i / n;
};

const fadeOut = (samples: Float32Array, count: number) => {
  const n = Math.min(count, samples.length);
  for (let i = 0; i < n; i += 1) samples[samples.length - 1 - i]! *= i / n;
};

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Swap the audio between `start` and `end` seconds of `fullBlob` for the whole
 * of `segmentBlob`, returning a new WAV.
 */
export async function spliceSegment(
  fullBlob: Blob,
  segmentBlob: Blob,
  start: number,
  end: number,
): Promise<SpliceResult> {
  const fullBuffer = await decode(fullBlob);
  const rate = fullBuffer.sampleRate;
  const segmentBuffer = await decode(segmentBlob, rate);

  const full = toMono(fullBuffer);
  const segment = toMono(segmentBuffer);

  const fade = Math.max(1, Math.round(FADE_SECONDS * rate));
  const startIndex = Math.max(0, Math.min(full.length, Math.round(start * rate)));
  const endIndex = Math.max(startIndex, Math.min(full.length, Math.round(end * rate)));

  const head = full.slice(0, startIndex);
  const tail = full.slice(endIndex);
  fadeOut(head, fade);
  fadeIn(tail, fade);
  const middle = segment.slice();
  fadeIn(middle, fade);
  fadeOut(middle, fade);

  const out = new Float32Array(head.length + middle.length + tail.length);
  out.set(head, 0);
  out.set(middle, head.length);
  out.set(tail, head.length + middle.length);

  const oldSeconds = (endIndex - startIndex) / rate;
  const segmentSeconds = middle.length / rate;
  return {
    blob: encodeWav(out, rate),
    durationSeconds: out.length / rate,
    segmentSeconds,
    deltaSeconds: segmentSeconds - oldSeconds,
  };
}
