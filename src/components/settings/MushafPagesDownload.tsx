import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { BookOpen, Download, Loader2, Trash2, CheckCircle2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  downloadMushafPages,
  clearMushafPageCache,
  getCachedMushafPageCount,
  estimateMushafTotalBytes,
  formatMushafBytes,
  TOTAL_MUSHAF_PAGES,
  type MushafDownloadProgress,
} from '@/lib/mushafPageCache';

const MushafPagesDownload: React.FC = () => {
  const [cachedPages, setCachedPages] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<MushafDownloadProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    getCachedMushafPageCount().then(setCachedPages).catch(() => {});
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsDownloading(true);
    setProgress({ completed: 0, total: TOTAL_MUSHAF_PAGES, currentPage: 1 });
    try {
      const { failed } = await downloadMushafPages((p) => setProgress(p), controller.signal);
      if (!controller.signal.aborted) {
        toast.success(
          failed > 0
            ? `Mushaf downloaded — ${failed} page${failed === 1 ? '' : 's'} failed, tap again to retry`
            : 'Mushaf downloaded for offline reading',
        );
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        toast.error(err instanceof Error ? err.message : 'Download failed');
      }
    } finally {
      setIsDownloading(false);
      setProgress(null);
      abortRef.current = null;
      refresh();
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
    toast.info('Download paused — your progress is saved');
  };

  const clear = async () => {
    await clearMushafPageCache();
    refresh();
    toast.success('Mushaf pages removed');
  };

  const complete = cachedPages >= TOTAL_MUSHAF_PAGES;
  const pct = progress ? (progress.completed / progress.total) * 100 : (cachedPages / TOTAL_MUSHAF_PAGES) * 100;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-foreground">Mushaf pages</h3>
          <p className="text-sm text-muted-foreground">
            Download all {TOTAL_MUSHAF_PAGES} tajweed mushaf pages (~{formatMushafBytes(estimateMushafTotalBytes())}) so
            swiping between pages is instant and works offline.
          </p>
        </div>
        {complete && !isDownloading && <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {progress
              ? `Downloading page ${progress.currentPage}…`
              : `${cachedPages} of ${TOTAL_MUSHAF_PAGES} pages stored`}
          </span>
          <span>{Math.round(pct)}%</span>
        </div>
        <Progress value={pct} className="h-2" />
      </div>

      <div className="flex gap-2">
        {isDownloading ? (
          <Button variant="outline" className="flex-1" onClick={cancel}>
            <X className="w-4 h-4 mr-2" />
            Pause
          </Button>
        ) : (
          <Button className="flex-1" onClick={start} disabled={complete}>
            {complete ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Downloaded
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                {cachedPages > 0 ? 'Resume download' : 'Download mushaf'}
              </>
            )}
          </Button>
        )}
        {cachedPages > 0 && !isDownloading && (
          <Button variant="outline" size="icon" onClick={clear} aria-label="Remove downloaded mushaf pages">
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
        {isDownloading && <Loader2 className="w-5 h-5 animate-spin text-primary self-center" />}
      </div>
    </div>
  );
};

export default MushafPagesDownload;
