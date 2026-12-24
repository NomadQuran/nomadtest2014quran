// @ts-ignore bun test runner types
import { describe, test, expect } from 'bun:test';
import { gradeWord, emptyWordsProgress, dueWordIds, wordChoices } from './quranWordsProgress';

describe('Quran words spaced review', () => {
  test('first correct answer is due after four hours', () => {
    const progress = gradeWord(emptyWordsProgress(), 'min', true, 1000);
    expect(progress.words["min"]!.level).toBe(1);
    expect(progress.words["min"]!.nextReview).toBe(14401000);
    expect(dueWordIds(progress, 14400999)).toEqual([]);
    expect(dueWordIds(progress, 14401000)).toEqual(['min']);
  });
  test('incorrect answers decrease one level without dropping below one', () => {
    let progress = gradeWord(emptyWordsProgress(), 'min', true, 0);
    progress = gradeWord(progress, 'min', true, 0);
    expect(gradeWord(progress, 'min', false, 0).words["min"]!.level).toBe(1);
    expect(gradeWord(emptyWordsProgress(), 'min', false, 0).words["min"]!.level).toBe(1);
  });
  test('mastery caps at ten and schedules thirty days', () => {
    let progress = emptyWordsProgress();
    for (let i = 0; i < 12; i++) progress = gradeWord(progress, 'min', true, 0);
    expect(progress.words["min"]!.level).toBe(10);
    expect(progress.words["min"]!.nextReview).toBe(2592000000);
  });
  test('answers cannot have duplicate meanings or multiple correct choices', () => {
    const correct = { id: 'a', meaning: 'from' };
    const choices = wordChoices(correct, [correct, { id: 'b', meaning: 'from' }, { id: 'c', meaning: 'in' }, { id: 'd', meaning: 'to' }, { id: 'e', meaning: 'on' }]);
    expect(choices.length).toBe(4);
    expect(choices.filter(choice => choice.correct).length).toBe(1);
    expect(new Set(choices.map(choice => choice.word.meaning)).size).toBe(4);
  });
});