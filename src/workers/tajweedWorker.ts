/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web';
import { analyzeMadds, ctcAlign, greedyDecode, logSoftmax, toModelText, type Vocab } from '@/lib/tajweed/ctcAlign';

ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
ort.env.wasm.numThreads = 1;

let session: ort.InferenceSession | null = null;
let vocab: Vocab | null = null;
let inv = new Map<number, string>();

type Msg =
  | { type: 'load'; model: ArrayBuffer; vocab: Vocab }
  | { type: 'run'; id: number; audio: Float32Array; expected: string; words: string[] };

self.onmessage = async (e: MessageEvent<Msg>) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') {
      vocab = msg.vocab;
      inv = new Map(Object.entries(vocab).map(([c, i]) => [i, c]));
      session = await ort.InferenceSession.create(new Uint8Array(msg.model), { executionProviders: ['wasm'] });
      self.postMessage({ type: 'loaded' });
      return;
    }
    if (!session || !vocab) throw new Error('Model not loaded');
    const x = msg.audio;
    let mean = 0; for (let i = 0; i < x.length; i++) mean += x[i]!; mean /= x.length;
    let v = 0; for (let i = 0; i < x.length; i++) v += (x[i]! - mean) ** 2; v /= x.length;
    const sd = Math.sqrt(v + 1e-7);
    const norm = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) norm[i] = (x[i]! - mean) / sd;
    const t0 = performance.now();
    const out = await session.run({ [session.inputNames[0]!]: new ort.Tensor('float32', norm, [1, norm.length]) });
    const logits = out[session.outputNames[0]!];
    const [, T, C] = logits!.dims as number[];
    const data = logits!.data as Float32Array;
    const ids = new Int32Array(T!);
    for (let t = 0; t < T!; t++) {
      let best = 0, bv = -Infinity;
      for (let c = 0; c < C!; c++) if (data[t * C! + c]! > bv) { bv = data[t * C! + c]!; best = c; }
      ids[t] = best;
    }
    const transcript = greedyDecode(ids, inv);
    const text = toModelText(msg.expected, vocab);
    const tokens = text.split('').map((c) => vocab![c]!);
    const spans = ctcAlign(logSoftmax(data, C!), C!, tokens);
    const madds = analyzeMadds(text, spans, msg.words);
    self.postMessage({ type: 'result', id: msg.id, transcript, madds, ms: performance.now() - t0 });
  } catch (err) {
    self.postMessage({ type: 'error', id: (msg as { id?: number | undefined }).id, message: (err as Error).message });
  }
};
