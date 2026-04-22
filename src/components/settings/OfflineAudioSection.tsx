import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Headphones, Download, Loader2, Trash2, AlertTriangle, CheckCircle2, X, ListMusic } from 'lucide-react';
import { toast } from 'sonner';
import {
  downloadReciterAudio,
  getDownloadedSurahCount,
  clearAllAudioCache,
  estimateReciterTotalBytes,
  formatBytes,
  isIOSSafari,
  isServiceWorkerActive,
  waitForServiceWorker,
  TOTAL_AYAHS,
  startAutoCacheReconciliation,
  type DownloadProgress,
} from '@/lib/audioOfflineCache';
import PerSurahAudioDownload from './PerSurahAudioDownload';
import { useQuran } from '@/context/QuranContext';

const TOTAL_SURAHS = 114;

const OfflineAudioSection: React.FC = () => {
  const { selectedReciter } = useQuran();
  const reciterId = selectedReciter.id;
  const reciterName = selectedReciter.name;

  const [downloadedSurahs, setDownloadedSurahs] = useState<number>(() =>
    getDownloadedSurahCount(reciterId)
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    setDownloadedSurahs(getDownloadedSurahCount(reciterId));
  }, [reciterId]);

  // Refresh count whenever the active reciter changes
  useEffect(() => {
    refresh();
  }, [reciterId, refresh]);

  useEffect(() => {
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    // Live update when streamed audio gets reconciled into a downloaded surah
    const unsubscribe = startAutoCacheReconciliation(refresh);
    return () => {
      window.removeEventListener('focus', onFocus);
      unsubscribe();
    };
  }, [refresh]);

  const totalBytes = estimateReciterTotalBytes();
  const sizeLabel = formatBytes(totalBytes);
  const swActive = isServiceWorkerActive();

  const handleStart = async () => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download');
      return;
    }
    if (!swActive) {
      const ok = await waitForServiceWorker();
      if (!ok) {
        toast.error('Offline audio is still warming up. Please try again in a moment.');
        return;
      }
    }
    setShowWarning(true);
  };

  const handleConfirmDownload = async () => {
    setShowWarning(false);
    setIsDownloading(true);
    setProgress({
      currentSurah: 0,
      surahsCompleted: downloadedSurahs,
      totalSurahs: TOTAL_SURAHS,
      ayahsCompleted: 0,
      totalAyahs: TOTAL_AYAHS,
      failedAyahs: 0,
    });

    abortRef.current = new AbortController();

    try {
      const result = await downloadReciterAudio(
        reciterId,
        (p) => setProgress(p),
        abortRef.current.signal
      );
      refresh();
      if (result.success) {
        toast.success(`${reciterName} audio downloaded — full Quran available offline.`);
      } else if (abortRef.current?.signal.aborted) {
        toast.info('Download cancelled. Progress saved — resume anytime.');
      } else {
        toast.warning(`Download finished with ${result.failed} failed ayahs.`);
      }
    } catch (err) {
      console.error('Audio download error:', err);
      toast.error('Download failed. Check your connection and try again.');
    } finally {
      setIsDownloading(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleClear = async () => {
    if (!confirm('Delete all downloaded audio (all reciters)? This cannot be undone.')) return;
    await clearAllAudioCache();
    refresh();
    setProgress(null);
    toast.success('Offline audio cleared');
  };

  const isComplete = downloadedSurahs >= TOTAL_SURAHS;
  const ayahPct = progress
    ? Math.round((progress.ayahsCompleted / progress.totalAyahs) * 100)
    : 0;

  return (
    <div className="space-y-4 mt-6 pt-6 border-t border-border">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
          <Headphones className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">Offline Audio · {reciterName}</p>
          <p className="text-sm text-muted-foreground">
            {isComplete
              ? 'Full Quran downloaded'
              : `${downloadedSurahs}/${TOTAL_SURAHS} surahs · ~${sizeLabel} total`}
          </p>
        </div>
        {isComplete && <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />}
      </div>

      <p className="text-xs text-muted-foreground">
        Downloads apply to the currently selected reciter. Switch reciters in the
        section above to download a different one.
      </p>

      {/* iOS Safari warning */}
      {isIOSSafari() && (
        <div className="flex gap-2 p-3 bg-muted/50 border border-border rounded-xl">
          <AlertTriangle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">iOS Safari</span> caps offline storage
            at ~1 GB per site. For best results, add Nomad Quran to your Home Screen first
            (Share → Add to Home Screen).
          </p>
        </div>
      )}

      {/* Confirm dialog (inline) */}
      {showWarning && !isDownloading && (
        <div className="p-4 bg-card border border-border rounded-xl space-y-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">This will download ~{sizeLabel} of audio.</p>
              <p className="text-muted-foreground text-xs mt-1">
                {TOTAL_AYAHS.toLocaleString()} ayah files. Stay on this page;
                you can cancel and resume later.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" onClick={handleConfirmDownload}>
              Start download
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowWarning(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Progress */}
      {isDownloading && progress && (
        <div className="bg-primary/5 rounded-xl p-4 border border-primary/20 space-y-2">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm font-medium flex-1">
              Surah {progress.currentSurah}/{TOTAL_SURAHS} · {progress.ayahsCompleted.toLocaleString()}/{progress.totalAyahs.toLocaleString()} ayahs
            </span>
            <button
              onClick={handleCancel}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Cancel download"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <Progress value={ayahPct} className="h-2" />
          <p className="text-xs text-muted-foreground">
            Keep this page open. {progress.failedAyahs > 0 && `${progress.failedAyahs} failed (will retry on next run)`}
          </p>
        </div>
      )}

      {/* Actions */}
      {!isDownloading && !showWarning && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={handleStart}
              disabled={!navigator.onLine || isComplete}
              variant={isComplete ? 'outline' : 'default'}
            >
              <Download className="w-4 h-4 mr-2" />
              {isComplete ? 'Downloaded' : downloadedSurahs > 0 ? 'Resume download' : `Download all (~${sizeLabel})`}
            </Button>
            {downloadedSurahs > 0 && (
              <Button
                variant="outline"
                size="icon"
                onClick={handleClear}
                className="text-destructive hover:text-destructive"
                aria-label="Clear offline audio"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setPickerOpen(true)}
          >
            <ListMusic className="w-4 h-4 mr-2" />
            Choose individual surahs
          </Button>
        </div>
      )}

      <PerSurahAudioDownload
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onChange={refresh}
      />
    </div>
  );
};

export default OfflineAudioSection;
