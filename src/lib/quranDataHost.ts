/**
 * Edge-mirrored Quran data (Cloudflare R2). Every helper tries R2 first and
 * falls back to the original upstream source so nothing breaks if a file is missing.
 */
export const QURAN_R2_BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/quran';

export const KFGQPC_R2_URL = `${QURAN_R2_BASE}/kfgqpc/hafsData_v18.json`;
const FAWAZ_RAW = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const QURAN_COM_API = 'https://api.quran.com/api/v4';

export function translationUrls(edition: string, surah: number): string[] {
  return [
    `${QURAN_R2_BASE}/editions/${edition}/${surah}.json`,
    `${FAWAZ_RAW}/editions/${edition}/${surah}.json`,
  ];
}

/** Fetch the first OK response from a list of URLs. */
export async function fetchFirstOk(urls: string[], init?: RequestInit): Promise<Response> {
  let last: unknown = null;
  for (const u of urls) {
    try {
      const r = await fetch(u, init);
      if (r.ok) return r;
      last = new Error(`HTTP ${r.status}`);
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error('All sources failed');
}

export function fetchTranslation(edition: string, surah: number): Promise<Response> {
  return fetchFirstOk(translationUrls(edition, surah));
}

const wbwChapterCache = new Map<number, Promise<any[]>>();

/** Full Quran.com-shaped verse objects (with words) for a whole surah. */
export function fetchWbwChapter(surah: number): Promise<any[]> {
  const cached = wbwChapterCache.get(surah);
  if (cached) return cached;
  const p = (async () => {
    try {
      const r = await fetch(`${QURAN_R2_BASE}/wbw/${surah}.json`);
      if (r.ok) {
        const d = await r.json();
        if (Array.isArray(d?.verses) && d.verses.length) return d.verses;
      }
    } catch {}
    const all: any[] = [];
    let page = 1;
    let total = 1;
    while (page <= total) {
      const r = await fetch(
        `${QURAN_COM_API}/verses/by_chapter/${surah}?language=en&words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text&per_page=50&page=${page}`,
      );
      if (!r.ok) throw new Error(`WBW HTTP ${r.status}`);
      const d = await r.json();
      all.push(...(d.verses || []));
      total = d.pagination?.total_pages || 1;
      page++;
    }
    return all;
  })();
  wbwChapterCache.set(surah, p);
  p.catch(() => wbwChapterCache.delete(surah));
  return p;
}
