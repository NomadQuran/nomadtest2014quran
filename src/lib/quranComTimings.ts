/**
 * Quran.com Audio + Verse Timings integration — the SOLE audio source
 * for range/full-surah playback.
 *
 * Quran.com's chapter_recitations endpoint returns:
 *   - The full surah MP3 URL (hosted on download.quranicaudio.com)
 *   - An exact, hand-aligned per-ayah timestamp array (in milliseconds)
 *
 * This is the same data their official app uses for ayah highlighting,
 * so when we use BOTH the audio and the timings together, we get
 * pixel-perfect synchronisation with zero estimation. No Bismillah
 * offset hack, no metadata-probing fallback — the timings already
 * account for the Bismillah being part of the recording.
 *
 * Coverage: only the reciters in `RECITER_TO_QURAN_COM_ID` below
 * support range playback. Per-ayah tap, learning courses, and offline
 * downloads continue to use islamic.network independently.
 */

import { ANDROID_GAPLESS_TIMINGS_MS } from '@/lib/androidGaplessTimings';
import { getCalibration } from '@/lib/timingCalibration';


const API_BASE = 'https://api.quran.com/api/v4';
const CACHE_PREFIX = 'qcom-chapter-v2:';

/**
 * Map our internal reciter ids to Quran.com's recitation ids.
 * Pulled from /resources/recitations on 2026-04-18.
 *
 * Reciters NOT covered (use islamic.network fallback):
 *   - ayub (Muhammad Ayub)
 *   - maher (Maher Al Muaiqly)
 *   - ahmedajamy
 *   - hudhaify
 *   - muhammadjibreel
 *   - husarymujawwad (Quran.com only has Husary Murattal & Muallim)
 *   - abdullahbasfar
 *   - aymanswoaid
 */
export const RECITER_TO_QURAN_COM_ID: Record<string, number> = {
  mishary: 7,             // Mishari Rashid al-`Afasy
  sudais: 3,              // Abdur-Rahman as-Sudais
  minshawi: 9,            // Mohamed Siddiq al-Minshawi (Murattal)
  husary: 6,              // Mahmoud Khalil Al-Husary
  abdulbasit: 1,          // AbdulBaset AbdulSamad (Mujawwad)
  abdulbasitmurattal: 2,  // AbdulBaset AbdulSamad (Murattal)
  shatri: 4,              // Abu Bakr al-Shatri
  hanirifai: 5,           // Hani ar-Rifai
  shuraym: 10,            // Sa`ud ash-Shuraym
};

/**
 * Per-ayah audio path on Quran.com's CDN. Mirrors the relative URLs
 * returned by `/recitations/{id}/by_chapter/{surah}` so we can build
 * URLs deterministically without an extra API call per ayah.
 *
 * URL pattern: `https://verses.quran.com/{folder}/mp3/{SSSAAA}.mp3`
 *   except Husary, hosted on `mirrors.quranicaudio.com/everyayah/...`
 *   with the same `{SSSAAA}.mp3` filename pattern.
 */
const QURAN_COM_AYAH_FOLDER: Record<string, { host: string; folder: string }> = {
  mishary:            { host: 'verses.quran.com',          folder: 'Alafasy/mp3' },
  sudais:             { host: 'verses.quran.com',          folder: 'Sudais/mp3' },
  minshawi:           { host: 'verses.quran.com',          folder: 'Minshawi/Murattal/mp3' },
  husary:             { host: 'mirrors.quranicaudio.com',  folder: 'everyayah/Husary_64kbps' },
  abdulbasit:         { host: 'verses.quran.com',          folder: 'AbdulBaset/Mujawwad/mp3' },
  abdulbasitmurattal: { host: 'verses.quran.com',          folder: 'AbdulBaset/Murattal/mp3' },
  shatri:             { host: 'verses.quran.com',          folder: 'Shatri/mp3' },
  hanirifai:          { host: 'verses.quran.com',          folder: 'Rifai/mp3' },
  shuraym:            { host: 'verses.quran.com',          folder: 'Shuraym/mp3' },
};

