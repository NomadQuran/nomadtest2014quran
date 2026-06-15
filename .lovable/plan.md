# Mushaf Page View — Implementation Plan

A pixel-perfect, paginated Quran view modeled after Quran.com and the printed Madani mushaf (604 pages). Slots in as a third view mode beside Ayah cards and Focus mode.

## Scope

- New full-screen `MushafPageView` showing one mushaf page at a time using QCF per-page glyph fonts (justified, line-accurate layout).
- Cross-surah navigation: pages flow naturally (e.g. page 596 contains Al-Layl end + Ad-Duha + Ash-Sharh start).
- Honors the global Tajweed toggle (V2 plain ↔ V4 colors).
- Tap an ayah → bottom sheet with translation + transliteration, play, bookmark, share.
- Active ayah highlight while audio playback runs.

## Data & Fonts

All from existing Quran.com / Quran Foundation infrastructure already used by the tajweed pipeline — no new providers.

- **Page verses API** (public, no auth):
  `https://api.quran.com/api/v4/verses/by_page/{N}?words=true&word_fields=code_v2,line_number,page_number&mushaf=1`
  Returns words grouped per ayah with `line_number` (1–15) and `page_number`.
- **QCF V2 fonts** (plain mushaf): `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p{N}.woff2`, family `p{N}-v2`.
- **QCF V4 fonts** (tajweed colors): already loaded by `src/lib/tajweedOverlay.ts:24`, family `p{N}-v4`.
- **Surah → first page** map: extend `src/lib/kfgqpcData.ts` cache to preserve the `page` field that's already in `hafsData_v18.json` (currently discarded at line 40), then derive `firstPageOf(surahNumber)`.
- Cache by-page API responses in a new IndexedDB store `quran_mushaf_db` (mirrors the tajweed cache pattern).

## UX

- **Two entry points** (per the user's pick):
  1. Header icon (Book) next to the existing Maximize2/Focus button.
  2. Third option in the existing `WordByWordToggle` row: `Ayah | WBW | Mushaf` segmented control.
- **Layout**: full-screen, dark background, page chrome top (`Page N • Juz X / Hizb Y`, surah name on the right), centered glyph lines below, bottom playback/navigation bar.
- **Navigation**: left/right chevrons + swipe gestures (reuse `useSwipeGesture`). Crosses surah boundaries; jumping to a different surah from the picker also updates the open page.
- **Tap word/ayah** → bottom sheet (`MushafAyahSheet`) with: ayah ref, translation, transliteration, Play / Pause, Bookmark, Share, Open in Ayah view.
- **Active ayah highlight**: while `rangePlayback` is active, all `<span>`s whose `data-verse-key` matches `currentRangeAyah` get a subtle gold underline + soft background — no card chrome to disturb the page.
- Bottom nav hidden in this mode (consistent with Focus mode).

## Files to create

- `src/components/surah/MushafPageView.tsx` — main view
- `src/components/surah/MushafPageLine.tsx` — one justified line of word spans
- `src/components/surah/MushafAyahSheet.tsx` — bottom sheet for tap-to-translate
- `src/lib/mushafPageData.ts` — fetch + IndexedDB cache for `verses/by_page`
- `src/lib/mushafFont.ts` — load V2 page fonts (parallels existing V4 loader)

## Files to edit

- `src/pages/SurahPage.tsx` — add `mushafPageMode` state, early-return branch (~line 908, parallel to focus mode), header Book button (~line 990), and the new segmented toggle in the WBW row (~line 1065). Wire `enterMushaf(page)` for the deep-link case.
- `src/components/surah/SurahDisplayToggles.tsx` (or the WBW toggle file) — extend to three-way segmented control.
- `src/lib/kfgqpcData.ts` — preserve `page` field; export `getSurahFirstPage(surahNumber)`.
- `mem://index.md` + new memory file `mem://features/surah/mushaf-page-view` — record the new mode, data sources, font families.

## Technical notes

```text
SurahPage
 ├─ focusMode      → <FocusModeView/>          (existing)
 ├─ mushafPageMode → <MushafPageView/>          (NEW, parallel branch)
 └─ default        → ayah card list             (existing)

MushafPageView
 ├─ fetch by_page → group by line_number
 ├─ ensure font (V2 or V4 per useTajweed)
 ├─ render lines: rtl flex, justify-content: space-between, font-family per word
 ├─ swipe / chevrons → setCurrentPage(±1)
 └─ tap word → setSelectedAyah → MushafAyahSheet
```

- Per-word `<span data-verse-key="93:5" data-word-index="2" style="font-family: p596-v2">{code_v2}</span>`.
- Active highlight via CSS attribute selector keyed off a `--active-verse` CSS variable set on the page root.
- Preload current page's font before render to avoid FOUT (use existing `Tajweed Loading Stability` pattern).
- Translation + transliteration come from the existing `useQuran` ayah cache — no new fetches in the sheet.

## Open follow-ups (not in this plan)

- Bookmarking a specific page (separate from ayah bookmarks)?
- Page-turn animation polish (slide vs. fade) — start with no animation, decide after first build.
- Offline pre-download of all 604 page fonts (~25 MB) — reuse the existing Offline Downloads infra in a later iteration.
