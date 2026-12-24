/**
 * Microphone capture that always produces a complete, decodable WAV file.
 *
 * MediaRecorder output is unreliable for transcription: iOS Safari writes
 * fragmented MP4 and chunked recordings lose their container header. Capturing
 * raw PCM through the Web Audio API and writing a standard WAV works everywhere.
 *
 * Two WAVs come out of one take:
 *  - `blob`  — full quality (native rate, up to 48 kHz), gently normalised. Used
 *              for listening back and comparing with the reciter.
 *  - `checkBlob` — 16 kHz mono, what speech models expect and far smaller.
 */

const CHECK_RATE = 16_000;
const CAPTURE_RATE = 48_000;

export interface WavRecording {
  /** High fidelity WAV for playback. */
  blob: Blob;
  /** 16 kHz WAV for sending to a speech model. */
  checkBlob: Blob;
  url: string;
  durationSeconds: number;
  sampleRate: number;
}

const WORKLET_SOURCE = `
class NqCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(8192);
    this.n = 0;
    this.peak = 0;
    this.port.onmessage = (e) => {
      if (e.data && e.data.flush) {
        const tail = this.buf.slice(0, this.n);
        this.n = 0;
        this.port.postMessage({ flushed: true, samples: tail }, [tail.buffer]);
      }
    };
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        const x = ch[i];
        const a = x < 0 ? -x : x;
        if (a > this.peak) this.peak = a;
        let v = x;
        if (a > 0.8) {
          const over = (a - 0.8) / 0.2;
          v = (x < 0 ? -1 : 1) * (0.8 + 0.2 * Math.tanh(over));
        }
        this.buf[this.n++] = v;
        if (this.n === this.buf.length) {
          this.port.postMessage({ samples: this.buf, peak: this.peak }, [this.buf.buffer]);
          this.buf = new Float32Array(8192);
          this.n = 0;
          this.peak = 0;
        }
      }
    }
    return true;
  }
  flush() {}
}
registerProcessor('nq-capture', NqCapture);
`;

// Data URLs load as worklet modules more reliably than blob URLs on iOS Safari.
const workletUrls = (): string[] => [
  `data:application/javascript;base64,${btoa(WORKLET_SOURCE)}`,
  URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' })),
];

export class WavRecorder {
  constructor(private readonly retainSeconds = Infinity) {}
  private capturedSamples = 0;
  private generation = 0;
  /** Absolute microphone sample clock, unaffected by bounded live buffering. */
  get sampleClock(): number { return this.capturedSamples; }
  private capture(samples: Float32Array): void {
    this.capturedSamples += samples.length;
    this.chunks.push(samples);
    if (Number.isFinite(this.retainSeconds)) {
      let retained = this.chunks.reduce((n, c) => n + c.length, 0);
      while (this.chunks.length > 1 && retained - this.chunks[0]!.length >= this.retainSeconds * this.sampleRate) {
        retained -= this.chunks.shift()?.length ?? 0;
      }
    }
  }
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  private silent: GainNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = CAPTURE_RATE;
  private filters: AudioNode[] = [];
  private level = 0;
  private peakHold = 0;

  get recording(): boolean {
    return this.processor !== null || this.worklet !== null;
  }

