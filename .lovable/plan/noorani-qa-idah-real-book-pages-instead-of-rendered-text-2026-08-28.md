# Noorani Qa'idah — real book pages instead of rendered text

Replace all hand-written Arabic in the Noorani course with the actual printed
pages of the Qa'idah book already hosted in the app (Markaz al-Furqan, 39-page
300 DPI colour scan). The book is the colour-coded ("rangeen") edition, so every
letter is already coloured by rule exactly like the Qa'idah apps — no font
rendering, no missing symbols.

## What the course becomes

- Each lesson shows its real book page(s) as an image, full width, pinch-zoomable.
- Every cell on the page (letter, syllable, word) is a tap target: tapping it
  highlights the cell and plays its recitation.
- Row play: tap a row number / long-press a row to play the row cell by cell,
  with the highlight moving like the range player in Mushaf view.
- Drills are rebuilt on top of the page images, the way the apps do it:
  - "Find the letter" — a letter is named/played, learner taps it on the page.
  - "Read the row" — cells reveal one by one with audio, then a self-check.
  - "Which sound?" — a cell is highlighted, learner picks the sound from options.
  - "Spot the mistake" — a wrong audio plays for a cell, learner accepts/rejects.
  - Mic recitation and spaced review stay, now keyed to page cells.
- Quizzes, XP, streaks, spaced review and cloud sync keep working — items are
  keyed by `page:row:col` instead of by transliterated text.

## Steps

1. **Page images.** Render the 39 PDF pages to WebP (two sizes: full + thumb),
   upload to the CDN via the assets pipeline, and generate a page manifest
   (page number, size, lesson banner text). Add them to the existing offline
   download so the course works fully offline.
2. **Cell map.** Auto-detect the printed grid on each page (the black cell rules
   are clean and continuous) and produce a generated region map: page, row,
   column, and the cell rectangle in percentages. Also detect the green/red
   lesson banners so pages split into the 17 lessons automatically.
3. **Admin cell editor.** An admin-only annotator (same interaction model as the
   existing Mushaf annotator: draw, drag edges, delete, save) to correct any
   mis-detected cell and to attach audio to cells. Its output is the committed
   cell map, so nothing depends on detection being perfect.
4. **Audio, matched correctly.** Cell audio comes from a Qa'idah recitation set,
   not from Qur'anic word audio — most cells (أَتْ, إِثْ, أُجْ …) are drill
   syllables that do not exist as Qur'anic words, which is exactly why the
   current mapping sounds wrong. Order of work:
   a. Locate an openly hosted Qa'idah recitation set (per lesson or per page).
   b. Attach it as page-level tracks and mark each cell's start/end with an
      admin timing tool (reuse the existing calibration panel pattern), so a
      cell tap plays that exact slice.
   c. Where a cell genuinely is a Qur'anic word, keep the existing verified
      word-by-word qari audio.
   d. Any cell without verified audio shows an explicit "audio coming" state —
      never a synthetic voice, never a wrong-but-close word.
5. **Retire the text content.** Remove the hand-authored letter grids, practice
   words, theory Arabic and the QCF-word rendering (`TajweedText`) from the
   Noorani course. Lesson metadata (title, minutes, prerequisites, English
   explanation) stays; the Arabic always comes from the page image.

## Technical notes

- New: `src/data/nooraniPages.generated.ts` (page manifest) and
  `src/data/nooraniCells.generated.ts` (cell rectangles per page).
- New components: `NooraniPageView` (image + cell overlay + highlight glide),
  `NooraniCellPlayer`, and `src/pages/NooraniAnnotatorPage.tsx` (admin only,
  gated by the `user_roles` admin check already used for lesson unlocking).
- Cell rectangles are stored as percentages of the page image, so zoom and
  responsive widths need no recomputation — same approach as
  `tajweedGlyphs.ts`.
- Offline: page WebPs go into a Cache Storage bucket served CacheFirst by the
  existing service worker, alongside the mushaf page cache; audio slices reuse
  `nooraniAudioCache.ts`.
- Review items migrate by key: existing `mark:…` / `joining:…` entries are kept
  but new items use `cell:page:row:col`.

## Open item

If no openly hosted Qa'idah recitation set turns out to be usable at step 4a,
the fallback is letter- and harakah-level audio recorded from the qari letter
examples already in the app, and syllable cells stay silent until audio exists.
I will report what I find before wiring audio, rather than mapping cells to
approximate Qur'anic words.
