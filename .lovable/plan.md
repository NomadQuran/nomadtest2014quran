# Recitation Feedback — Tajweed-Aware, User's Own AI Key Only

Turn the existing ayah recorder into a full pronunciation-and-Tajweed check. The expected pronunciation is produced inside the app (free, offline). The listening part runs on the user's own AI provider key — the app never calls Lovable AI.

## What the user experiences

1. **Settings → "My AI key"** (new section)
   - Choose provider: Google AI Studio (Gemini) or OpenAI.
   - Paste key, pick a model from a short curated list, press "Test key". A green check confirms it works; errors say exactly what went wrong (bad key, no quota, model not allowed).
   - Clear explanation: the key is theirs, requests are billed to their own account, nothing is charged by this app, and the key can be removed at any time.
   - Toggle: store the key only on this device (default) or also in their account so other devices reuse it.
   - With no key saved, recitation feedback is hidden everywhere and the recorder keeps working exactly as today (record and compare by ear).

2. **Recorder on an ayah** (lesson plan + Noorani + surah page)
   - Record as today, then a new "Check my recitation" button appears.
   - The app shows the ayah broken into words with the expected sounds and Tajweed rules underneath (this appears even without a key — it's a learning aid on its own).
   - After checking: each word is marked correct / unsure / wrong, with the reason written plainly ("the nūn here should be hidden — Ikhfāʾ", "missing the bounce on the qāf — Qalqalah", "word skipped").
   - A score out of 100 for letters and a separate one for Tajweed, plus one short sentence of advice.
   - Tap a flagged word to hear the reciter's version of that word/ayah and re-record just that attempt.
   - Every check is saved in history with the score, so progress over days is visible on the lesson plan page and in Progress.

3. **Limits stated in the UI**: Hafs recitation only, and fine points (exact nasalisation length, madd counts) are approximate. Clear mistakes are reliable; subtle ones are guidance, not a ruling.

## Phases

- **Phase 1 — Phonemizer.** Port the Quranic Phonemizer rules into the app: text → 71-symbol phoneme sequence with Tajweed rule tags per word (Idghām, Iqlāb, Ikhfāʾ, Qalqalah, Tafkhīm, Madd, Waqf…). Works offline, cached per ayah. Ships with a visual "expected pronunciation" panel and a rules legend that reuses the existing Tajweed colour legend.
- **Phase 2 — Key management.** Settings section, test call, secure storage, provider/model catalogue, removal.
- **Phase 3 — Listening.** Recording is transcribed through the user's provider, aligned to the expected phonemes, scored, and shown as the per-word report.
- **Phase 4 — History and progress.** Per-ayah attempt history, best score, trend on lesson plan day cards and Progress page.

## Technical detail

**Phonemizer** — new `src/lib/tajweed/phonemizer.ts` plus a rules module, ported from `github.com/Hetchy/Quranic-Phonemizer` (Hafs). Input: the existing KFGQPC Uthmanic Hafs text already in the app (`kfgqpcData.ts` / word-by-word store). Output per ayah: `{ words: [{ text, phonemes: string[], rules: TajweedRule[], charRange }] }`. Memoised in an LRU and persisted in IndexedDB next to the WBW store so repeat checks are instant and offline.

**Key storage** — the key is a *user* credential, not a project secret, so it is never put in the Lovable secret store. Default: `localStorage` on device only. Optional sync: new `user_ai_keys` table (`user_id` PK, `provider`, `model`, `key_ciphertext`, `updated_at`) with RLS + GRANTs restricted to the owner; the value is encrypted client-side with a key derived from the user's session before upload, so a database read alone does not reveal it. Never logged, never echoed back to the client in full — only a masked suffix.

**Provider calls** — new edge function `recitation-check` acting as a thin pass-through: the client sends audio + the user's key + the chosen provider/model; the function calls that provider's transcription endpoint directly (Gemini `generateContent` with inline audio, or OpenAI `/v1/audio/transcriptions`) and returns the transcript/alignment. No Lovable AI Gateway call anywhere in the path, so no Lovable AI credits are consumed. The function is stateless, never persists the key, validates input with Zod, enforces a size cap, and requires a valid JWT. Provider errors (401/402/429) are mapped to plain-language messages. A direct browser-to-provider mode is avoided because provider CORS and key exposure make it worse than the proxy.

**Audio capture** — replace `MediaRecorder` output with Web Audio PCM captured to a complete 16 kHz mono WAV before upload (fixes iOS fragmented MP4 and headerless chunks), with an empty/silent-clip guard before any provider call.

**Scoring** — `src/lib/tajweed/recitationScore.ts`: normalise the transcript to phonemes with the same phonemizer, align to expected with Needleman-Wunsch over phoneme classes, classify each mismatch (substitution / omission / insertion), then map mismatches onto the Tajweed rule spans to decide whether a rule was met. Two scores: letter accuracy and rule adherence. Confidence bands drive correct / unsure / wrong so weak evidence never hard-fails a word.

**Storage of attempts** — `recitation_attempts` table (`user_id`, `surah`, `ayah`, `letter_score`, `rule_score`, `flags jsonb`, `created_at`) with owner-only RLS + GRANTs; audio itself stays on device and is never uploaded for storage.

**Touch points** — `AyahRecorder.tsx` (new WAV capture + check button + report), new `RecitationReport.tsx`, `SettingsPage.tsx` (key section), `LessonPlanSessionPage.tsx` and `NooraniPageView.tsx` (surface scores), `ProgressPage.tsx` (trend).
