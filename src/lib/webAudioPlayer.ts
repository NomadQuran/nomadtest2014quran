/**
 * iOS-compatible audio player using Web Audio API.
 * Safari's <audio> element doesn't support OGG, but the Web Audio API
 * can decode OGG Vorbis on Safari 15+. Falls back to HTMLAudioElement
 * on browsers with native OGG support for efficiency.
 *
 * IMPORTANT (iOS): The AudioContext must be resumed (or the Audio element
 * created) synchronously inside a user-gesture handler. Any async break
 * (await, fetch, etc.) before that call causes iOS Safari to silently
 * block playback.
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
 * Resume AudioContext (required after user gesture on iOS).
 * Returns the context so callers can chain.
 */
export async function ensureAudioContextResumed(): Promise<void> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
}

/**
 * SYNCHRONOUSLY kick-start the AudioContext resume and, for the native
 * HTMLAudio path, pre-create an Audio element. Call this at the very top
 * of any click/tap handler BEFORE any `await`.  The returned object
 * carries the pre-created resources so the async path can reuse them.
 */
export function preparePlayback(): { preAudio: HTMLAudioElement | null } {
  // Touch the AudioContext synchronously so iOS counts it as user-initiated
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    // We intentionally do NOT await here — just kick off the resume
    ctx.resume();
  }

  // For browsers with native OGG support, pre-create the Audio element
  // while we're still inside the synchronous gesture frame.
  if (canPlayOggNatively) {
    const audio = new Audio();
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    return { preAudio: audio };
  }

  return { preAudio: null };
}

/**
 * Play an OGG audio URL in a cross-platform way.
 * Returns a promise that resolves true when playback ends.
 *
 * Pass a `prepared` object from `preparePlayback()` to reuse
 * resources created inside the gesture frame.
 */
export async function playAudioUrl(
  url: string,
  options?: {
    onPlay?: (() => void) | undefined;
    onEnded?: (() => void) | undefined;
    onError?: ((error: Error) => void) | undefined;
    prepared?: { preAudio: HTMLAudioElement | null } | undefined;
  }
): Promise<boolean> {
  // Stop any currently playing source
  stopCurrentPlayback();

  const preAudio = options?.prepared?.preAudio ?? null;

  // For browsers with native OGG support, use the simpler HTMLAudioElement path
  if (canPlayOggNatively) {
    return playViaHtmlAudio(url, options, preAudio);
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
  options?: { onPlay?: (() => void) | undefined; onEnded?: (() => void) | undefined; onError?: ((error: Error) => void) | undefined },
  preCreatedAudio?: HTMLAudioElement | null,
): Promise<boolean> {
  return new Promise((resolve) => {
    // Re-use the pre-created audio element when available (iOS gesture compat)
    const audio = preCreatedAudio ?? new Audio();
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
  options?: { onPlay?: (() => void) | undefined; onEnded?: (() => void) | undefined; onError?: ((error: Error) => void) | undefined }
): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    // Ensure resumed (may already be from preparePlayback, but just in case)
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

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