  async start(): Promise<void> {
    const generation = ++this.generation;
    // Open the audio engine first so the mic can be asked for the same rate —
    // no live resampling between them (a classic cause of clicks).
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    try {
      // Hardware gain control engages the phone's mic preamp protection, so
      // sharp plosives (ق ط ب) don't clip inside the mic before we see them.
      // Echo cancellation and noise suppression stay off to keep the voice natural.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: { ideal: ctx.sampleRate },
        },
      });
      if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); await ctx.close(); return; }
      this.stream = stream;
      await ctx.resume();
      if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); await ctx.close().catch(() => undefined); return; }
    } catch (err) {
      this.stream?.getTracks().forEach(track => track.stop());
      this.stream = null;
      void ctx.close().catch(() => undefined);
      throw err;
    }
    this.ctx = ctx;
    this.sampleRate = ctx.sampleRate;
    this.chunks = [];
    this.capturedSamples = 0;
    this.level = 0;
    this.peakHold = 0;
    this.source = ctx.createMediaStreamSource(this.stream);

    // 1) Rumble cut: recitation lives above ~75 Hz; desk bumps and hand noise don't.
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 75;
    highpass.Q.value = 0.707;

    // 2) Transparent limiter: only engages on loud peaks so crescendos don't clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    this.filters = [highpass, limiter];

    this.silent = ctx.createGain();
    this.silent.gain.value = 0;
    this.source.connect(highpass);
    highpass.connect(limiter);

    // 3) Capture on the dedicated real-time audio thread (AudioWorklet) so screen
    // updates can never cause dropped samples (heard as clicks and pops).
    let worklet: AudioWorkletNode | null = null;
    if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        let loaded = false;
        for (const url of workletUrls()) {
          try { await ctx.audioWorklet.addModule(url); loaded = true; break; } catch { /* try next */ }
        }
        if (loaded) {
          worklet = new AudioWorkletNode(ctx, 'nq-capture', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            channelCount: 1,
            channelCountMode: 'explicit',
          });
        }
      } catch {
        worklet = null;
      }
    }

    if (generation !== this.generation) { worklet?.disconnect(); void ctx.close().catch(() => undefined); return; }
    if (worklet) {
      worklet.port.onmessage = (event: MessageEvent<{ samples: Float32Array; peak: number }>) => {
        const { samples, peak } = event.data;
        this.capture(samples);
        this.level = peak;
        this.peakHold = Math.max(peak, this.peakHold * 0.85);
      };
      this.worklet = worklet;
      limiter.connect(worklet);
      worklet.connect(this.silent);
    } else {
      // Fallback for old browsers without AudioWorklet.
      this.processor = ctx.createScriptProcessor(4096, 1, 1);
      this.processor.onaudioprocess = (event) => {
        const data = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(data.length);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          copy[i] = softClip(data[i]!);
          const a = Math.abs(data[i]!);
          if (a > peak) peak = a;
        }
        this.capture(copy);
        this.level = peak;
        this.peakHold = Math.max(peak, this.peakHold * 0.9);
      };
      limiter.connect(this.processor);
      this.processor.connect(this.silent);
    }
    // Muted destination: nodes need one to run, but the mic is never echoed.
    this.silent.connect(ctx.destination);
  }

  /** Latest captured audio (mono, recorder's native rate) — feeds live following from the same mic stream. */
  getRecentSamples(seconds: number): { samples: Float32Array; sampleRate: number } {
    const want = Math.floor(seconds * this.sampleRate);
    const parts: Float32Array[] = [];
    let n = 0;
    for (let i = this.chunks.length - 1; i >= 0 && n < want; i--) {
      parts.unshift(this.chunks[i]!);
      n += this.chunks[i]!.length;
    }
    const out = new Float32Array(Math.min(n, want));
    let o = out.length;
    for (let i = parts.length - 1; i >= 0 && o > 0; i--) {
      const c = parts[i];
      const take = Math.min(c!.length, o);
      out.set(c!.subarray(c!.length - take), o - take);
      o -= take;
    }
    return { samples: out, sampleRate: this.sampleRate };
  }

  /** Current input peak, 0–1+ (for a live level meter). */
  getLevel(): number {
    return this.peakHold;
  }

  async stop(): Promise<WavRecording> {
    // Let WebKit/CoreAudio deliver in-flight buffers before tearing anything down.
    await new Promise<void>((r) => window.setTimeout(r, 250));
    if (this.worklet) {
      const node = this.worklet;
      // Ask the worklet for its partially-filled batch so the last syllable isn't cut.
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 300);
        const prev = node.port.onmessage;
        node.port.onmessage = (event: MessageEvent) => {
          if (event.data?.flushed) {
            if (event.data.samples?.length) this.chunks.push(event.data.samples);
            window.clearTimeout(timer);
            resolve();
          } else if (prev) (prev as (e: MessageEvent) => void).call(node.port, event);
        };
        node.port.postMessage({ flush: true });
      });
      node.port.onmessage = null;
      node.disconnect();
    }
    this.worklet = null;
    this.processor?.disconnect();
    this.silent?.disconnect();
    this.source?.disconnect();
    this.filters.forEach((n) => n.disconnect());
    this.filters = [];
    this.stream?.getTracks().forEach((track) => track.stop());
    this.processor = null;
    this.silent = null;
    this.source = null;
    this.stream = null;

    const captured = normalize(trimSilence(concat(this.chunks)));
    const rate = this.sampleRate;
    await this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.chunks = [];

    const blob = encodeWav(captured, rate);
    const checkBlob =
      rate > CHECK_RATE
        ? encodeWav(resample(captured, rate, CHECK_RATE), CHECK_RATE)
        : blob;
    return {
      blob,
      checkBlob,
      url: URL.createObjectURL(blob),
      durationSeconds: captured.length / rate,
      sampleRate: rate,
    };
  }

  cancel(): void {
    this.generation++;
    if (this.worklet) { this.worklet.port.onmessage = null; this.worklet.disconnect(); }
    this.worklet = null;
    this.processor?.disconnect();
    this.silent?.disconnect();
    this.source?.disconnect();
    this.filters.forEach((n) => n.disconnect());
    this.filters = [];
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.ctx?.close().catch(() => undefined);
    this.processor = null;
    this.silent = null;
    this.source = null;
    this.stream = null;
    this.ctx = null;
    this.chunks = [];
  }
}

