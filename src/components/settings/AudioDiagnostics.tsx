import React, { useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { useAudio } from '@/context/AudioContext';
import { isWakeLockSupported, isWakeLockHeld } from '@/lib/wakeLock';

interface SyncLogEntry {
  t: number;
  surah: number;
  ayah: number;
  currentTime: number;
}

const fmtTime = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '—';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
};

const fmtAgo = (ts: number) => {
  if (!ts) return '—';
  const ms = Date.now() - ts;
  if (ms < 1000) return 'just now';
  if (ms < 60_000) return `${Math.round(ms / 1000)}s ago`;
  return `${Math.round(ms / 60_000)}m ago`;
};

const AudioDiagnostics: React.FC = () => {
  const { getDiagnostics } = useAudio();
  const [, setTick] = useState(0);
  const [log, setLog] = useState<SyncLogEntry[]>([]);
  const lastSyncRef = useRef(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
      const d = getDiagnostics();
      const s = d.stream;
      if (s && s.lastSyncAt && s.lastSyncAt !== lastSyncRef.current) {
        lastSyncRef.current = s.lastSyncAt;
        setLog((prev) => {
          const next = [
            { t: s.lastSyncAt, surah: s.currentSurah, ayah: s.currentAyah, currentTime: s.currentTime },
            ...prev,
          ];
          return next.slice(0, 12);
        });
      }
    }, 500);
    return () => clearInterval(id);
  }, [getDiagnostics]);

  const d = getDiagnostics();

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono text-foreground text-right">{value}</span>
    </div>
  );

  return (
    <div className="bg-card rounded-2xl p-5 border border-border">
      <div className="flex items-center gap-2 mb-3">
        <Activity className="w-5 h-5 text-primary" />
        <h3 className="font-medium text-foreground">Audio Diagnostics</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Live state of the audio engine. Useful for debugging screen-off playback.
      </p>

      <div className="space-y-0.5">
        {row('Engine in use', d.engine)}
        {row('Wake Lock supported', isWakeLockSupported() ? '✅ yes' : '❌ no')}
        {row('Wake Lock held', isWakeLockHeld() ? '✅ active' : '— inactive')}
        {row('Media Session', 'mediaSession' in navigator ? '✅ supported' : '❌ no')}
        {row('Tab visible', document.visibilityState === 'visible' ? '✅ yes' : '— hidden')}
      </div>

      {d.engine === 'surah-stream' && d.stream && (
        <>
          <div className="border-t border-border my-3" />
          <div className="space-y-0.5">
            {row('Current time', fmtTime(d.stream.currentTime))}
            {row('Estimated ayah', `Surah ${d.stream.currentSurah} : ${d.stream.currentAyah}`)}
            {row('Last sync', fmtAgo(d.stream.lastSyncAt))}
            {row('Audio source', d.stream.audioSource === 'quran.com' ? '🎯 quran.com (exact)' : 'islamic.network')}
            {row('Buffer ahead', `${d.stream.bufferedAhead.toFixed(1)}s`)}
            {row('Surah duration', `${Math.round(d.stream.currentSurahDuration)}s`)}
            {row('Timeline', d.stream.audioSource === 'quran.com' ? '✅ exact (quran.com)' : (d.stream.timelineComplete ? '✅ accurate (probed)' : '… estimating'))}
            {row('Surahs loaded', `${d.stream.surahLoadsTotal} (${d.stream.surahLoadsFailed} failed)`)}
            {row(
              'Last surah loaded',
              d.stream.lastSurahLoadAt
                ? `${Math.round((Date.now() - d.stream.lastSurahLoadAt) / 1000)}s ago`
                : '—'
            )}
            {row('Last error', d.stream.lastError ?? '—')}
          </div>

          {log.length > 0 && (
            <>
              <div className="border-t border-border my-3" />
              <p className="text-xs font-medium text-foreground mb-2">Sync log (latest first)</p>
              <div className="space-y-0.5 max-h-48 overflow-y-auto scrollbar-hide font-mono text-[11px]">
                {log.map((e) => (
                  <div key={e.t} className="flex justify-between gap-2 text-muted-foreground">
                    <span>{new Date(e.t).toLocaleTimeString()}</span>
                    <span className="text-foreground">S{e.surah}:A{e.ayah}</span>
                    <span>{fmtTime(e.currentTime)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <p className="text-[10px] text-muted-foreground mt-3 leading-relaxed">
        Updates every 500ms. The sync log records each ayah change reported by the audio
        engine — gaps between entries indicate where the screen-off throttle delayed UI sync.
      </p>
    </div>
  );
};

export default AudioDiagnostics;
