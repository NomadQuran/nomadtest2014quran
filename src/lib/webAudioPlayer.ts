/**
 * iOS-compatible audio player using Web Audio API.
 * Safari's <audio> element doesn't support OGG, but the Web Audio API
 * can decode OGG Vorbis on Safari 15+. Falls back to HTMLAudioElement
 * on browsers with native OGG support for efficiency.
 */

let audioContext: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;

// Cache decoded buffers to avoid re-fetching
const bufferCache = new Map<string, AudioBuffer>();

// Detect if HTMLAudioElement can play OGG natively
const canPlayOggNatively = (() => {
  try {
    const a = new Audio();
    return !!(a.canPlayType('audio/ogg; codecs="vorbis"') || a.canPlayType('audio/ogg'));
  } catch {
    return false;
  }
})();

function getAudioContext(): AudioContext {
  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

/**
 * Resume AudioContext (required after user gesture on iOS)
 */
export async function ensureAudioContextResumed(): Promise<void> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
}

/**
 * Play an OGG audio URL in a cross-platform way.
 * Returns a promise that resolves true when playback ends.
 */
export async function playAudioUrl(
  url: string,
  options?: {
    onPlay?: () => void;
    onEnded?: () => void;
    onError?: (error: Error) => void;
  }
): Promise<boolean> {
  // Stop any currently playing source
  stopCurrentPlayback();

  // For browsers with native OGG support, use the simpler HTMLAudioElement path
  if (canPlayOggNatively) {
    return playViaHtmlAudio(url, options);
  }

  // Web Audio API path (iOS Safari)
  return playViaWebAudio(url, options);
}

/**
 * Stop any current playback
 */
export function stopCurrentPlayback(): void {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // Already stopped
    }
    currentSource.disconnect();
    currentSource = null;
  }
  // Also stop any HTMLAudioElement playback
  if (activeHtmlAudio) {
    activeHtmlAudio.pause();
    activeHtmlAudio.currentTime = 0;
    activeHtmlAudio = null;
  }
}

let activeHtmlAudio: HTMLAudioElement | null = null;

function playViaHtmlAudio(
  url: string,
  options?: { onPlay?: () => void; onEnded?: () => void; onError?: (error: Error) => void }
): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio();
    activeHtmlAudio = audio;

    audio.oncanplaythrough = () => {
      options?.onPlay?.();
      audio.play().catch((err) => {
        options?.onError?.(err);
        resolve(false);
      });
    };

    audio.onended = () => {
      activeHtmlAudio = null;
      options?.onEnded?.();
      resolve(true);
    };

    audio.onerror = () => {
      activeHtmlAudio = null;
      const err = new Error('Failed to load audio');
      options?.onError?.(err);
      resolve(false);
    };

    audio.src = url;
    audio.load();
  });
}

async function playViaWebAudio(
  url: string,
  options?: { onPlay?: () => void; onEnded?: () => void; onError?: (error: Error) => void }
): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    await ensureAudioContextResumed();

    let buffer = bufferCache.get(url);

    if (!buffer) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      buffer = await ctx.decodeAudioData(arrayBuffer);
      bufferCache.set(url, buffer);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    currentSource = source;

    return new Promise((resolve) => {
      source.onended = () => {
        currentSource = null;
        options?.onEnded?.();
        resolve(true);
      };

      options?.onPlay?.();
      source.start(0);
    });
  } catch (error) {
    console.error('Web Audio playback failed:', error);
    options?.onError?.(error instanceof Error ? error : new Error('Playback failed'));
    return false;
  }
}