/**
 * High-quality per-ayah folders on everyayah.com (128–192 kbps).
 * Used when the user is online (better streaming quality) and when the
 * user enables the "Download in High Quality" setting. Filename pattern
 * is `{SSSAAA}.mp3` — same as the standard folders.
 */
const EVERYAYAH_HQ_FOLDER: Record<string, string> = {
  mishary:            'Alafasy_128kbps',
  sudais:             'Abdurrahmaan_As-Sudais_192kbps',
  shuraym:            'Saood_ash-Shuraym_128kbps',
  shatri:             'Abu_Bakr_Ash-Shaatree_128kbps',
  hanirifai:          'Hani_Rifai_192kbps',
  husary:             'Husary_128kbps',
  minshawi:           'Minshawy_Murattal_128kbps',
  abdulbasit:         'Abdul_Basit_Mujawwad_128kbps',
  abdulbasitmurattal: 'Abdul_Basit_Murattal_192kbps',
};

/** Build the everyayah.com HQ per-ayah MP3 URL, or null if unsupported. */
export function getEveryAyahHqUrl(
  reciterId: string,
  surahNumber: number,
  ayahNumber: number,
): string | null {
  const folder = EVERYAYAH_HQ_FOLDER[reciterId];
  if (!folder) return null;
  return `https://everyayah.com/data/${folder}/${pad3(surahNumber)}${pad3(ayahNumber)}.mp3`;
}

/**
 * Full-chapter MP3 folders. These intentionally use the same gapless
 * `download.quranicaudio.com/quran/.../{SSS}.mp3` files used by the
 * Quran.com Android app, not the lower-bitrate QDC mirrors. Continuous
 * playback must always bind one of these chapter files and then seek
 * inside it using timings — never stitch per-ayah files.
 */
const ANDROID_GAPLESS_CHAPTER_FOLDER: Partial<Record<keyof typeof ANDROID_GAPLESS_TIMINGS_MS, string>> = {
  minshawi: 'muhammad_siddeeq_al-minshaawee',
  husary: 'mahmood_khaleel_al-husaree',
  shatri: 'abu_bakr_ash-shaatree',
  abdulbasit: 'abdulbaset_mujawwad',
  abdulbasitmurattal: 'abdul_basit_murattal',
};

const QURAN_COM_CHAPTER_FOLDER: Record<string, { folder: string; padded?: boolean | undefined }> = {
  mishary:            { folder: 'mishari_al_afasy/murattal' },
  sudais:             { folder: 'abdurrahmaan_as_sudais/murattal' },
  minshawi:           { folder: 'siddiq_minshawi/murattal' },
  husary:             { folder: 'khalil_al_husary/murattal' },
  abdulbasit:         { folder: 'abdul_baset/mujawwad' },
  abdulbasitmurattal: { folder: 'abdul_baset/murattal' },
  shatri:             { folder: 'abu_bakr_shatri/murattal' },
  hanirifai:          { folder: 'hani_ar_rifai/murattal' },
  shuraym:            { folder: 'saud_ash-shuraym/murattal', padded: true },
};

const pad3 = (n: number) => n.toString().padStart(3, '0');

/**
 * Per-surah chapter overrides.
 *
 * Quran.com's QDC mirror for Mishary surah 81 is a different, inferior
 * master: 126.25 s, band-limited to ~13.4 kHz and heavily normalised,
 * while every other Mishary QDC chapter reaches ~15.8 kHz. The iOS /
 * Android apps play the untrimmed 158.31 s master from
 * `download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/`, which
 * is why surah 81 sounds noticeably worse in our app and nowhere else.
 *
 * We bind that master here and supply per-ayah timings aligned to it
 * (derived by DTW-aligning the QDC segment timings onto the master and
 * refining each onset against the per-ayah recordings), so highlighting
 * and seek-to-ayah stay exact.
 */
