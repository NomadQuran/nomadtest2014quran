# Centralized Tajweed Dark/Light Rendering

## Goal
A single global "Tajweed color mode" (dark / light) that every Quranic ayah display in the app respects, using **exactly** the Surah page render path (QCF V4 COLRv1 fonts for light, COLRv2 dark palette for dark — no new OT-SVG fallback). Today only `SurahPage`, `AyahCard`, and `FocusModeView` honor `tajweedColorMode`; everywhere else falls back to the default (light) palette regardless of the setting.

## What already exists
- `QuranContext` already exposes `useTajweed`, `tajweedColorMode`, `setTajweedColorMode`, persisted to localStorage + cloud.
- `src/lib/tajweedOverlay.ts` exposes `toColrv2TajweedHtml(html)` and `ensureColrv2TajweedForSurah(surah)`.
- Surah page convention: if `tajweedColorMode === 'dark'` and the card isn't solid-white/beige → rewrite HTML with `toColrv2TajweedHtml` and call `ensureColrv2TajweedForSurah(surahNumber)`. Otherwise render raw HTML. Markup uses `className="tajweed-text"` + `dangerouslySetInnerHTML`.

## Changes

### 1. New shared helper — `src/hooks/useTajweedRender.ts`
Tiny hook that returns `{ renderHtml, isDark }`:
- Reads `useTajweed`, `tajweedColorMode` from `QuranContext`.
- `renderHtml(rawHtml, surahNumber, opts?)`:
  - When dark and no solid-card override → `toColrv2TajweedHtml(rawHtml)` and lazily `ensureColrv2TajweedForSurah(surahNumber)` (fire-and-forget, deduped per surah via a module-level `Set`).
  - Otherwise → returns rawHtml unchanged.
- Guarantees identical output to `AyahCard`/`FocusModeView`.

### 2. Move the Dark/Light segmented toggle next to the main Tajweed switch
- Surface it inside `SurahDisplayToggles` (Reading tab), directly under the existing "Tajweed" toggle, only enabled when `useTajweed` is on. Keep the existing Settings page toggle as-is (single source of truth — same context setter).
- This makes the global mode discoverable from the Surah/Halaqa header where most users meet tajweed.

### 3. Wire the helper into every Quranic ayah renderer
For each component below, replace the current "raw `tajweedHtml` via dangerouslySetInnerHTML" with `renderHtml(html, surahNumber)` and ensure font preload for the surah:

- `src/pages/HalaqaPage.tsx` — tajweed block (~line 578).
- `src/components/social/ChallengeQuiz.tsx` — quiz tajweed render (~line 188).
- `src/components/learn/FlashCard.tsx` — accept a `surahNumber` prop and apply.
- `src/components/learn/QuizCard.tsx` — main text + choices + reveal blocks (4 sites). Accept `surahNumber` prop.
- `src/components/learn/RecitationTest.tsx` — accept surahNumber + apply.
- `src/components/learn/AyahReviewCourse.tsx` — already builds tajweedHtml; pass surahNumber down to the cards above and run incoming html through `renderHtml` before handing to children (so choices are also rewritten).
- `src/components/learn/HafizTestCourse.tsx` — same pattern.
- `src/pages/LearnPage.tsx` (Ayah Review / Popular Verses session) — same pattern.

### 4. Cleanup
- Delete the inline `toColrv2TajweedHtml` + `ensureColrv2TajweedForSurah` duplication in `FocusModeView` and `AyahCard` and route them through the new hook so there's exactly one rendering path.

## Out of scope
- No change to tajweed HTML building (`buildTajweedForSurah`), font loading internals, color palettes, or the `tajweed-text` CSS.
- No change to non-Quranic content (Hisn al-Muslim, dhikr, duas, names of Allah).
- No new OT-SVG asset path; we reuse what Surah page already uses.

## Verification
- Toggle dark ↔ light in Settings (and in the new in-Surah toggle); confirm same visual change appears in: Surah page, Focus mode, Halaqa, Ayah Review flashcards + quiz cards + recitation test, Hafiz test, Popular Verses, Challenge Quiz.
- Build passes (`bun run build` runs automatically); no console errors switching modes.
