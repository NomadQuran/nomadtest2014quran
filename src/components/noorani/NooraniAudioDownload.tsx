import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Download, Headphones, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  clearNooraniAudioCache,
  downloadNooraniAudio,
  estimateNooraniAudioBytes,
  getCachedNooraniClipCount,
  totalNooraniClips,
  type NooraniAudioProgress,
} from "@/lib/nooraniAudioCache";
import { formatMushafBytes } from "@/lib/mushafPageCache";
import { Card } from "@/components/ui/card";

/** Downloads every Qa'idah recitation clip for offline study. */
export function NooraniAudioDownload() {
  const total = totalNooraniClips();
  const [cached, setCached] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<NooraniAudioProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    getCachedNooraniClipCount().then(setCached).catch(() => {});
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setProgress({ completed: 0, total });
    try {
      const { failed } = await downloadNooraniAudio((p) => setProgress(p), controller.signal);
      if (!controller.signal.aborted) {
        toast.success(
          failed > 0
            ? `Audio downloaded — ${failed} clip${failed === 1 ? "" : "s"} failed, tap again to retry`
            : "Qa'idah audio available offline",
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

  const complete = cached >= total && total > 0;
  const pct = progress ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <Card className="card-frosted border-border/40 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 shrink-0">
            <Headphones className="w-4 h-4 text-primary" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              Offline Qa&apos;idah audio
              {complete && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {cached} / {total} lesson tracks · ~{formatMushafBytes(estimateNooraniAudioBytes())}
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
                    await clearNooraniAudioCache();
                    refresh();
                    toast.info("Offline audio removed");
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
              {progress.completed} / {progress.total} tracks
            </p>
        </div>
      )}
    </Card>
  );
}