const CHAPTER_OVERRIDES: Record<string, Record<number, { audioUrl: string; timingsMs: Record<string, number> }>> = {
  mishary: {
    81: {
      audioUrl: 'https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/081.mp3',
      timingsMs: {
        '1': 0, '2': 9670, '3': 13866, '4': 17310, '5': 20690, '6': 23830,
        '7': 27580, '8': 31650, '9': 35290, '10': 39440, '11': 42920,
        '12': 47280, '13': 51170, '14': 55000, '15': 60530, '16': 66750,
        '17': 70590, '18': 73700, '19': 76990, '20': 84970, '21': 92074,
        '22': 98590, '23': 104570, '24': 111050, '25': 116722, '26': 123270,
        '27': 126530, '28': 133130, '29': 142164, '999': 158310,
      },
    },
  },
};

function timestampsFromMsMap(timingsMs: Record<string, number>): AyahTimestamp[] {
  const nums = Object.keys(timingsMs)
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n) && n > 0 && n < 999)
    .sort((a, b) => a - b);
  return nums.map((ayahNumber, i) => {
    const from = timingsMs[String(ayahNumber)]! / 1000;
    const next = nums[i + 1];
    const toMs = next ? timingsMs[String(next)] : timingsMs['999'];
    return { ayahNumber, from, to: typeof toMs === 'number' ? toMs / 1000 : from + 1 };
  });
}

function getChapterOverride(reciterId: string, chapter: number): ChapterAudio | null {
  // Admin hand-calibrated timings win over everything else.
  const cal = getCalibration(reciterId, chapter);
  if (cal && Object.keys(cal.timingsMs).length > 0) {
    const audioUrl =
      CHAPTER_OVERRIDES[reciterId]?.[chapter]?.audioUrl ||
      getQuranComChapterAudioUrl(reciterId, chapter);
    if (audioUrl) {
      return { audioUrl, timestamps: timestampsFromMsMap(cal.timingsMs) };
    }
  }

  const ov = CHAPTER_OVERRIDES[reciterId]?.[chapter];
  if (!ov) return null;
  return { audioUrl: ov.audioUrl, timestamps: timestampsFromMsMap(ov.timingsMs) };
}


export function getQuranComChapterAudioUrl(reciterId: string, surahNumber: number): string | null {
  const override = CHAPTER_OVERRIDES[reciterId]?.[surahNumber];
  if (override) return override.audioUrl;
  const androidFolder = ANDROID_GAPLESS_CHAPTER_FOLDER[reciterId as keyof typeof ANDROID_GAPLESS_TIMINGS_MS];
  if (androidFolder) {
    return `https://download.quranicaudio.com/quran/${androidFolder}/${pad3(surahNumber)}.mp3`;
  }
  const r = QURAN_COM_CHAPTER_FOLDER[reciterId];
  if (!r) return null;
  const fileName = r.padded ? pad3(surahNumber) : String(surahNumber);
  return `https://download.quranicaudio.com/qdc/${r.folder}/${fileName}.mp3`;
}

/**
 * Does the full-chapter file for this reciter already contain the spoken
 * Bismillah before ayah 1?
 *
 * The Android "gapless" masters (download.quranicaudio.com/quran/...) and
 * our hand-calibrated chapter overrides do — their timings place ayah 1
 * after a lead-in. The QDC mirrors (download.quranicaudio.com/qdc/...) do
 * NOT: they start directly on ayah 1, so playback needs a Bismillah
 * pre-roll to match the Quran.com apps.
 */
export function chapterIncludesBismillah(reciterId: string, surahNumber: number): boolean {
  if (CHAPTER_OVERRIDES[reciterId]?.[surahNumber]) return true;
  return Boolean(ANDROID_GAPLESS_CHAPTER_FOLDER[reciterId as keyof typeof ANDROID_GAPLESS_TIMINGS_MS]);
}

/**
 * Standalone Bismillah clip (Al-Fatiha 1:1) for the given reciter, used as a
 * pre-roll before chapter files that begin directly on ayah 1.
 */
