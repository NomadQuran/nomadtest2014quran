import { useState } from 'react';
import { RefreshCw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type Status = 'idle' | 'checking' | 'updating' | 'uptodate';

// Wait for a service worker to reach the "installed" state.
const waitForInstalled = (sw: ServiceWorker) =>
  new Promise<void>((resolve) => {
    if (sw.state === 'installed' || sw.state === 'activated') return resolve();
    const onState = () => {
      if (sw.state === 'installed' || sw.state === 'activated') {
        sw.removeEventListener('statechange', onState);
        resolve();
      }
    };
    sw.addEventListener('statechange', onState);
  });

export const AppUpdateChecker = () => {
  const [status, setStatus] = useState<Status>('idle');

  const checkForUpdates = async () => {
    setStatus('checking');
    try {
      if (!('serviceWorker' in navigator)) {
        toast.error('Updates not supported on this browser');
        setStatus('idle');
        return;
      }

      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length === 0) {
        // No SW yet — just hard reload to pick up latest assets
        toast.success('Reloading to get the latest version…');
        setTimeout(() => window.location.reload(), 600);
        return;
      }

      // Reload as soon as the new SW takes control. Set up the listener
      // BEFORE we tell the waiting worker to skip waiting so we don't miss
      // the controllerchange event.
      let reloaded = false;
      const onControllerChange = () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

      let foundUpdate = false;

      for (const reg of registrations) {
        // Force a fresh check against the network for sw.js
        await reg.update().catch(() => {});

        // If a worker is currently installing, wait for it to finish so we
        // can tell it to skip waiting.
        if (reg.installing) {
          foundUpdate = true;
          await waitForInstalled(reg.installing);
        }

        if (reg.waiting) {
          foundUpdate = true;
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }

      if (foundUpdate) {
        setStatus('updating');
        toast.success('New version found — reloading…');
        // Safety net in case controllerchange never fires (rare on iOS PWA).
        setTimeout(() => {
          if (!reloaded) {
            reloaded = true;
            window.location.reload();
          }
        }, 4000);
        return;
      }

      // No waiting/installing SW found via the registration API. On Samsung
      // Internet / Android WebAPKs, sw.js is often served from HTTP cache so
      // reg.update() never sees the new build. Force a cache-busting fetch of
      // sw.js + clear all Cache Storage entries for HTML, then hard reload.
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);

      setStatus('updating');
      toast.success('Forcing a refresh…');

      try {
        // Bust HTTP cache for the SW script itself
        await fetch('/sw.js', { cache: 'reload' }).catch(() => {});
        await fetch('/service-worker.js', { cache: 'reload' }).catch(() => {});
        // Re-trigger update with the freshly fetched sw.js
        for (const reg of registrations) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            foundUpdate = true;
          }
        }
        // Drop cached HTML shells so the next navigation is network-fresh
        if ('caches' in window) {
          const names = await caches.keys();
          await Promise.all(
            names
              .filter((n) => /html|pages|navigation|workbox-precache/i.test(n))
              .map((n) => caches.delete(n)),
          );
        }
      } catch (e) {
        console.warn('[AppUpdateChecker] cache bust failed', e);
      }

      // Hard reload — bypasses bfcache on most browsers
      setTimeout(() => {
        if (!reloaded) {
          reloaded = true;
          window.location.replace(window.location.pathname + '?_u=' + Date.now());
        }
      }, 600);
    } catch (err) {
      console.error('[AppUpdateChecker] failed', err);
      toast.error('Could not check for updates');
      setStatus('idle');
    }
  };

  const isBusy = status === 'checking' || status === 'updating';

  return (
    <div className="bg-card rounded-2xl p-5 border border-border">
      <div className="flex items-start gap-3 mb-3">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
          {status === 'uptodate' ? (
            <CheckCircle2 className="w-5 h-5 text-primary" />
          ) : (
            <RefreshCw
              className={`w-5 h-5 text-primary ${isBusy ? 'animate-spin' : ''}`}
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium">App Updates</p>
          <p className="text-sm text-muted-foreground">
            Check for the latest version of Nomad Quran
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        className="w-full"
        onClick={checkForUpdates}
        disabled={isBusy}
      >
        {status === 'checking' && 'Checking…'}
        {status === 'updating' && 'Updating…'}
        {status === 'uptodate' && 'Up to date'}
        {status === 'idle' && 'Check for updates'}
      </Button>
    </div>
  );
};

export default AppUpdateChecker;
