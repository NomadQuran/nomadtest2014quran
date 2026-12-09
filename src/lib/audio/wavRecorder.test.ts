// @ts-ignore -- Tests run with Bun.
import { expect, test } from 'bun:test';
import { WavRecorder } from './wavRecorder';

test('Cancelling while microphone permission is pending stops a late-granted stream', async () => {
  const originalContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let grant: ((stream: MediaStream) => void) | undefined;
  let trackStops = 0, contextCloses = 0;
  const stream = { getTracks: () => [{ stop: () => trackStops++ }] } as unknown as MediaStream;
  class Context {
    sampleRate = 48000;
    close() { contextCloses++; return Promise.resolve(); }
    resume() { return Promise.resolve(); }
  }
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    mediaDevices: { getUserMedia: () => new Promise<MediaStream>(resolve => { grant = resolve; }) },
  } });
  try {
    const recorder = new WavRecorder(4);
    const starting = recorder.start();
    recorder.cancel();
    if (!grant) throw new Error('Microphone was not requested');
    grant(stream);
    await starting;
    expect(trackStops).toBe(1);
    expect(contextCloses).toBe(1);
    expect(recorder.recording).toBe(false);
    expect(recorder.sampleClock).toBe(0);
  } finally {
    if (originalContext) Object.defineProperty(globalThis, 'AudioContext', originalContext);
    else Reflect.deleteProperty(globalThis, 'AudioContext');
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});