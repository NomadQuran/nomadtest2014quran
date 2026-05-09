import { useState } from 'react';
import { RefreshCw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type Status = 'idle' | 'checking' | 'updating' | 'uptodate';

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
        // No SW yet — just hard reload
        toast.success('Reloading to get the latest version…');
        setTimeout(() => window.location.reload(), 600);
        return;
      }

      let foundUpdate = false;

      await Promise.all(
        registrations.map(async (reg) => {
          await reg.update();
          if (reg.waiting) {
            foundUpdate = true;
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          if (reg.installing) {
            foundUpdate = true;
          }
        })
      );

      if (foundUpdate) {
        setStatus('updating');
        toast.success('New version found — reloading…');
        // Give SW a moment to activate, then reload
        setTimeout(() => window.location.reload(), 1200);
        return;
      }

      setStatus('uptodate');
      toast.success("You're on the latest version");
      setTimeout(() => setStatus('idle'), 2500);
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
