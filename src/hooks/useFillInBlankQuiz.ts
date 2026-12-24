import { useState, useCallback } from 'react';
import { useWordByWord, WordData } from './useWordByWord';

export interface FillInBlankQuestion {
  displayWords: WordData[];
  hiddenWordIndex: number;
  hiddenWord: WordData;
  choices: string[];
  correctChoiceIndex: number;
}

// Shuffle array helper
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
};

export const useFillInBlankQuiz = () => {
  const { fetchVerseWords } = useWordByWord();
  const [currentQuestion, setCurrentQuestion] = useState<FillInBlankQuestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateQuestion = useCallback(async (
    surahNumber: number,
    ayahNumber: number
  ): Promise<FillInBlankQuestion | null> => {
    setLoading(true);
    setError(null);
    setCurrentQuestion(null);
    
    try {
      const verseWords = await fetchVerseWords(surahNumber, ayahNumber);
      
      if (!verseWords || verseWords.words.length < 2) {
        // Need at least 2 words to have a fill-in-blank
        setError('too_few_words');
        setLoading(false);
        return null;
      }

      const words = verseWords.words;
      
      // Pick a random word to hide
      const availableIndices = words.length > 3 
        ? Array.from({ length: words.length - 2 }, (_, i) => i + 1)
        : Array.from({ length: words.length }, (_, i) => i);
      
      const hiddenWordIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
      const hiddenWord = words[hiddenWordIndex!];

      // Generate choices from other words in the same verse
      const otherWords = words
        .filter((_, i) => i !== hiddenWordIndex)
        .map(w => w.text)
        .filter(text => text !== hiddenWord!.text);

      // Get unique choices
      const uniqueOtherWords = [...new Set(otherWords)];
      
      // Pick up to 3 random distractors
      const distractors = shuffleArray(uniqueOtherWords).slice(0, 3);
      
      const allChoices = [hiddenWord!.text, ...distractors];
      const shuffledChoices = shuffleArray(allChoices);
      const correctChoiceIndex = shuffledChoices.indexOf(hiddenWord!.text);

      const question: FillInBlankQuestion = {
        displayWords: words,
        hiddenWordIndex: hiddenWordIndex!,
        hiddenWord: hiddenWord!,
        choices: shuffledChoices,
        correctChoiceIndex,
      };

      setCurrentQuestion(question);
      setLoading(false);
      return question;
    } catch (err) {
      console.error('Failed to generate fill-in-blank question:', err);
      setError(err instanceof Error ? err.message : 'Failed to load question');
      setLoading(false);
      return null;
    }
  }, [fetchVerseWords]);

  return {
    loading,
    error,
    currentQuestion,
    generateQuestion,
  };
};
