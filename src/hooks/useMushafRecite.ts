import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { loadFollower, startLiveFollow, type LiveFollower } from '@/lib/audio/liveFollower';
import { WavRecorder } from '@/lib/audio/wavRecorder';
import { loadReciteWords, previousVerseStart, reciteWordKey, type MushafReciteWord } from '@/lib/mushafRecite';

/** One microphone; bounded PCM memory; generation guards cancel late asynchronous starts. */
export function useMushafRecite(page: number) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'reciting'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [activeWord, setActiveWord] = useState<MushafReciteWord>();
  const [revealedWords, setRevealedWords] = useState<Set<string>>(() => new Set());
  const recorder = useRef<WavRecorder>();
  const follower = useRef<LiveFollower>();
  const generation = useRef(0);
  const words = useRef<MushafReciteWord[]>([]);
  const confirmed = useRef(0);
  const elapsedTimer = useRef<ReturnType<typeof setInterval>>();

  const release = useCallback(() => {
    generation.current++;
    follower.current?.stop(); follower.current = undefined;
    recorder.current?.cancel(); recorder.current = undefined;
    clearInterval(elapsedTimer.current);
  }, []);
  const stop = useCallback(() => { release(); setStatus('idle'); setActiveWord(undefined); }, [release]);
  useEffect(() => {
    stop(); setRevealedWords(new Set()); setSeconds(0); confirmed.current = 0;
    return release;
  }, [page, stop, release]);
  useEffect(() => {
    const visibility = () => { if (document.hidden) stop(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('keydown', escape); };
  }, [stop]);

  const followFrom = useCallback((start: number) => {
    const mic = recorder.current;
    if (!mic) return;
    follower.current?.stop();
    confirmed.current = start;
    setActiveWord(undefined);
    const retained = new Set(words.current.slice(0, start).map(w => reciteWordKey(w.surah, w.ayah, w.word)));
    setRevealedWords(retained);
    const token = generation.current;
    follower.current = startLiveFollow(words.current.slice(start).map(w => w.text), mic, n => {
      if (generation.current !== token) return;
      const end = start + n;
      const newlyRead = words.current.slice(confirmed.current, end);
      setRevealedWords(previous => {
        const next = new Set(previous);
        for (const w of newlyRead) next.add(reciteWordKey(w.surah, w.ayah, w.word));
        return next;
      });
      confirmed.current = end;
      setActiveWord(words.current[end - 1]);
      if (end >= words.current.length) { follower.current?.stop(); toast.success('Page recited', { position: 'top-center' }); }
    }, { confirmedOnly: true, onError: error => { stop(); toast.error(error.message); } });
  }, [stop]);

  const start = useCallback(async () => {
    release();
    const token = generation.current;
    const mic = new WavRecorder(4);
    recorder.current = mic;
    setStatus('loading'); setSeconds(0); setActiveWord(undefined); setRevealedWords(new Set());
    try {
      // Request the mic directly from the button gesture, before awaiting downloads.
      const pendingWords = Promise.all([loadFollower(), loadReciteWords(page)]);
      pendingWords.catch(() => undefined);
      await mic.start();
      if (generation.current !== token) { mic.cancel(); return; }
      const [, target] = await pendingWords;
      if (generation.current !== token) { mic.cancel(); return; }
      words.current = target;
      setStatus('reciting');
      const began = Date.now();
      elapsedTimer.current = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 1000);
      followFrom(0);
    } catch (error) {
      mic.cancel();
      if (generation.current !== token) return;
      stop();
      toast.error(error instanceof DOMException && error.name === 'NotAllowedError' ? 'Microphone access was denied. Allow it to start Recite.' : error instanceof Error ? error.message : 'Could not start Recite. Please retry.');
    }
  }, [page, release, followFrom, stop]);

  return { status, seconds, activeWord, revealedWords, start, stop,
    rewind: () => followFrom(0), previousVerse: () => followFrom(previousVerseStart(words.current, confirmed.current)) };
}