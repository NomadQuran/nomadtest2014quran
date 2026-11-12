/**
 * On-device Tajweed check. Downloads the Quran speech model once from Cloudflare
 * storage, keeps it in Cache Storage, and runs it in a worker — no server, no fees.
 */
import { getExpectedAyah } from '@/lib/ai/recitationCheck';
import { scoreRecitation, type RecitationReportData } from '@/lib/tajweed/recitationScore';
import type { PhonemizedAyah } from '@/lib/tajweed/phonemizer';
import type { MaddFinding, Vocab } from './ctcAlign';

const BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/models/tajweed/v1';
const MODEL_URL = `${BASE}/model.onnx`;
const VOCAB_URL = `${BASE}/vocab.json`;
const CACHE = 'tajweed-model-v1';
export const MODEL_SIZE_MB = 240;

export async function isModelDownloaded(): Promise<boolean> {
  if (!('caches' in window)) return false;
  const c = await caches.open(CACHE);
  return !!(await c.match(MODEL_URL));
}

async function fetchModel(onProgress?: (p: number) => void): Promise<ArrayBuffer> {
  const cache = 'caches' in window ? await caches.open(CACHE) : null;
  const hit = await cache?.match(MODEL_URL);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(MODEL_URL);
  if (!res.ok || !res.body) throw new Error('Could not download the Tajweed model.');
  const total = Number(res.headers.get('content-length')) || MODEL_SIZE_MB * 1e6;
  const reader = res.body.getReader();
  const buf = new Uint8Array(total);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf.set(value, got);
    got += value.length;
    onProgress?.(got / total);
  }
  const data = buf.slice(0, got).buffer;
  await cache?.put(MODEL_URL, new Response(data.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => undefined);
  return data;
}

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: RunResult) => void; reject: (e: Error) => void }>();

interface RunResult { transcript: string; madds: MaddFinding[]; ms: number }

export function loadTajweedModel(onProgress?: (p: number) => void): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    const [model, vocab] = await Promise.all([
      fetchModel(onProgress),
      fetch(VOCAB_URL).then((r) => r.json() as Promise<Vocab>),
    ]);
    worker = new Worker(new URL('../../workers/tajweedWorker.ts', import.meta.url), { type: 'module' });
    await new Promise<void>((resolve, reject) => {
      worker!.onmessage = (e) => {
        const d = e.data;
        if (d.type === 'loaded') resolve();
        else if (d.type === 'error' && d.id == null) reject(new Error(d.message));
        else if (d.type === 'result') { pending.get(d.id)?.resolve(d); pending.delete(d.id); }
        else if (d.type === 'error') { pending.get(d.id)?.reject(new Error(d.message)); pending.delete(d.id); }
      };
      worker!.postMessage({ type: 'load', model, vocab }, [model]);
    });
  })().catch((e) => { ready = null; worker?.terminate(); worker = null; throw e; });
  return ready;
}

/** Decode any audio blob to 16 kHz mono samples. */
async function to16k(blob: Blob): Promise<Float32Array> {
  const buf = await blob.arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const decoded = await ctx.decodeAudioData(buf);
  void ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

export interface OnDeviceResult {
  report: RecitationReportData;
  expected: PhonemizedAyah;
  madds: MaddFinding[];
}

export async function checkOnDevice(surah: number, ayah: number, audio: Blob, onProgress?: (p: number) => void): Promise<OnDeviceResult> {
  const expected = await getExpectedAyah(surah, ayah);
  if (!expected) throw new Error('Could not load the verse text for comparison.');
  await loadTajweedModel(onProgress);
  const samples = await to16k(audio);
  const words = expected.words.map((w) => w.text);
  const id = ++seq;
  const result = await new Promise<RunResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker!.postMessage({ type: 'run', id, audio: samples, expected: words.join(' '), words }, [samples.buffer]);
  });
  return { report: scoreRecitation(expected, result.transcript), expected, madds: result.madds };
}
