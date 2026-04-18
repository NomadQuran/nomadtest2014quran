/**
 * Screen Wake Lock helper.
 *
 * Holds a `navigator.wakeLock.request('screen')` while range playback is
 * active so Android browsers don't aggressively throttle the tab. The lock
 * is automatically released by the OS when the tab becomes hidden — we
 * re-acquire on `visibilitychange` so playback continues smoothly.
 *
 * No-op on browsers without Wake Lock API support (e.g. iOS Safari).
 */

type WakeLockSentinel = any;

let sentinel: WakeLockSentinel | null = null;
let visibilityHandler: (() => void) | null = null;
let wantActive = false;

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export function isWakeLockHeld(): boolean {
  return sentinel !== null && !sentinel.released;
}

async function acquire(): Promise<void> {
  if (!isWakeLockSupported()) return;
  try {
    sentinel = await (navigator as any).wakeLock.request('screen');
    sentinel.addEventListener?.('release', () => {
      sentinel = null;
    });
  } catch {
    // Permission denied / page not visible — silently ignore.
    sentinel = null;
  }
}

export async function requestWakeLock(): Promise<void> {
  wantActive = true;
  await acquire();

  if (!visibilityHandler) {
    visibilityHandler = () => {
      if (
        wantActive &&
        document.visibilityState === 'visible' &&
        (sentinel === null || sentinel.released)
      ) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);
  }
}

export async function releaseWakeLock(): Promise<void> {
  wantActive = false;
  if (sentinel) {
    try {
      await sentinel.release();
    } catch {}
    sentinel = null;
  }
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
}
