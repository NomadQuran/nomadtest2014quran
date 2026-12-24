import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Download,
  Loader2,
  Trash2,
  CheckCircle2,
  X,
  Search,
  ListMusic,
  CheckCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { surahList } from '@/data/surahs';
import { cn } from '@/lib/utils';
import {
  downloadSurahAudio,
  unmarkSurahDownloaded,
  getDownloadedSurahs,
  estimateSurahBytes,
  formatBytes,
  isServiceWorkerActive,
  waitForServiceWorker,
  getPartialCacheCounts,
  AYAH_COUNT_BY_SURAH,
  type SurahDownloadProgress,
} from '@/lib/audioOfflineCache';
import { useQuran } from '@/context/QuranContext';
import { prepareSurahForOffline } from '@/lib/surahOfflineBundle';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called when downloads complete so the parent count refreshes */
  onChange?: (() => void) | undefined;
}

const PerSurahAudioDownload: React.FC<Props> = ({ open, onOpenChange, onChange }) => {
  const { selectedReciter, selectedEdition, useTajweed } = useQuran();
  const reciterId = selectedReciter.id;
  const [bundleStep, setBundleStep] = useState<string | null>(null);

  const [downloaded, setDownloaded] = useState<Set<number>>(() =>
    getDownloadedSurahs(reciterId)
  );
  const [partialCounts, setPartialCounts] = useState<Map<number, number>>(new Map());
  const [activeSurah, setActiveSurah] = useState<number | null>(null);
  const [progress, setProgress] = useState<SurahDownloadProgress | null>(null);
  const [search, setSearch] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const refresh = useCallback(() => {
    setDownloaded(getDownloadedSurahs(reciterId));
    onChange?.();
  }, [onChange, reciterId]);

  const refreshPartial = useCallback(async () => {
    try {
      const counts = await getPartialCacheCounts(reciterId);
      setPartialCounts(counts);
    } catch {}
  }, [reciterId]);

  useEffect(() => {
    if (open) {
      refresh();
      refreshPartial();
    }
  }, [open, refresh, refreshPartial]);

  // While the dialog is open, refresh partial counts as the SW caches new
  // ayahs (e.g. user is streaming in another tab/page).
  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'AUDIO_CACHED') {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(refreshPartial, 800);
      }
    };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', onMessage);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [open, refreshPartial]);

  // Cancel any in-flight download when the dialog closes
  useEffect(() => {
    if (!open && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setActiveSurah(null);
      setProgress(null);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahList;
    return surahList.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q
    );
  }, [search]);

  const handleDownload = async (surahNumber: number) => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download');
      return;
    }
    if (!isServiceWorkerActive()) {
      const ok = await waitForServiceWorker();
      if (!ok) {
        toast.error('Offline audio is still warming up. Please try again in a moment.');
        return;
      }
    }
    if (activeSurah !== null) return;

    setActiveSurah(surahNumber);
    setProgress({
      surahNumber,
      ayahsCompleted: 0,
      totalAyahs: AYAH_COUNT_BY_SURAH[surahNumber - 1] || 0,
      failedAyahs: 0,
    });
    abortRef.current = new AbortController();

    try {
      const result = await downloadSurahAudio(
        reciterId,
        surahNumber,
        (p) => setProgress(p),
        abortRef.current.signal
      );

      // Bundle text/translation/tajweed/WBW/fonts so the surah is fully
      // usable offline, not just audible.
      if (result.success && !abortRef.current?.signal.aborted) {
        setBundleStep('Preparing offline content…');
        try {
          await prepareSurahForOffline(surahNumber, selectedEdition, {
            useTajweed: true, // always cache tajweed so toggling works offline
            signal: abortRef.current.signal,
            onProgress: (p) => setBundleStep(p.step),
          });
        } catch (err) {
          console.warn('Offline bundle prep failed:', err);
        }
        setBundleStep(null);
      }

      refresh();
      refreshPartial();
      if (result.success) {
        toast.success(`Surah ${surahNumber} ready offline`);
      } else if (abortRef.current?.signal.aborted) {
        toast.info('Download cancelled');
      } else {
        toast.warning(`${result.failed} ayahs failed — try again`);
      }
    } catch (err) {
      console.error('Per-surah download error:', err);
      toast.error('Download failed');
    } finally {
      setActiveSurah(null);
      setProgress(null);
      setBundleStep(null);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleRemove = (surahNumber: number) => {
    unmarkSurahDownloaded(reciterId, surahNumber);
    refresh();
    toast.success(`Surah ${surahNumber} removed from offline list`);
  };

  // Common Juz-style quick selections
  const quickPicks = [
    { label: 'Juz Amma (78–114)', range: [78, 114] as [number, number] },
    { label: 'Juz Tabarak (67–77)', range: [67, 77] as [number, number] },
    { label: 'Mufassal (50–114)', range: [50, 114] as [number, number] },
  ];

  const downloadList = async (surahs: number[]) => {
    if (!navigator.onLine) {
      toast.error('You need an internet connection to download');
      return;
    }
    if (!isServiceWorkerActive()) {
      const ok = await waitForServiceWorker();
      if (!ok) {
        toast.error('Offline audio is still warming up. Please try again in a moment.');
        return;
      }
    }
    if (activeSurah !== null) return;
    if (surahs.length === 0) return;

    abortRef.current = new AbortController();
    let totalFailed = 0;

    for (const s of surahs) {
      if (abortRef.current?.signal.aborted) break;
      if (downloaded.has(s)) continue;

      setActiveSurah(s);
      setProgress({
        surahNumber: s,
        ayahsCompleted: 0,
        totalAyahs: AYAH_COUNT_BY_SURAH[s - 1] || 0,
        failedAyahs: 0,
      });

      const r = await downloadSurahAudio(
        reciterId,
        s,
        (p) => setProgress(p),
        abortRef.current?.signal
      );
      totalFailed += r.failed;

      if (r.success && !abortRef.current?.signal.aborted) {
        setBundleStep('Preparing offline content…');
        try {
          await prepareSurahForOffline(s, selectedEdition, {
            useTajweed: true,
            signal: abortRef.current?.signal,
            onProgress: (p) => setBundleStep(p.step),
          });
        } catch (err) {
          console.warn('Offline bundle prep failed:', err);
        }
        setBundleStep(null);
      }

      refresh();
      refreshPartial();
    }

    setActiveSurah(null);
    setProgress(null);
    setBundleStep(null);
    abortRef.current = null;

    if (totalFailed === 0) toast.success('Download complete');
    else toast.warning(`Finished with ${totalFailed} failed ayahs`);
  };

  const downloadRange = (from: number, to: number) => {
    const list: number[] = [];
    for (let s = from; s <= to; s++) list.push(s);
    return downloadList(list);
  };

  // Surahs with at least one but not all ayahs cached
  const partialSurahs = useMemo(() => {
    const result: number[] = [];
    partialCounts.forEach((count, surah) => {
      if (!downloaded.has(surah) && count > 0) result.push(surah);
    });
    return result.sort((a, b) => a - b);
  }, [partialCounts, downloaded]);

  // Approx remaining bytes to finish all partials
  const partialRemainingBytes = useMemo(() => {
    let bytes = 0;
    for (const s of partialSurahs) {
      const total = AYAH_COUNT_BY_SURAH[s - 1] || 0;
      const cached = partialCounts.get(s) || 0;
      bytes += (total - cached) * (estimateSurahBytes(s) / Math.max(total, 1));
    }
    return bytes;
  }, [partialSurahs, partialCounts]);

  const totalRangeBytes = (from: number, to: number) => {
    let bytes = 0;
    for (let s = from; s <= to; s++) bytes += estimateSurahBytes(s);
    return bytes;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-primary" />
            <span className="truncate">Download surahs · {selectedReciter.name}</span>
          </DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{downloaded.size}</span>
            <span> / 114 downloaded · tap any surah to save it for offline listening.</span>
          </DialogDescription>
        </DialogHeader>

        {/* Search + quick picks */}
        <div className="px-6 pb-3 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search surah by name or number"
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {quickPicks.map((p) => (
              <Button
                key={p.label}
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={activeSurah !== null}
                onClick={() => downloadRange(p.range[0], p.range[1])}
              >
                {p.label} · ~{formatBytes(totalRangeBytes(p.range[0], p.range[1]))}
              </Button>
            ))}
          </div>

          {/* Complete partial downloads */}
          {partialSurahs.length > 0 && (
            <Button
              size="sm"
              className="w-full"
              disabled={activeSurah !== null}
              onClick={() => downloadList(partialSurahs)}
            >
              <CheckCheck className="w-4 h-4 mr-2" />
              Complete {partialSurahs.length} partial {partialSurahs.length === 1 ? 'surah' : 'surahs'}
              {partialRemainingBytes > 0 && ` · ~${formatBytes(partialRemainingBytes)}`}
            </Button>
          )}
        </div>

        {/* Active progress banner */}
        {activeSurah !== null && progress && (
          <div className="mx-6 mb-3 bg-primary/5 border border-primary/20 rounded-xl p-3 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                Surah {progress.surahNumber} · {progress.ayahsCompleted}/{progress.totalAyahs} ayahs
              </p>
              <Progress
                value={Math.round((progress.ayahsCompleted / Math.max(progress.totalAyahs, 1)) * 100)}
                className="h-1.5 mt-1"
              />
              {bundleStep && (
                <p className="text-[11px] text-muted-foreground mt-1 truncate">
                  {bundleStep}
                </p>
              )}
            </div>
            <button
              onClick={handleCancel}
              className="text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Surah list */}
        <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-hide">
          <div className="space-y-1.5">
            {filtered.map((s) => {
              const isDone = downloaded.has(s.number);
              const isActive = activeSurah === s.number;
              const sizeLabel = formatBytes(estimateSurahBytes(s.number));
              const cachedAyahs = isDone ? s.numberOfAyahs : (partialCounts.get(s.number) || 0);
              const isPartial = !isDone && cachedAyahs > 0;
              const partialPct = isPartial
                ? Math.round((cachedAyahs / s.numberOfAyahs) * 100)
                : 0;

              return (
                <div
                  key={s.number}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border transition-colors',
                    isDone
                      ? 'bg-primary/5 border-primary/30'
                      : isPartial
                        ? 'bg-card border-primary/20'
                        : 'bg-card border-border'
                  )}
                >
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-xs font-semibold shrink-0">
                    {s.number}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{s.englishName}</p>
                    {isPartial ? (
                      <>
                        <p className="text-xs text-primary truncate">
                          {cachedAyahs}/{s.numberOfAyahs} ayahs cached · ~{sizeLabel}
                        </p>
                        <div className="mt-1 h-1 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${partialPct}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground truncate">
                        {s.numberOfAyahs} ayahs · ~{sizeLabel}
                      </p>
                    )}
                  </div>

                  {isDone ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleRemove(s.number)}
                        disabled={activeSurah !== null}
                        aria-label={`Remove surah ${s.number}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </>
                  ) : isActive ? (
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      onClick={() => handleDownload(s.number)}
                      disabled={activeSurah !== null}
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      Get
                    </Button>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-8">
                No surahs match "{search}"
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PerSurahAudioDownload;
