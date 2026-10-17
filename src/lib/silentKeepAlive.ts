/**
 * Inaudible Web Audio loop that keeps the phone's audio session active
 * during recite-along pauses, so the next ayah can start without a new tap.
 * Call unlockKeepAlive() inside a user gesture first.
 */
let ctx: AudioContext | null = null;
let src: AudioBufferSourceNode | null = null;

export function unlockKeepAlive() {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* unsupported */ }
}

export function startKeepAlive() {
  if (!ctx || src) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Tiny non-zero noise so the OS doesn't treat the stream as silent.
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * 1e-5;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.connect(ctx.destination);
    s.start();
    src = s;
  } catch { /* ignore */ }
}

export function stopKeepAlive() {
  try { src?.stop(); src?.disconnect(); } catch { /* ignore */ }
  src = null;
}
