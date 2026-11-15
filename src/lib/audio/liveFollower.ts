/**
 * Pass 1 of the two-pass recitation system: live following with a small
 * (~12 MB) on-device Quran phoneme model. It reads audio from the same
 * recorder that saves the take, so the microphone is never opened twice.
 * Tajweed grading (pass 2) runs only after the recording stops.
 */
import type { WavRecorder } from './wavRecorder';
import { advance, collapseIds, textToTokens } from './followAlign';

const BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/models/follower/v1';
const MODEL_URL = `${BASE}/model.onnx`;
const FB_URL = `${BASE}/mel80.json`;
const CACHE = 'follower-model-v1';
export const FOLLOWER_SIZE_MB = 12;
const WINDOW_S = 2.5;
const STEP_MS = 250;

async function cached(url: string): Promise<Response> {
  const c = 'caches' in self ? await caches.open(CACHE) : null;
  const hit = await c?.match(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not download the follower model.');
  await c?.put(url, res.clone()).catch(() => undefined);
  return res;
}

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, (ids: number[]) => void>();

export function loadFollower(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    const [model, fb] = await Promise.all([
      cached(MODEL_URL).then((r) => r.arrayBuffer()),
      cached(FB_URL).then((r) => r.json() as Promise<number[]>),
    ]);
    worker = new Worker(new URL('../../workers/followerWorker.ts', import.meta.url), { type: 'module' });
    await new Promise<void>((resolve, reject) => {
      worker!.onmessage = (e) => {
        const d = e.data;
        if (d.type === 'loaded') resolve();
        else if (d.type === 'result') { pending.get(d.id)?.(d.ids); pending.delete(d.id); }
        else if (d.type === 'error') {
          if (d.id == null) reject(new Error(d.message));
          else { pending.get(d.id)?.([]); pending.delete(d.id); }
        }
      };
      worker!.postMessage({ type: 'load', model, fb }, [model]);
    });
  })().catch((e) => { ready = null; worker?.terminate(); worker = null; throw e; });
  return ready;
}

function run(audio: Float32Array): Promise<number[]> {
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    worker!.postMessage({ type: 'run', id, audio }, [audio.buffer]);
  });
}

function to16k(x: Float32Array, rate: number): Float32Array {
  if (rate === 16000) return x.slice();
  const ratio = rate / 16000;
  const out = new Float32Array(Math.floor(x.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Box average over the source span = cheap anti-alias.
    const a = Math.floor(i * ratio), b = Math.min(x.length, Math.floor((i + 1) * ratio));
    let s = 0; for (let j = a; j < b; j++) s += x[j];
    out[i] = s / Math.max(1, b - a);
  }
  return out;
}

export interface LiveFollower { stop(): void }

/** Starts live following. `onProgress(n)` reports words reached (0..targetWords.length). */
export function startLiveFollow(
  targetWords: string[],
  recorder: WavRecorder,
  onProgress: (n: number) => void,
): LiveFollower {
  const { tokens, wordOf } = textToTokens(targetWords);
  let active = true;
  let pos = 0;
  let timer: number | undefined;

  const tick = async () => {
    if (!active) return;
    try {
      const { samples, sampleRate } = recorder.getRecentSamples(WINDOW_S);
      if (samples.length > sampleRate * 0.5) {
        const ids = await run(to16k(samples, sampleRate));
        if (!active) return;
        const n = advance(collapseIds(ids), tokens, wordOf, pos);
        if (n > pos) { pos = n; onProgress(n); }
      }
    } catch { /* skip this step */ }
    if (active && pos < targetWords.length) timer = window.setTimeout(tick, STEP_MS);
  };

  void loadFollower().then(() => { if (active) void tick(); }).catch(() => undefined);
  return {
    stop() { active = false; if (timer) window.clearTimeout(timer); },
  };
}
