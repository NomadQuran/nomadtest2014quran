import { useCallback, useEffect, useState } from 'react';
import { useCloudSync } from '@/hooks/useCloudSync';
import { readWordsProgress, WORDS_PROGRESS_KEY, type WordsProgress } from '@/lib/quranWordsProgress';

export function useQuranWordsProgress() {
  const [progress, setProgress] = useState(readWordsProgress);
  const { syncLearningField } = useCloudSync();
  useEffect(() => {
    const refresh = () => setProgress(readWordsProgress());
    window.addEventListener('storage', refresh);
    window.addEventListener('quran-words-updated', refresh);
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('quran-words-updated', refresh); };
  }, []);
  const save = useCallback((update: (previous: WordsProgress) => WordsProgress) => {
    const next = update(readWordsProgress());
    localStorage.setItem(WORDS_PROGRESS_KEY, JSON.stringify(next));
    setProgress(next);
    syncLearningField('quran_words', next);
  }, [syncLearningField]);
  return { progress, save };
}