import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { followMushafPages, loadTilawa, prepareMicrophone, type TilawaFollow } from '@/lib/audio/tilawaFollower';
import type { DigitalKhattEdition } from '@/lib/mushafCatalog';
import { loadRecitePages, loadReciteWords, revealReciteHint, reciteWordKey, type MushafReciteWord } from '@/lib/mushafRecite';

/** One microphone; bounded PCM memory; generation guards cancel late asynchronous starts. */
export function useMushafRecite(page: number, onAdvancePage: (page: number) => void, edition: DigitalKhattEdition = 'madani_1421') {
  const [status, setStatus] = useState<'idle' | 'loading' | 'reciting'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [activeWord, setActiveWord] = useState<MushafReciteWord>();
  const [revealedWords, setRevealedWords] = useState<Set<string>>(() => new Set());
  const follower = useRef<TilawaFollow | undefined>(undefined);
  const generation = useRef(0);
  const sessionPage = useRef<number | undefined>(undefined);
  const sessionEdition = useRef(edition);
  const advancePage = useRef(onAdvancePage);
  advancePage.current = onAdvancePage;
  const words = useRef<MushafReciteWord[]>([]);
  const [wordsReady, setWordsReady] = useState(false);
  const confirmed = useRef(-1);
  const elapsedTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const release = useCallback(() => {
    generation.current++;
    sessionPage.current = undefined!;
    void follower.current?.stop(); follower.current = undefined!;
    clearInterval(elapsedTimer.current);
  }, []);
  const stop = useCallback(() => { release(); setStatus('idle'); setActiveWord(undefined); }, [release]);
  useEffect(() => () => release(), [release]);
  useEffect(() => {
    // Only an automatic turn owns the live session; manual navigation still stops safely.
    if (sessionPage.current === page && sessionEdition.current === edition) return;
    sessionEdition.current = edition;
    stop(); setRevealedWords(new Set()); setSeconds(0); confirmed.current = -1;
    words.current = []; setWordsReady(false);
    let cancelled = false;
    void loadReciteWords(page, edition).then(target => {
      if (!cancelled) { words.current = target; setWordsReady(true); }
    }).catch(() => { if (!cancelled) toast.error('Recitation words unavailable. Please reload this page.'); });
    return () => { cancelled = true; };
  }, [page, edition, stop, release]);
  useEffect(() => {
    const visibility = () => { if (document.hidden) stop(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('keydown', escape); };
  }, [stop]);

  const finish = useCallback(() => { release(); setStatus('idle'); toast.success('Recitation complete', { position: 'top-center' }); }, [release]);

  const fail = useCallback((error: unknown) => {
    stop();
    const denied = error instanceof Error && /denied|NotAllowed/i.test(`${error.name} ${(error as { reason?: string | undefined }).reason ?? ''} ${error.message}`);
    toast.error(denied ? 'Microphone access was denied. Allow it to start Recite.' : error instanceof Error ? error.message : 'Could not start Recite. Please retry.');
  }, [stop]);

  const start = useCallback(async () => {
    release();
    // Ask for the microphone synchronously inside the tap (required on iOS Safari).
    const token = generation.current;
    sessionPage.current = page;
    setStatus('loading'); setSeconds(0); setActiveWord(undefined);
    confirmed.current = -1;
    let prepared: ReturnType<typeof prepareMicrophone> | undefined;
    try {
      prepared = prepareMicrophone();
      const pages = await loadRecitePages(edition);
      const target = pages[page - 1];
      if (!target?.length) throw new Error('Recitation words unavailable for this page.');
      if (generation.current !== token) { prepared.release(); return; }
      words.current = target; setWordsReady(true);
      const tilawa = await loadTilawa();
      if (generation.current !== token) { prepared.release(); return; }
      const follow = await followMushafPages(tilawa, pages, page, (matchedPage, index, from) => {
        const target = pages[matchedPage - 1];
        if (generation.current !== token) return;
        setRevealedWords(previous => {
          const next = new Set(previous);
          for (const w of target!.slice(from, index + 1)) next.add(reciteWordKey(w.surah, w.ayah, w.word));
          return next;
        });
        confirmed.current = index;
        setActiveWord(target![index]);
      }, nextPage => {
        if (generation.current !== token) return;
        sessionPage.current = nextPage;
        words.current = pages[nextPage - 1]!;
        confirmed.current = -1;
        setActiveWord(undefined);
        advancePage.current(nextPage);
      }, () => { if (generation.current === token) finish(); },
      error => { if (generation.current === token) fail(error); }, prepared);
      if (generation.current !== token) { void follow.stop(); return; }
      follower.current = follow;
      if (generation.current !== token) return;
      setStatus('reciting');
      const began = Date.now();
      elapsedTimer.current = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 1000);
    } catch (error) {
      prepared?.release();
      if (generation.current !== token) return;
      fail(error);
    }
  }, [page, edition, release, finish, fail]);

  const hintWords = () => {
    const current = words.current[confirmed.current];
    return current && status === 'reciting'
      ? words.current.slice(confirmed.current).filter(w => w.surah === current.surah)
      : words.current;
  };
  return { status, seconds, activeWord, revealedWords, wordsReady, start, stop,
    revealNextWord: () => setRevealedWords(previous => revealReciteHint(hintWords(), previous, false)),
    revealFullAyah: () => setRevealedWords(previous => revealReciteHint(hintWords(), previous, true)) };
}