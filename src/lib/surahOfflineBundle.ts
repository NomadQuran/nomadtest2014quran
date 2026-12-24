import { fetchTranslation, fetchWbwChapter } from '@/lib/quranDataHost';
/**
 * Bundle every text/font/translation resource needed to use a single
 * surah fully offline. Called right after the audio download finishes
 * so that an offline user has not just sound but also the words on
 * screen, the translation, the transliteration, the tajweed overlay
 * and the word-by-word breakdown.
 *
 * Each fetch routes through the existing per-feature cache (IndexedDB
 * for tajweed/WBW/KFGQPC, and the workbox runtime cache for HTTP
 * resources like translations and Naskh/Uthmani fonts). This file just
 * orchestrates them in one shot and reports progress.
 */
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { buildTajweedForSurah } from '@/lib/tajweedOverlay';
import {
  setCachedTranslation,
  getCachedTranslation,
  hasTranslationCached,
  hasTransliterationCached,
  type CachedSurahData,
} from '@/lib/translationCache';
import { setWBWData, hasWBWData } from '@/lib/wbwStorage';
import { surahMap } from '@/data/surahs';
import type { FawazEdition } from '@/hooks/useEditions';

const QURAN_API = 'https://quranapi.pages.dev/api';
const ALQURAN_CLOUD_API = 'https://api.alquran.cloud/v1';
const FAWAZ_RAW = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1';
const QURAN_COM_API = 'https://api.quran.com/api/v4';

// Default Fawaz dash-form slugs by language. MUST match real per-surah
// files under raw.githubusercontent — see translations.ts for the
// comment about why the old abbreviated slugs ("eng-mustafakhlat", etc.)
// no longer work.
const fawazEditionsByLanguage: Record<string, string> = {
  en: 'eng-mustafakhattaba',
  so: 'som-mahmudmuhammada',
  ur: 'urd-fatehmuhammadja',
  tr: 'tur-diyanetvakfi',
  id: 'ind-indonesianislam',
  fr: 'fra-muhammadhamidul',
};

export interface BundleProgress {
  /** Short human-readable label, e.g. "Translation" */
  step: string;
  /** 0..1 — overall progress across all steps for this surah. */
  fraction: number;
}

// Fawaz per-surah fetcher. We dropped the jsDelivr fallback (the repo is
// past jsDelivr's 50 MB package size limit so every request 403s) and
// the whole-edition fallback (jsDelivr also 403s and raw.github 404s on
// these names). raw.github per-surah is the only path that still works.
async function fetchFawazSurah(edition: string, surahNumber: number): Promise<any[] | null> {
  try {
    const r = await fetchTranslation(edition, surahNumber).catch(() => new Response(null, { status: 404 }));
    if (!r.ok) return null;
    const data = await r.json();
    if (Array.isArray(data)) return data.map((v: any) => ({ verse: v.verse, text: v.text }));
    if (Array.isArray(data?.chapter)) return data.chapter;
  } catch {}
  return null;
}

async function fetchTransliteration(surahNumber: number): Promise<{ verse: number; text: string }[]> {
  try {
    const r = await fetch(`${ALQURAN_CLOUD_API}/surah/${surahNumber}/en.transliteration`);
    if (!r.ok) return [];
    const json = await r.json();
    const ayahs = json?.data?.ayahs;
    if (!Array.isArray(ayahs)) return [];
    return ayahs.map((a: any) => ({ verse: a.numberInSurah, text: a.text }));
  } catch {
    return [];
  }
}

async function fetchWBWForSurah(surahNumber: number): Promise<any[] | null> {
  const meta = surahMap.get(surahNumber);
  if (!meta) return null;
  const total = meta.numberOfAyahs;

  try {
    const chapter = await fetchWbwChapter(surahNumber);
    if (chapter.length === total) {
      return chapter.map((verse: any) => ({
        verseNumber: parseInt(String(verse.verse_key).split(':')[1]!, 10),
        words: (verse.words || [])
          .filter((w: any) => w.char_type_name === 'word')
          .map((w: any) => ({
            id: w.id,
            position: w.position,
            text: w.text_uthmani || w.text_imlaei || w.text || '',
            translation: w.translation?.text || '',
            transliteration: w.transliteration?.text || '',
            charType: 'word' as const,
          })),
      }));
    }
  } catch {}


  const verses: { verseNumber: number; words: any[] }[] = [];
  const BATCH = 10;

  for (let start = 1; start <= total; start += BATCH) {
    const batch: Promise<{ verseNumber: number; words: any[] } | null>[] = [];
    for (let v = start; v < Math.min(start + BATCH, total + 1); v++) {
      const verseKey = `${surahNumber}:${v}`;
      batch.push(
        fetch(
          `${QURAN_COM_API}/verses/by_key/${verseKey}?language=en&words=true&word_fields=text_uthmani,text_imlaei&translation_fields=text`
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            const verse = data?.verse;
            if (!verse?.words) return null;
            const words = verse.words
              .filter((w: any) => w.char_type_name === 'word')
              .map((w: any) => ({
                id: w.id,
                position: w.position,
                text: w.text_uthmani || w.text_imlaei || w.text || '',
                translation: w.translation?.text || '',
                transliteration: w.transliteration?.text || '',
                charType: 'word' as const,
              }));
            return { verseNumber: v, words };
          })
          .catch(() => null)
      );
    }
    const results = await Promise.all(batch);
    for (const r of results) if (r) verses.push(r);
    // Be polite to the API
    if (start + BATCH <= total) await new Promise((r) => setTimeout(r, 100));
  }

  return verses.length === total ? verses : null;
}