export function getBismillahClipUrl(reciterId: string): string | null {
  return getEveryAyahHqUrl(reciterId, 1, 1) || getQuranComAyahUrl(reciterId, 1, 1);
}




/**
 * Build the Quran.com per-ayah MP3 URL for the given reciter.
 * Returns null if the reciter is not supported by Quran.com.
 */
export function getQuranComAyahUrl(
  reciterId: string,
  surahNumber: number,
  ayahNumber: number
): string | null {
  const r = QURAN_COM_AYAH_FOLDER[reciterId];
  if (!r) return null;
  return `https://${r.host}/${r.folder}/${pad3(surahNumber)}${pad3(ayahNumber)}.mp3`;
}

/** Reverse lookup: which reciter does this cached URL belong to? */
export function reciterIdFromQuranComUrl(url: string): string | null {
  for (const [id, { host, folder }] of Object.entries(QURAN_COM_AYAH_FOLDER)) {
    if (url.includes(`${host}/${folder}/`)) return id;
  }
  for (const [id, folder] of Object.entries(EVERYAYAH_HQ_FOLDER)) {
    if (url.includes(`everyayah.com/data/${folder}/`)) return id;
  }
  return null;
}

/**
 * Parse `{SSSAAA}.mp3` from a Quran.com per-ayah URL.
 * Returns `{ surah, ayah }` or null if the URL doesn't match.
 */
export function parseQuranComAyahUrl(url: string): { surah: number; ayah: number } | null {
  const m = url.match(/(\d{3})(\d{3})\.mp3$/);
  if (!m) return null;
  return { surah: parseInt(m[1]!, 10), ayah: parseInt(m[2]!, 10) };
}

export interface AyahTimestamp {
  /** 1-based ayah number within the surah. */
  ayahNumber: number;
  /** Start time in seconds. */
  from: number;
  /** End time in seconds. */
  to: number;
}

export interface ChapterAudio {
  audioUrl: string;
  timestamps: AyahTimestamp[];
}

const memCache = new Map<string, ChapterAudio>();

const cacheKey = (recitationId: number, chapter: number) =>
  `${CACHE_PREFIX}${recitationId}:${chapter}`;

const loadFromStorage = (recitationId: number, chapter: number): ChapterAudio | null => {
  try {
    const raw = localStorage.getItem(cacheKey(recitationId, chapter));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.audioUrl && Array.isArray(parsed.timestamps)) return parsed;
  } catch {}
  return null;
};

const saveToStorage = (recitationId: number, chapter: number, data: ChapterAudio): void => {
  try {
    localStorage.setItem(cacheKey(recitationId, chapter), JSON.stringify(data));
  } catch {}
};

function getAndroidGaplessChapterAudio(reciterId: string, chapter: number): ChapterAudio | null {
  const reciterTimings = ANDROID_GAPLESS_TIMINGS_MS[reciterId as keyof typeof ANDROID_GAPLESS_TIMINGS_MS];
  const surahTimings = reciterTimings?.[String(chapter) as keyof typeof reciterTimings] as Record<string, number> | undefined;
  const audioUrl = getQuranComChapterAudioUrl(reciterId, chapter);
  if (!surahTimings || !audioUrl) return null;

  const ayahNumbers = Object.keys(surahTimings)
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n) && n > 0 && n < 999)
    .sort((a, b) => a - b);

  const timestamps: AyahTimestamp[] = ayahNumbers.map((ayahNumber, index) => {
    const from = (surahTimings[String(ayahNumber)] ?? 0) / 1000;
    const nextAyah = ayahNumbers[index + 1];
    const toMs = nextAyah
      ? surahTimings[String(nextAyah)]
      : surahTimings['999'];
    return {
      ayahNumber,
      from,
      to: typeof toMs === 'number' ? toMs / 1000 : from + 1,
    };
  });

  return { audioUrl, timestamps };
}

