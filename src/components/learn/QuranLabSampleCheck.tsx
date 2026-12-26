import { useEffect, useState } from "react";
import {
  runSampleClipCheck,
  type SampleClipCheckResult,
} from "@/lib/tajweed/quranlabClient";

/**
 * Development-only self-test activated by `?quranlab-sample`.
 * Plays model.sampleClips[0] on the CPU engine and prints the final text and
 * client.diagnose() payload to both the page and the console.
 */
export default function QuranLabSampleCheck() {
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<SampleClipCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("quranlab-sample")) return;
    setActive(true);
    let cancelled = false;
    void runSampleClipCheck((p) => {
      if (!cancelled) setProgress(p);
    })
      .then((res) => {
        if (cancelled) return;
        setProgress(null);
        setResult(res);
        console.info("[quranlab-sample]", res);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setProgress(null);
        setError(msg);
        console.error("[quranlab-sample]", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!import.meta.env.DEV || !active) return null;

  return (
    <div
      id="quranlab-sample-panel"
      className="fixed bottom-4 right-4 z-50 max-w-md rounded-xl border border-border bg-background/95 p-4 text-xs shadow-xl space-y-2"
    >
      <div className="font-semibold text-foreground">
        Quran Lab sample clip check
      </div>
      {error ? (
        <p id="quranlab-sample-error" className="text-red-400 break-words">
          {error}
        </p>
      ) : result ? (
        <div className="space-y-1.5">
          <p className="text-muted-foreground">
            Clip: <span className="text-foreground">{result.clipName}</span>{" "}
            (model {result.modelVersion})
          </p>
          <p
            id="quranlab-sample-text"
            className="font-mono text-foreground break-words"
          >
            {result.finalText}
          </p>
          <pre
            id="quranlab-sample-diagnosis"
            className="max-h-48 overflow-auto rounded bg-muted p-2 text-[10px] text-foreground"
          >
            {JSON.stringify(result.diagnosis, null, 2)}
          </pre>
        </div>
      ) : (
        <p id="quranlab-sample-status" className="text-muted-foreground">
          {progress !== null
            ? `Loading model… ${Math.round(progress * 100)}%`
            : "Running sample clip…"}
        </p>
      )}
    </div>
  );
}
