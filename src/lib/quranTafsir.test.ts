/// <reference types="bun" />
import { afterEach, describe, expect, it } from 'bun:test';
import { fetchTafsir, tafsirUrl } from './quranTafsir';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
describe('Quran.com ayah Tafsir', () => {
  it('requests the selected ayah using the by_ayah endpoint', () => {
    expect(tafsirUrl(169, 90, 3)).toBe('https://api.quran.com/api/v4/tafsirs/169/by_ayah/90:3');
    expect(() => tafsirUrl(169, 114, 7)).toThrow();
  });
  it('accepts grouped commentary that covers the selected ayah', async () => {
    globalThis.fetch = (async () => Response.json({ tafsir: { resource_name: 'Ibn Kathir', text: '<p>Commentary</p>', verses: { '90:1': {}, '90:3': {} } } })) as unknown as typeof fetch;
    expect((await fetchTafsir(169, 90, 3)).verses).toEqual({ '90:1': {}, '90:3': {} });
  });
  it('rejects commentary for an unrelated verse', async () => {
    globalThis.fetch = (async () => Response.json({ tafsir: { text: '<p>Different ayah</p>', verses: { '90:1': {} } } })) as unknown as typeof fetch;
    await expect(fetchTafsir(169, 90, 3)).rejects.toThrow('does not cover');
  });
  it('reports empty commentary instead of inventing Tafsir', async () => {
    globalThis.fetch = (async () => Response.json({ tafsir: { text: '', verses: { '90:3': {} } } })) as unknown as typeof fetch;
    await expect(fetchTafsir(169, 90, 3)).rejects.toThrow('No commentary');
  });
});