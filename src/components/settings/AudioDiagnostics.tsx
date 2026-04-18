import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { useAudio } from '@/context/AudioContext';
import { isMSEAudioSupported } from '@/lib/continuousAudioStream';
import { isWakeLockSupported, isWakeLockHeld } from '@/lib/wakeLock';

const AudioDiagnostics: React.FC = () => {
  const { getDiagnostics } = useAudio();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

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
        {row('MSE (audio/mpeg) supported', isMSEAudioSupported() ? '✅ yes' : '❌ no')}
        {row('Engine in use', d.engine)}
        {row('Wake Lock supported', isWakeLockSupported() ? '✅ yes' : '❌ no')}
        {row('Wake Lock held', isWakeLockHeld() ? '✅ active' : '— inactive')}
        {row('Media Session', 'mediaSession' in navigator ? '✅ supported' : '❌ no')}
        {row('Tab visible', document.visibilityState === 'visible' ? '✅ yes' : '— hidden')}
      </div>

      {d.engine === 'mse' && d.stream && (
        <>
          <div className="border-t border-border my-3" />
          <div className="space-y-0.5">
            {row('Buffer ahead', `${d.stream.bufferedAhead.toFixed(1)}s`)}
            {row('Tracks decoded', d.stream.tracksTotal)}
            {row('Current track index', d.stream.currentIndex)}
            {row('Appends total', d.stream.appendsTotal)}
            {row('Fetches total / failed', `${d.stream.fetchesTotal} / ${d.stream.fetchesFailed}`)}
            {row(
              'Last append',
              d.stream.lastAppendAt
                ? `${Math.round((Date.now() - d.stream.lastAppendAt) / 1000)}s ago`
                : '—'
            )}
            {row('Last error', d.stream.lastError ?? '—')}
          </div>
        </>
      )}

      <p className="text-[10px] text-muted-foreground mt-3 leading-relaxed">
        Updates every second. MSE keeps audio buffered ahead so playback continues even when the
        OS throttles the JS thread (typical screen-off behaviour on Android).
      </p>
    </div>
  );
};

export default AudioDiagnostics;
