/**
 * Image warming utilities.
 *
 * Avatars (and other small bundled images) are fetched only when the component
 * that references them mounts, so switching to a tab like Friends showed empty
 * circles for a moment before every face popped in. We warm those bitmaps ahead
 * of time — during idle time and as soon as the data that references them
 * arrives — so the browser already has them decoded when React paints.
 */

const inFlight = new Map<string, Promise<void>>();
const done = new Set<string>();

/** Fetch + decode a single image. Repeat calls are free. */
export const preloadImage = (src?: string | null): Promise<void> => {
  if (!src) return Promise.resolve();
  if (done.has(src)) return Promise.resolve();
  const existing = inFlight.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    // Avatars are tiny; keep them out of the way of the main render work.
    (img as HTMLImageElement & { fetchPriority?: string | undefined }).fetchPriority = 'low';
    const finish = () => {
      done.add(src);
      inFlight.delete(src);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') img.decode().then(finish, finish);
      else finish();
    };
    img.onerror = finish;
    img.src = src;
  });

  inFlight.set(src, promise);
  return promise;
};

/** True when the bitmap is already available, so we can skip the fade-in. */
export const isImagePreloaded = (src?: string | null) => !!src && done.has(src);

/** Warm a batch of images without blocking anything. */
export const preloadImages = (sources: Array<string | null | undefined>) => {
  sources.forEach((src) => {
    void preloadImage(src);
  });
};

const idle = (cb: () => void, timeout = 3000) => {
  const ric = (window as unknown as {
    requestIdleCallback?: ((fn: () => void, o?: { timeout: number }) => void) | undefined;
  }).requestIdleCallback;
  if (ric) ric(cb, { timeout });
  else window.setTimeout(cb, Math.min(timeout, 1500));
};

let presetsWarmed = false;

/**
 * Warm the 20 bundled preset avatars once the app is idle. These are the images
 * behind almost every face in Friends, leaderboards and leagues.
 */
export const warmPresetAvatars = () => {
  if (presetsWarmed) return;
  presetsWarmed = true;
  idle(() => {
    void import('@/lib/avatarPresets').then(({ PRESET_AVATARS }) => {
      preloadImages(PRESET_AVATARS.map((p) => p.src));
    });
  });
};
