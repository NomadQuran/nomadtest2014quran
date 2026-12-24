/**
 * Pass 1 of the two-pass recitation system: live following with a small
 * (~12 MB) on-device Quran phoneme model. It reads audio from the same
 * recorder that saves the take, so the microphone is never opened twice.
 * Tajweed grading (pass 2) runs only after the recording stops.
 */
import type { WavRecorder } from './wavRecorder';
import { advance, collapseIds, textToTokens, confirmFrameWords, followerWordTokens } from './followAlign';

const BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/models/follower/v1';
const MODEL_URL = `${BASE}/model.onnx`;
const FB_URL = `${BASE}/mel80.json`;
const CACHE = 'follower-model-v1';
export const FOLLOWER_SIZE_MB = 12;
// Keep elongated Quranic words in one recognition window through their ending.
const WINDOW_S = 4;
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
const pending = new Map<number, { resolve: (ids: number[]) => void; reject: (error: Error) => void }>();

export function loadFollower(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    const [model, fb] = await Promise.all([
      cached(MODEL_URL).then((r) => r.arrayBuffer()),
      cached(FB_URL).then((r) => r.json() as Promise<number[]>),
    ]);
    worker = new Worker(new URL('../../workers/followerWorker.ts', import.meta.url), { type: 'module' });
    await new Promise<void>((resolve, reject) => {
      const instance = worker;
      if (!instance) { reject(new Error('Follower unavailable')); return; }
      instance.onerror = () => {
        const error = new Error('Word recognition stopped. Please retry Recite.');
        for (const request of pending.values()) request.reject(error);
        pending.clear(); ready = null;
        instance.terminate(); if (worker === instance) worker = null;
        reject(error);
      };
      instance.onmessage = (e) => {
        const d = e.data;
        if (d.type === 'loaded') resolve();
        else if (d.type === 'result') { pending.get(d.id)?.resolve(d.ids); pending.delete(d.id); }
        else if (d.type === 'error') {
          if (d.id == null) reject(new Error(d.message));
          else { pending.get(d.id)?.reject(new Error(d.message)); pending.delete(d.id); }
        }
      };
      instance.postMessage({ type: 'load', model, fb }, [model]);
    });
  })().catch((e) => { ready = null; worker?.terminate(); worker = null; throw e; });
  return ready;
}

function run(audio: Float32Array): Promise<number[]> {
  return new Promise((resolve, reject) => {
    if (!worker) { reject(new Error('Word recognition unavailable. Please retry Recite.')); return; }
    const id = ++seq;
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: 'run', id, audio }, [audio.buffer]);
  });
}

function to16k(x: Float32Array, rate: number): Float32Array {
  if (rate === 16000) return x.slice();
  const ratio = rate / 16000;
  const out = new Float32Array(Math.floor(x.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Box average over the source span = cheap anti-alias.
    const a = Math.floor(i * ratio), b = Math.min(x.length, Math.floor((i + 1) * ratio));
    let s = 0; for (let j = a; j < b; j++) s += x[j]!;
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
  options?: { confirmedOnly?: boolean | undefined; onError?: ((error: Error) => void) | undefined },
): LiveFollower {
  const { tokens, wordOf } = textToTokens(targetWords);
  let active = true;
  let pos = 0;
  let timer: number | undefined;
  let consumedClock = recorder.sampleClock;
  const wordTokens = targetWords.map(followerWordTokens);

  const tick = async () => {
    if (!active) return;
    try {
      const { samples, sampleRate } = recorder.getRecentSamples(WINDOW_S);
      const clock = recorder.sampleClock;
      if (samples.length > sampleRate * 0.5) {
        const ids = await run(to16k(samples, sampleRate));
        if (!active) return;
        let n: number;
        if (options?.confirmedOnly) {
          const windowStart = clock - samples.length;
          const startFrame = Math.min(ids.length, Math.max(0, Math.ceil((consumedClock - windowStart) / samples.length * ids.length)));
          const confirmed = confirmFrameWords(ids, wordTokens, pos, startFrame);
          n = confirmed.position;
          if (n > pos) consumedClock = windowStart + confirmed.consumedFrame / ids.length * samples.length;
        } else n = advance(collapseIds(ids), tokens, wordOf, pos);
        if (n > pos) { pos = n; onProgress(n); }
      }
    } catch (error) {
      if (active) { active = false; options?.onError?.(error instanceof Error ? error : new Error('Word recognition stopped. Please retry Recite.')); }
    }
    if (active && pos < targetWords.length) timer = window.setTimeout(tick, STEP_MS);
  };

  void loadFollower().then(() => { if (active) void tick(); }).catch(error => { if (active) options?.onError?.(error); });
  return {
    stop() { active = false; if (timer) window.clearTimeout(timer); },
  };
}