/**
 * Fetch and cache every text/font/translation resource a surah needs to
 * be fully usable offline. Safe to re-run — already-cached resources are
 * fast no-ops.
 */
export async function prepareSurahForOffline(
  surahNumber: number,
  edition: FawazEdition | undefined,
  options: { useTajweed?: boolean | undefined; signal?: AbortSignal | undefined; onProgress?: ((p: BundleProgress) => void) | undefined } = {}
): Promise<void> {
  const { useTajweed = true, signal, onProgress } = options;
  const languageCode = edition?.languageCode || 'en';
  const editionId = edition?.id || fawazEditionsByLanguage[languageCode] || 'eng-mustafakhattaba';
  const cacheKey = edition ? `${languageCode}_${edition.id}` : languageCode;

  // Step weights (must sum to 1)
  const steps = [
    { key: 'plain', label: 'Plain Arabic text', weight: 0.10 },
    { key: 'translation', label: 'Translation', weight: 0.20 },
    { key: 'transliteration', label: 'Roman script', weight: 0.10 },
    { key: 'tajweed', label: 'Tajweed + fonts', weight: 0.30 },
    { key: 'wbw', label: 'Word-by-word', weight: 0.30 },
  ];
  let completedWeight = 0;
  const report = (label: string) => onProgress?.({ step: label, fraction: completedWeight });

  if (signal?.aborted) return;

  // 1. Plain KFGQPC text — already pre-warmed on first visit, this just
  //    pulls it from IndexedDB into memory.
  report('Plain Arabic text');
  const plain = await getKfgqpcSurah(surahNumber);
  completedWeight += steps[0]!.weight;

  if (signal?.aborted) return;

  // 2. Translation — skip if the user's default-language translation for
  //    this surah is already cached (the first-visit prefetch warms all
  //    114 surahs for the default edition).
  report('Translation');
  let translation: { verse: number; text: string }[] | null = null;
  const existingTranslation = getCachedTranslation(surahNumber, cacheKey, false)
    || getCachedTranslation(surahNumber, languageCode, false);
  if (existingTranslation?.translation?.length) {
    translation = existingTranslation.translation.map((t) => ({ verse: t.numberInSurah, text: t.text }));
  } else if (!hasTranslationCached(surahNumber, languageCode)) {
    translation = await fetchFawazSurah(editionId, surahNumber);
  }
  completedWeight += steps[1]!.weight;

  if (signal?.aborted) return;

  // 3. Transliteration — skip if cached (first-visit prefetch covers all 114).
  report('Roman script');
  let transliteration: { verse: number; text: string }[] = [];
  const existingTranslit = getCachedTranslation(surahNumber, cacheKey, false)
    || getCachedTranslation(surahNumber, languageCode, false);
  if (existingTranslit?.transliteration?.length) {
    transliteration = existingTranslit.transliteration.map((t) => ({ verse: t.numberInSurah, text: t.text }));
  } else if (!hasTransliterationCached(surahNumber)) {
    transliteration = await fetchTransliteration(surahNumber);
  }
  completedWeight += steps[2]!.weight;

  // Persist the combined text bundle into the translation cache so the
  // app's normal load path (`useQuranData.fetchSurah`) hits cache without
  // the network. Only write when we actually have something new — avoids
  // overwriting a richer cached entry with empty arrays.
  if (plain && (translation || transliteration.length > 0)) {
    const data: CachedSurahData = {
      arabic: plain.chapter.map((a) => ({
        number: a.verse,
        text: a.text,
        numberInSurah: a.verse,
      })),
      translation: (translation || existingTranslation?.translation?.map((t) => ({ verse: t.numberInSurah, text: t.text })) || []).map((t: any) => ({
        number: typeof t.verse === 'string' ? parseInt(t.verse, 10) : t.verse,
        text: t.text,
        numberInSurah: typeof t.verse === 'string' ? parseInt(t.verse, 10) : t.verse,
      })),
      transliteration: (transliteration.length > 0
        ? transliteration
        : (existingTranslit?.transliteration?.map((t) => ({ verse: t.numberInSurah, text: t.text })) || [])
      ).map((t) => ({
        number: t.verse,
        text: t.text,
        numberInSurah: t.verse,
      })),
    };
    setCachedTranslation(surahNumber, cacheKey, false, data);
    if (cacheKey !== languageCode) {
      setCachedTranslation(surahNumber, languageCode, false, data);
    }
    setCachedTranslation(surahNumber, cacheKey, true, data);
  }

  if (signal?.aborted) return;

  // 4. Tajweed overlay JSON + per-page color fonts.
  if (useTajweed) {
    report('Tajweed + fonts');
    try {
      // Builds tajweed map AND warms every per-page QCF V4 font used by
      // this surah. Both are stored in their own caches (IndexedDB +
      // workbox `tajweed-fonts-v1`).
      await buildTajweedForSurah(surahNumber, []);
    } catch (err) {
      console.warn('Tajweed prep failed for surah', surahNumber, err);
    }
  }
  completedWeight += steps[3]!.weight;

  if (signal?.aborted) return;

  // 5. Word-by-word data.
  report('Word-by-word');
  try {
    const already = await hasWBWData(surahNumber);
    if (!already) {
      const verses = await fetchWBWForSurah(surahNumber);
      if (verses && verses.length > 0) {
        await setWBWData(surahNumber, verses);
      }
    }
  } catch (err) {
    console.warn('WBW prep failed for surah', surahNumber, err);
  }
  completedWeight += steps[4]!.weight;

  // The Hafs + Naskh fonts are warmed by firstVisitPrefetch; no need to
  // re-fetch them per surah.

  report('Done');
}
