import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Check, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { matchScore, PASS_THRESHOLD, CLOSE_THRESHOLD } from '@/lib/translationMatch';

type SR = any;
const getSR = (): SR | null => (typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null) || null;

const isIOS = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export interface VoiceResult { transcript: string; score: number; passed: boolean }

interface Props {
  references: string[];
  onResult: (r: VoiceResult) => void;
  className?: string;
}

/** Tap mic, speak the English meaning; transcribed and scored on-device at no cost. */
const VoiceRecall: React.FC<Props> = ({ references, onResult, className }) => {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SR | null>(null);
  const textRef = useRef('');
  const failedRef = useRef(false);
  const Ctor = getSR();

  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* noop */ } }, []);

  if (!Ctor) return null;

  const finish = () => {
    setListening(false);
    if (failedRef.current && !textRef.current.trim()) return;
    const t = textRef.current.trim();
    if (!t) { setError("Didn't catch that — try again"); return; }
    const score = Math.max(...references.map(r => matchScore(t, r)));
    onResult({ transcript: t, score, passed: score >= PASS_THRESHOLD });
  };

  const start = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (listening) { recRef.current?.stop(); return; }
    setError(null);
    textRef.current = '';
    failedRef.current = false;
    // iOS refuses the mic while app audio is playing.
    document.querySelectorAll('audio,video').forEach(m => { try { (m as HTMLMediaElement).pause(); } catch { /* noop */ } });
    const rec = new Ctor();
    rec.lang = 'en-US';
    // WebKit on iOS breaks with continuous mode and drops the final text on stop
    // unless interim results stream in.
    rec.continuous = !isIOS();
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (ev: any) => {
      let s = '';
      for (let i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript + ' ';
      textRef.current = s;
    };
    rec.onerror = (ev: any) => {
      if (ev.error === 'aborted' || ev.error === 'no-speech') return;
      failedRef.current = true;
      setError(ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Microphone or Speech Recognition is blocked — allow it in Settings › Safari / Siri' : ev.error === 'audio-capture' ? 'Microphone is busy — stop other audio and retry' : 'Speech not recognised'); setListening(false); };
    const _unused = (ev: any) => { setError(ev.error === 'not-allowed' ? 'Microphone access is blocked' : 'Speech not recognised'); setListening(false); };
    rec.onend = finish;
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { setError('Could not start the microphone'); }
  };

  return (
    <div className={cn('flex flex-col items-center gap-1.5', className)} onClick={e => e.stopPropagation()}>
      <button
        onClick={start}
        aria-label={listening ? 'Stop and check' : 'Say the meaning in English'}
        className={cn('w-14 h-14 rounded-full flex items-center justify-center shadow-card transition-colors',
          listening ? 'bg-destructive text-destructive-foreground animate-pulse' : 'bg-primary text-primary-foreground')}
      >
        {listening ? <Square className="w-5 h-5" /> : <Mic className="w-6 h-6" />}
      </button>
      <p className="text-xs text-muted-foreground">{listening ? 'Listening… tap to check' : error ?? 'Say the meaning in English'}</p>
    </div>
  );
};

export const VoiceResultPanel: React.FC<{ result: VoiceResult; onAccept?: () => void }> = ({ result, onAccept }) => {
  const pct = Math.round(result.score * 100);
  const tone = result.passed ? 'text-primary' : result.score >= CLOSE_THRESHOLD ? 'text-accent-foreground' : 'text-destructive';
  return (
    <div className="w-full rounded-2xl border border-border/40 bg-background/30 p-3 space-y-1.5" onClick={e => e.stopPropagation()}>
      <p className={cn('text-sm font-semibold flex items-center gap-1.5', tone)}>
        {result.passed ? <Check className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
        {result.passed ? 'Match' : result.score >= CLOSE_THRESHOLD ? 'Close' : 'Not quite'} · {pct}%
      </p>
      <p className="text-xs text-muted-foreground italic break-words">“{result.transcript}”</p>
      {!result.passed && onAccept && (
        <button onClick={onAccept} className="text-xs underline text-foreground">I was close — accept</button>
      )}
    </div>
  );
};

export default VoiceRecall;
