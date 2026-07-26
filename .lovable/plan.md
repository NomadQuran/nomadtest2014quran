## Goal

Match quran.com Android's audio behavior: full-surah recitation is always a **single continuous chapter MP3** (no stitching), with a **timing table** driving ayah highlight and range/repeat. Ayah-by-ayah playback for gapless reciters is a `seekTo()` inside that same chapter file. Only reciters without a gapless chapter fall back to per-ayah files.

## Current state (verified)

- `src/lib/surahStreamPlayer.ts` already uses continuous chapter files online (stitching was removed last turn), and `src/lib/quranComTimings.ts` provides chapter URLs + timings via Quran.com's `api.quran.com/api/v4` endpoints. That's the right foundation.
- Problems still visible to the user:
  - Range playback and single-ayah tap-play use per-ayah `everyayah.com` MP3s (`getStreamingAudioUrl` → `getHqAudioUrl`) even when a gapless chapter exists. That's why consecutive-ayah playback still sounds stitched and Bismillah gets skipped.
  - `useQuranAudio` (tap-play in Ayah cards, focus mode) always hits `getStreamingAudioUrl` — never seeks inside the chapter file.
  - Reciter catalog (`src/data/reciters.ts`) has no `isGapless` / `chapterUrlTemplate` / `timingsSource` fields, so the player can't tell whether to seek-in-chapter or play-per-ayah.
  - Bismillah handling is ad hoc (offline fetch-and-prepend) instead of falling out naturally from "just play the chapter file from t=0".

## Approach — mirror the Android model

Treat every reciter as either **gapless** (has a chapter MP3 + ayah timings) or **per-ayah** (only sssaaa.mp3 files). Route all playback through one engine that picks the right path from a `Qari` record.

### 1. Reciter model

Extend `Reciter` in `src/types/quran.ts` and `src/data/reciters.ts`:

```ts
type Reciter = {
  id: string; name: string; style: 'Murattal' | 'Mujawwad';
  isGapless: boolean;
  chapterUrlTemplate?: string;     // e.g. 'https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree/{sura:03d}.mp3'
  ayahUrlTemplate?: string;        // e.g. 'https://everyayah.com/data/Husary_128kbps/{sura:03d}{ayah:03d}.mp3'
  quranComRecitationId?: number;   // used to fetch timings via api.quran.com
};
```

Mark Alafasy, Sudais, Shuraym, Shatri, Rifai, Husary, Minshawi, AbdulBasit (Mujawwad + Murattal) as `isGapless: true` with their known chapter templates on `download.quranicaudio.com`. Keep per-ayah fallback templates for any reciter that doesn't have a hosted chapter file. Drop redundant duplicate ids where the chapter file makes them equivalent.

### 2. Timing source

Keep using Quran.com's JSON timings (already wired in `src/lib/quranComTimings.ts`) instead of shipping SQLite. Ensure every gapless reciter maps to a `quranComRecitationId` and expose a single helper:

```ts
getSurahTimings(reciterId, surahNumber) -> Promise<{ ayah:number; startMs:number; endMs:number }[]>
```

Cache the parsed timings in-memory (Map) and in IndexedDB via `audioOfflineCache` for offline.

### 3. Unified playback engine

Rework `src/lib/surahStreamPlayer.ts` into a small state machine analogous to `AudioQueue` + `AudioService`:

- `AudioRequest = { start, end, reciter, repeatAyah, repeatRange, loop, speed }`.
- On `play(request)`:
  - Gapless: load the chapter MP3 once (offline blob URL if cached, else stream); `seekTo(timings[start].startMs)`. A `timeupdate` watcher advances a `currentAyah` pointer when `currentTime >= timings[current+1].startMs` and fires an `onAyahChange` event.
  - Per-ayah: sequential ExoPlayer-like queue — load next ayah on `ended`.
- All range/repeat logic lives in the engine (mirrors `AudioQueue.playAt/playNextAyah`): per-ayah repeat counter, range repeat counter, out-of-bounds stop. For gapless this becomes a `seekTo(startMs)` on repeat — no reload.
- Single-ayah tap-play: for gapless reciters, reuse the currently-loaded chapter or lazily load it, `seekTo(ayah.startMs)`, and stop when `currentTime >= ayah.endMs`. For per-ayah reciters, play the sssaaa.mp3.

### 4. Wire consumers to the engine

- `src/context/AudioContext.tsx`: `playAyah`, `pauseAudio`, `startRangePlayback`, `updateRangeRepeat` all route through the engine so tap-play and range-play share state (no more parallel `useQuranAudio` HTMLAudioElement).
- `src/hooks/useQuranAudio.ts`: convert to a thin adapter over `AudioContext` (or delete it and switch callers — `AyahCard`, `FocusModeView`, WBW — to `useAudio().playAyah`). Single global element is already the memory-rule; this finalizes it.
- `MushafPageView` playing-ayah overlay + `AyahCard` highlight already subscribe to `currentTrack.ayahNumber`; the engine's `onAyahChange` keeps that behavior, and gapless seek makes the highlight transitions perfectly synced with the pro chapter recording.

### 5. Bismillah

Falls out for free: chapter MP3s from `download.quranicaudio.com` include Bismillah as part of ayah 1's timing window. Delete the offline Bismillah-prepend fallback in `src/lib/audioOfflineCache.ts` and just seek to `timings[1].startMs = 0`.

### 6. Offline

`audioOfflineCache` already stores per-surah chapter blobs. Keep it. Also cache the timing JSON per (reciter, surah). Per-ayah caching stays only for reciters without a chapter file.

## Order of implementation

1. Extend `Reciter` type + populate gapless metadata in `src/data/reciters.ts` (verify each `download.quranicaudio.com` slug + `quranComRecitationId`).
2. Add `getSurahTimings` (memory + IDB cache) and remove the ad-hoc timing paths.
3. Rewrite `surahStreamPlayer.ts` as the unified engine with `seekTo`-based gapless playback and per-ayah fallback queue.
4. Route `AudioContext.playAyah` through the engine (gapless → seek; per-ayah → single file).
5. Retire `useQuranAudio`'s independent `HTMLAudioElement`; switch tap-play call sites to `useAudio().playAyah`.
6. Delete offline Bismillah prepend code paths in `audioOfflineCache.ts`.
7. Smoke test: Al-Fatiha, Surah 9 (no Bismillah), Surah 81 (previously bad), a mid-range like 2:150 → 2:160 with per-ayah repeat = 2 and range repeat = 2, both online and offline, with a gapless reciter (Husary) and a per-ayah-only reciter if any remain.

## Non-goals

- No new UI. Range player, mushaf transport, focus mode, Ayah cards stay as-is.
- No import of the Android app's SQLite timing DB — we use `api.quran.com` JSON, which is functionally equivalent for gapless reciters supported by Quran.com.
- No changes to translation/tajweed/mushaf rendering.

## Risks

- A reciter listed as gapless on `download.quranicaudio.com` might not have a matching `quranComRecitationId` with timings. For those we downgrade to per-ayah at runtime (engine detects missing timings and switches path). Will verify each reciter during step 1.
- CORS on `download.quranicaudio.com` — already used by the app today for chapter playback, so this is known to work; keep the same fetch path.