/** True when the clip is too short or silent to be worth sending anywhere. */
export function isTooQuiet(samples: Blob, durationSeconds: number): boolean {
  return durationSeconds < 0.6 || samples.size < 4096;
}

function concat(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** Drop dead air at both ends so playback starts on the voice. */
function trimSilence(input: Float32Array): Float32Array {
  // Threshold relative to the take's own peak, so quiet mics (iOS) don't lose soft endings.
  let peak = 0;
  for (let i = 0; i < input.length; i++) {
    const a = Math.abs(input[i]!);
    if (a > peak) peak = a;
  }
  const threshold = Math.min(0.006, peak * 0.02);
  if (threshold <= 0) return input;
  let start = 0;
  let end = input.length;
  while (start < end && Math.abs(input[start]!) < threshold) start++;
  while (end > start && Math.abs(input[end - 1]!) < threshold) end--;
  if (end - start < 512) return input;
  const headPad = 4800; // ~100 ms at 48 kHz
  const tailPad = 48000; // ~1 s — keep fading madd / breath at the end
  return input.subarray(Math.max(0, start - headPad), Math.min(input.length, end + tailPad));
}

/** Lift a quiet take to a comfortable level without clipping. */
function normalize(input: Float32Array): Float32Array {
  let peak = 0;
  for (let i = 0; i < input.length; i++) {
    const value = Math.abs(input[i]!);
    if (value > peak) peak = value;
  }
  if (peak < 0.0005) return input;
  const gain = Math.min(6, 0.89 / peak);
  if (gain < 1.05) return input;
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i]! * gain;
  return out;
}

/** Gentle tanh-style saturation above ~0.8 so loud peaks round off, never crackle. */
function softClip(x: number): number {
  const t = 0.8;
  const a = Math.abs(x);
  if (a <= t) return x;
  const over = (a - t) / (1 - t);
  return Math.sign(x) * (t + (1 - t) * Math.tanh(over));
}

/** Linear-interpolated downsample — smoother than block averaging. */
function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from <= to) return input;
  const ratio = from / to;
  const length = Math.floor(input.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const position = i * ratio;
    const index = Math.floor(position);
    const next = Math.min(input.length - 1, index + 1);
    const fraction = position - index;
    out[i] = input[index]! * (1 - fraction) + input[next]! * fraction;
  }
  return out;
}


function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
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
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Read a blob as base64 (without the data-URL prefix) for JSON transport. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Turn an audio file from the phone's own recorder (Android voice recorder,
 * iPhone Voice Memos .m4a, mp3, wav…) into the same WavRecording shape as a live take.
 */
export async function importAudioFile(file: Blob): Promise<WavRecording> {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  try {
    const data = await file.arrayBuffer();
    const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
      const p = ctx.decodeAudioData(data, resolve, reject);
      if (p && typeof (p as Promise<AudioBuffer>).then === 'function') (p as Promise<AudioBuffer>).then(resolve, reject);
    });
    const rate = decoded.sampleRate;
    const mono = new Float32Array(decoded.length);
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < ch.length; i++) mono[i]! += ch[i]! / decoded.numberOfChannels;
    }
    const captured = normalize(trimSilence(mono));
    const blob = encodeWav(captured, rate);
    const checkBlob = rate > CHECK_RATE ? encodeWav(resample(captured, rate, CHECK_RATE), CHECK_RATE) : blob;
    return { blob, checkBlob, url: URL.createObjectURL(blob), durationSeconds: captured.length / rate, sampleRate: rate };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

/** Android can hand off to the phone's own voice recorder app. */
export const isAndroid = (): boolean => /android/i.test(navigator.userAgent);