/** True if a given reciter is supported by Quran.com's timings API. */
export const isQuranComSupported = (reciterId: string): boolean =>
  reciterId in RECITER_TO_QURAN_COM_ID;

/**
 * Synchronously check if chapter audio + timings are already cached.
 * Used by the player to decide audio source without awaiting (which
 * would lose the user-gesture grant for play()).
 */
export function peekQuranComCache(reciterId: string, chapter: number): ChapterAudio | null {
  const override = getChapterOverride(reciterId, chapter);
  if (override) return override;

  const androidAudio = getAndroidGaplessChapterAudio(reciterId, chapter);
  if (androidAudio) return androidAudio;

  const recitationId = RECITER_TO_QURAN_COM_ID[reciterId];
  if (!recitationId) return null;
  const key = cacheKey(recitationId, chapter);
  if (memCache.has(key)) return memCache.get(key)!;
  const stored = loadFromStorage(recitationId, chapter);
  if (stored) {
    const normalized = { ...stored, audioUrl: getQuranComChapterAudioUrl(reciterId, chapter) || stored.audioUrl };
    memCache.set(key, normalized);
    return normalized;
  }
  return null;
}

/**
 * Fetch (or load from cache) the chapter audio + per-ayah timestamps.
 * Returns null if the reciter is not supported or the request fails.
 */
export async function fetchChapterAudio(
  reciterId: string,
  chapter: number
): Promise<ChapterAudio | null> {
  const override = getChapterOverride(reciterId, chapter);
  if (override) return override;

  const androidAudio = getAndroidGaplessChapterAudio(reciterId, chapter);
  if (androidAudio) return androidAudio;

  const recitationId = RECITER_TO_QURAN_COM_ID[reciterId];
  if (!recitationId) return null;

  const key = cacheKey(recitationId, chapter);
  if (memCache.has(key)) return memCache.get(key)!;

  const stored = loadFromStorage(recitationId, chapter);
  if (stored) {
    const normalized = { ...stored, audioUrl: getQuranComChapterAudioUrl(reciterId, chapter) || stored.audioUrl };
    memCache.set(key, normalized);
    return normalized;
  }

  try {
    const res = await fetch(
      `${API_BASE}/chapter_recitations/${recitationId}/${chapter}?segments=true`
    );
    if (!res.ok) return null;
    const json = await res.json();
    const file = json?.audio_file;
    const audioUrl = file?.audio_url || getQuranComChapterAudioUrl(reciterId, chapter);
    if (!audioUrl || !Array.isArray(file?.timestamps)) return null;

    const data: ChapterAudio = {
      audioUrl,
      timestamps: file.timestamps.map((t: { verse_key: string; timestamp_from: number; timestamp_to: number }) => {
        const [, ayah] = t.verse_key.split(':');
        return {
          ayahNumber: parseInt(ayah!, 10),
          from: t.timestamp_from / 1000,
          to: t.timestamp_to / 1000,
        };
      }),
    };

    memCache.set(key, data);
    saveToStorage(recitationId, chapter, data);
    return data;
  } catch (e) {
    console.warn('[quranComTimings] fetch failed:', e);
    return null;
  }
}

/** Map a playback time (seconds) to the active ayah using exact timestamps. */
export function ayahFromTimestamps(
  timestamps: AyahTimestamp[],
  currentTime: number
): number {
  if (timestamps.length === 0) return 1;
  if (currentTime <= timestamps[0]!.from) return timestamps[0]!.ayahNumber;
  // Binary search for last segment whose `from` <= currentTime
  let lo = 0;
  let hi = timestamps.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timestamps[mid]!.from <= currentTime) lo = mid;
    else hi = mid - 1;
  }
  return timestamps[lo]!.ayahNumber;
}

/** Map an ayah number to its start time in seconds. */
export function timeFromAyahTimestamps(
  timestamps: AyahTimestamp[],
  ayahNumber: number
): number {
  const seg = timestamps.find((t) => t.ayahNumber === ayahNumber);
  return seg ? seg.from : 0;
}
