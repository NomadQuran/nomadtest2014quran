import { surahMap } from '@/data/surahs';

const API = 'https://api.quran.com/api/v4';
export interface TafsirEdition { id: number; name: string; author_name: string; language_name: string }
export interface TafsirCommentary { resource_name: string; text: string; verses: Record<string, unknown> }

export function tafsirUrl(id: number, surah: number, ayah: number): string {
  if (!Number.isInteger(id) || id < 1 || !Number.isInteger(ayah) || ayah < 1 || ayah > (surahMap.get(surah)?.numberOfAyahs ?? 0)) {
    throw new Error('Invalid Tafsir verse or edition');
  }
  return `${API}/tafsirs/${id}/by_ayah/${surah}:${ayah}`;
}

export async function fetchTafsirEditions(signal?: AbortSignal): Promise<TafsirEdition[]> {
  const response = await fetch(`${API}/resources/tafsirs`, signal ? { signal } : {});
  if (!response.ok) throw new Error('Could not load Tafsir editions');
  const data = await response.json();
  if (!Array.isArray(data.tafsirs) || !data.tafsirs.length) throw new Error('No Tafsir editions are available');
  return data.tafsirs;
}

export async function fetchTafsir(id: number, surah: number, ayah: number, signal?: AbortSignal): Promise<TafsirCommentary> {
  const response = await fetch(tafsirUrl(id, surah, ayah), signal ? { signal } : {});
  if (!response.ok) throw new Error('Could not load this Tafsir. Please try again.');
  const data = await response.json();
  const commentary = data.tafsir;
  if (!commentary || typeof commentary.text !== 'string' || !commentary.text.trim()) throw new Error('No commentary is available for this ayah in this edition.');
  // Commentary often covers several ayahs. Never label unrelated text as this ayah.
  if (!commentary.verses || !Object.prototype.hasOwnProperty.call(commentary.verses, `${surah}:${ayah}`)) throw new Error('This commentary does not cover the selected ayah.');
  return commentary;
}