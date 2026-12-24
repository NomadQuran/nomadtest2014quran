/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web';

ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
ort.env.wasm.numThreads = 1;

let session: ort.InferenceSession | null = null;
let fb: Float32Array | null = null; // [80][201]
const N_FFT = 400, HOP = 160, BINS = 201;
const win = new Float32Array(N_FFT).map((_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N_FFT));
const cos = new Float32Array(BINS * N_FFT), sin = new Float32Array(BINS * N_FFT);
for (let k = 0; k < BINS; k++) for (let n = 0; n < N_FFT; n++) {
  const a = (2 * Math.PI * k * n) / N_FFT; cos[k * N_FFT + n] = Math.cos(a); sin[k * N_FFT + n] = Math.sin(a);
}

/** Whisper-style 80-bin log-mel, laid out [80][T]. */
function logMel(x: Float32Array): { data: Float32Array; T: number } {
  const filters = fb;
  if (!filters) throw new Error('Follower filters unavailable');
  const pad = N_FFT / 2;
  const L = x.length + 2 * pad;
  const p = new Float32Array(L);
  for (let i = 0; i < L; i++) {
    let j = i - pad;
    if (j < 0) j = -j; else if (j >= x.length) j = 2 * x.length - 2 - j;
    p[i] = x[Math.max(0, Math.min(x.length - 1, j))]!;
  }
  let T = Math.floor((L - N_FFT) / HOP); // drops the last frame like Whisper
  T -= T % 2;
  const mel = new Float32Array(80 * T);
  const fr = new Float32Array(N_FFT), pw = new Float32Array(BINS);
  let max = -Infinity;
  for (let t = 0; t < T; t++) {
    for (let n = 0; n < N_FFT; n++) fr[n] = p[t * HOP + n]! * win[n]!;
    for (let k = 0; k < BINS; k++) {
      let re = 0, im = 0; const o = k * N_FFT;
      for (let n = 0; n < N_FFT; n++) { re += fr[n]! * cos[o + n]!; im += fr[n]! * sin[o + n]!; }
      pw[k] = re * re + im * im;
    }
    for (let m = 0; m < 80; m++) {
      let s = 0; const o = m * BINS;
      for (let k = 0; k < BINS; k++) s += filters[o + k]! * pw[k]!;
      const v = Math.log10(Math.max(s, 1e-10));
      mel[m * T + t] = v; if (v > max) max = v;
    }
  }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i]!, max - 8) + 4) / 4;
  return { data: mel, T };
}

type Msg = { type: 'load'; model: ArrayBuffer; fb: number[] } | { type: 'run'; id: number; audio: Float32Array };

self.onmessage = async (e: MessageEvent<Msg>) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') {
      fb = Float32Array.from(msg.fb);
      session = await ort.InferenceSession.create(new Uint8Array(msg.model), { executionProviders: ['wasm'] });
      self.postMessage({ type: 'loaded' });
      return;
    }
    if (!session || !fb) throw new Error('Follower not loaded');
    const { data, T } = logMel(msg.audio);
    if (T < 20) { self.postMessage({ type: 'result', id: msg.id, ids: [] }); return; }
    const out = await session.run({ mel: new ort.Tensor('float32', data, [1, 80, T]) });
    const lo = out["logits"]; const [, F, C] = lo!.dims as number[]; const d = lo!.data as Float32Array;
    const ids: number[] = new Array(F);
    for (let f = 0; f < F!; f++) { let b = 0, bv = -Infinity; for (let c = 0; c < C!; c++) if (d[f * C! + c]! > bv) { bv = d[f * C! + c]!; b = c; } ids[f] = b; }
    self.postMessage({ type: 'result', id: msg.id, ids });
  } catch (err) {
    self.postMessage({ type: 'error', id: (msg as { id?: number | undefined }).id, message: (err as Error).message });
  }
};
