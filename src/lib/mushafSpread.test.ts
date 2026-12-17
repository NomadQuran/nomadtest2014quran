/// <reference types="bun" />
import { describe, expect, it } from 'bun:test';
import { nextMushafPage, prevMushafPage, spreadPages, shouldShowMushafSpread } from './mushafSpread';

describe('Mushaf two-page book view', () => {
  it('keeps phones single-page even with a saved two-page preference', () => {
    expect(shouldShowMushafSpread('auto', false, false)).toBe(false);
    expect(shouldShowMushafSpread('double', false, false)).toBe(false);
    expect(shouldShowMushafSpread('double', false, true)).toBe(false);
  });
  it('automatically opens facing pages only on wide larger screens', () => {
    expect(shouldShowMushafSpread('auto', true, true)).toBe(true);
    expect(shouldShowMushafSpread('auto', true, false)).toBe(false);
    expect(shouldShowMushafSpread('single', true, true)).toBe(false);
    expect(shouldShowMushafSpread('double', true, false)).toBe(true);
  });
  it('puts the odd page on the right and the next even page on the left', () => {
    expect(spreadPages(1)).toEqual({ right: 1, left: 2 });
    expect(spreadPages(600)).toEqual({ right: 599, left: 600 });
    expect(spreadPages(604)).toEqual({ right: 603, left: 604 });
  });
  it('turns two pages at a time and stops at both ends', () => {
    expect(nextMushafPage(599, true)).toBe(601);
    expect(nextMushafPage(600, true)).toBe(601);
    expect(prevMushafPage(600, true)).toBe(597);
    expect(nextMushafPage(604, true)).toBe(604);
    expect(prevMushafPage(2, true)).toBe(2);
  });
  it('turns one page at a time in single-page view', () => {
    expect(nextMushafPage(599, false)).toBe(600);
    expect(prevMushafPage(599, false)).toBe(598);
    expect(nextMushafPage(604, false)).toBe(604);
    expect(prevMushafPage(1, false)).toBe(1);
  });
});
