# Recitation feedback after recording

## What's possible

The Quranic Phonemizer turns Qur'anic text into the expected sequence of sounds, including Tajweed rules. It does not listen to audio, so on its own it cannot grade a recording — it supplies the "correct answer".

The Gemini built into Android phones cannot be reached from a web app; the browser has no access to it. Instead the recording is sent to our own backend, transcribed there, and compared against the expected sounds. This works on every phone, Android and iPhone alike.

## What gets built

1. Keep the existing mic on the lesson plan ayah card. After a recording finishes, a "Check my recitation" button appears.
2. The recording is uploaded, transcribed, and compared to the expected reading of that ayah.
3. Feedback card under the ayah:
   - an overall accuracy score,
   - the ayah's words coloured green / amber / red for matched, unclear, missing or wrong,
   - short notes for the clear Tajweed mistakes a transcript can reveal (skipped stop, wrong pause point, swapped letter).
4. The recording itself stays on the device. Only the score for the attempt is kept, so it can feed progress later.
5. A plain note tells the user the fine Tajweed points are approximate, so nobody mistakes this for a qualified teacher's correction.

Starting on the lesson plan only. Surah page and the Noorani drills can reuse the same piece afterwards.

## Honest limits

- Reliable: skipped or wrong words, missed verse endings, obviously wrong letters.
- Unreliable: exact nasalisation length, subtle heaviness of letters, precise madd counts.
- Hafs recitation only, which matches the app already.

## Technical notes

- Port the phonemizer's rule set to TypeScript over the existing KFGQPC Hafs text, keyed by surah:ayah, so no Python runtime is needed. Cache derived phoneme strings alongside existing ayah data.
- New edge function `grade-recitation`: accepts the recorded audio, calls Lovable AI speech-to-text (`google/gemini-3.5-transcribe`), normalises the transcript to the same phoneme alphabet, and scores it with a weighted alignment (Levenshtein over phonemes) returning per-word status plus rule-level flags.
- Client records WAV via Web Audio (not MediaRecorder timeslices) in `AyahRecorder.tsx`, guards empty blobs, uploads to the function, renders the returned per-word statuses over the existing ayah rendering.
- Attempt scores stored in a new `recitation_attempts` table (RLS: owner only, GRANTs for authenticated + service_role). Audio is never uploaded to storage.
