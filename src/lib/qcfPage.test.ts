// @ts-ignore -- Bun runs tests; the application's TS config excludes Bun ambient types.
import { afterAll, describe, expect, test } from 'bun:test';
import { isCenteredLine, loadQcfLines } from './qcfPage';
import { getMushafType } from './mushafCatalog';

const originalFetch = globalThis.fetch;
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const storage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
} });
afterAll(() => {
  globalThis.fetch = originalFetch;
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

describe('official Madani glyph data', () => {
  test('centres only the printed short closing lines, e.g. page 603 lines 10 and 15', () => {
    expect(isCenteredLine(603, 10)).toBe(true);
    expect(isCenteredLine(603, 15)).toBe(true);
    expect(isCenteredLine(603, 9)).toBe(false);
    expect(isCenteredLine(1, 4)).toBe(true);
    expect(isCenteredLine(50, 15)).toBe(false);
  });
  test('Madani 1421 is the default without replacing an explicitly selected 1441', () => {
    expect(getMushafType()).toBe('madani_1421');
    storage.set('mushaf_type', 'madani_1441');
    expect(getMushafType()).toBe('madani_1441');
    storage.delete('mushaf_type');
  });
  test('preserves official page-specific glyphs and excludes adjacent-page words', async () => {
    globalThis.fetch = (async (url: string | URL | Request) => {
      expect(String(url)).toContain('mushaf=19');
      expect(String(url)).toContain('word_fields=code_v2');
      return Response.json({ pagination: { total_pages: 1 }, verses: [{ verse_key: '83:35', words: [
        { code_v2: '\uFC48', page_number: 589, line_number: 1, char_type_name: 'word', position: 1 },
        { code_v2: '\uFC4B', page_number: 589, line_number: 2, char_type_name: 'end', position: 4 },
        { code_v2: '\uFC41', page_number: 588, line_number: 15, char_type_name: 'word', position: 2 },
      ] }] });
    }) as typeof fetch;
    expect(await loadQcfLines(589)).toEqual({
      1: [{ code: '\uFC48', s: 83, a: 35, pos: 1, end: false }],
      2: [{ code: '\uFC4B', s: 83, a: 35, pos: 4, end: true }],
    });
  });
});