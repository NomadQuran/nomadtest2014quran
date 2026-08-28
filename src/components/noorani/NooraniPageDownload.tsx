import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookMarked, CheckCircle2, Download, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  clearQaidaPageCache,
  downloadQaidaPages,
  estimateQaidaTotalBytes,
  getCachedQaidaPageCount,
  TOTAL_QAIDA_PAGES,
  type QaidaDownloadProgress,
} from "@/lib/nooraniPageCache";
import { formatMushafBytes } from "@/lib/mushafPageCache";

/** Downloads the whole printed Qa'idah so the course works offline. */
export function NooraniPageDownload() {
  const [cached, setCached] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<QaidaDownloadProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    getCachedQaidaPageCount().then(setCached).catch(() => {});
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setProgress({ completed: 0, total: TOTAL_QAIDA_PAGES, currentPage: 1 });
    try {
      const { failed } = await downloadQaidaPages((p) => setProgress(p), controller.signal);
      if (!controller.signal.aborted) {
        toast.success(
          failed > 0
            ? `Book downloaded — ${failed} page${failed === 1 ? "" : "s"} failed, tap again to retry`
            : "Qa'idah book available offline",
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setBusy(false);
      setProgress(null);
      refresh();
    }
  };

  const complete = cached >= TOTAL_QAIDA_PAGES;
  const pct = progress ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <Card className="card-frosted border-border/40 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 shrink-0">
            <BookMarked className="w-4 h-4 text-primary" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              Offline book pages
              {complete && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {cached} / {TOTAL_QAIDA_PAGES} pages · ~{formatMushafBytes(estimateQaidaTotalBytes())}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {busy ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full"
              onClick={() => abortRef.current?.abort()}
            >
              <X className="w-4 h-4" />
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-full border-border/40 bg-background/30 text-xs"
                onClick={start}
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                {complete ? "Refresh" : "Download"}
              </Button>
              {cached > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full text-muted-foreground"
                  onClick={async () => {
                    await clearQaidaPageCache();
                    refresh();
                    toast.info("Offline pages removed");
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {busy && progress && (
        <div className="space-y-1.5">
          <Progress value={pct} className="h-1.5" />
          <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" />
            Page {progress.currentPage} · {progress.completed} / {progress.total}
          </p>
        </div>
      )}
    </Card>
  );
}
