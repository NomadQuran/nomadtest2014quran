# Noorani Course: Port the Standard Qaida + Tajweed Method

Goal: bring the Noorani course up to the standard used by the best tajweed apps (Learn Quran Tajwid, Noorani Qaida apps, Tarteel-style listening drills, colour-coded tajweed readers) — real audio, the full drill library, cloud-synced progress, and spaced review of weak letters.

## Current state (verified)

- `src/data/nooraniCurriculum.ts` has all 17 lessons, but each lesson is thin: 1–3 theory cards, a letter grid, a few practice words, and only 1–2 exercises.
- Only three exercise types exist: `multiple-choice`, `listen-select`, `recite`.
- No audio ships with the app. Every `audioKey` resolves to `/audio/noorani/<key>.mp3`, which does not exist, so `LetterGrid` silently falls back to browser text-to-speech (robotic, wrong for Arabic).
- Progress lives only in `localStorage` (`noorani-progress-v1` in `NooraniContext`) — not synced to the account, lost on another device.
- Recitation is record-and-play-back only (`ReciteMic`), which is what we keep.

## What gets built

### 1. Real Qaida audio (open source, offline-cached)

- Source a free, openly licensed recorded Noorani Qaida audio set (letters, letter+harakat rows, practice words), matched to the existing `cdTrack` / `audioKey` naming. Candidate sources are checked first; if a full set can't be licensed cleanly, we ship the lessons that are covered and mark the rest as "audio coming", never falling back to robot speech.
- Add an audio manifest so every `audioKey` maps to a verified URL, with a clear "no audio yet" state instead of TTS.
- Offline caching reusing the existing service-worker/IndexedDB pattern already used for the Mushaf pages and PDFs, plus a "Download Noorani audio" row in the Noorani resources area.

### 2. Full drill library (new exercise types)

New exercise components, each tied to the curriculum stage where the standard method introduces it:

- Letter recognition — identify the isolated letter by name/sound.
- Harakat matrix drill — a letter across fatha/kasra/damma, tap-to-hear then repeat.
- Joining forms drill — match isolated / initial / medial / final forms to their position in a word.
- Sukoon / shaddah / tanween drill — choose the correct sound for the marked letter.
- Madd duration drill — tap-and-hold timing to internalise 2 / 4 / 6-count elongation.
- Makhraj map — mouth-and-throat diagram with the articulation point per letter, model audio, then record-and-compare.
- Mistake spotting — pick the incorrectly recited word/segment out of a set.
- Tajweed colour quiz — a segment is highlighted, user names the rule; uses the app's existing tajweed colour legend so colours stay consistent with Mushaf view.
- Waqf drill — choose the correct stopping points on an ayah with waqf marks.

### 3. Lesson content depth

Each of the 17 lessons is expanded to the standard sequence: alphabet → letters with sounds → joint letters → muqatta'at → harakat → tanween → standing vowels → madd and leen → sukoon → shaddah → noon sakinah rules (izhar, idgham, iqlab, ikhfa) → meem sakinah → qalqalah → lam of Allah → waqf → connected recitation. Every lesson gets fuller theory, a complete drill row set, more practice words, and 5–8 mixed exercises drawn from the drill library above.

### 4. Cloud progress + spaced review

- Noorani progress (per-lesson completion, score, per-drill accuracy) syncs to the backend alongside existing learning data, with `localStorage` kept as the offline source of truth and a debounced sync, matching how the rest of the app already works.
- A weak-item review queue: letters/rules answered wrong are scheduled for re-quiz on the app's existing spaced-repetition interval scale, surfaced as a "Review" entry on the Noorani home screen.

### 5. Recitation

Kept as record-and-compare: user records, plays back next to the reference audio, self-assesses. No AI scoring.

## Technical notes

- New backend table `noorani_progress` (user_id, lesson_id, score, completed_at, drill accuracy JSON) with RLS scoped to `auth.uid()` and explicit GRANTs; `NooraniContext` gains sync on top of its current local state.
- New exercise types extend the `Exercise` union in `src/data/nooraniCurriculum.ts`; each drill is its own component under `src/components/noorani/drills/`, dispatched from `ExerciseCard`.
- Audio manifest in `src/data/nooraniAudio.ts`; caching helper mirrors `src/lib/mushafPageCache.ts`.
- Tajweed colours reuse the existing legend tokens so the colour quiz matches Mushaf view exactly.
- All UI follows the app's frosted-card, dark-theme, hidden-scrollbar conventions and existing Noorani layout.

## Sequence

1. Verify and wire the open Qaida audio source + manifest + offline download.
2. Build the drill components and extend the exercise type system.
3. Expand all 17 lessons' content onto the new drill types.
4. Add cloud progress sync and the spaced review queue.
