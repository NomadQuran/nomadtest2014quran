# Qa'idah app parity — curriculum, features, and audio

Yes, this is possible. The book itself is already in the app: all 39 scanned pages
are hosted as WebP assets, a page manifest and a per-cell grid map exist, and the
reader renders tappable cells with a gliding highlight. What is missing is the part
that makes the Qa'idah apps feel like a teacher: a recorded voice for every printed
cell, and the practice loops built on top of it.

Audio is the one genuinely uncertain piece. The Markaz al-Furqan scan package
ships without recordings, and I will not map a printed syllable (أَتْ, إِثْ, أُجْ)
onto a Qur'anic word that merely looks similar — that plays the wrong sound. So the
plan starts by finding an openly hosted Qa'idah recitation set, and I report exactly
what coverage I find before wiring anything.

## Step 1 — Audio hunt and honest report (first, before UI work)

Search for openly hosted Qa'idah recitations: per-lesson or per-page tracks from
known teaching channels and archives, plus letter/harakah level sets. For each
candidate I check that it follows the same page order as our scan, then report:
which lessons are covered, which are not, and the source.

If coverage is partial, the covered lessons get real audio and the rest keep an
explicit "audio coming" state. Silence with an honest label beats a wrong sound.

## Step 2 — Cell-accurate audio pipeline

- Attach found tracks as page-level audio, then mark each cell's start/end so a
  cell tap plays exactly that slice. An admin timing panel (same pattern as the
  Qur'an timing calibration tool already in the app) does the marking, with
  nudge buttons and a loop-this-slice mode.
- Timings ship as generated data, so learners get instant playback with no
  server round trip.
- Slices download for offline use alongside the page scans.

## Step 3 — Teacher-style playback (Qa'idah app behaviour)

- Tap a cell: highlight + sound.
- Tap a row number: the row plays cell by cell, highlight gliding along.
- Play page: whole page top to bottom, auto-scrolling to keep the active cell centred.
- Speed control (slow / normal) and a pause between cells so the learner can echo.
- Repeat modes: repeat cell N times, loop a row, and teacher-then-student pacing
  (reference plays, then a silent gap of the same length for the learner).

## Step 4 — Lesson flow with tests

- The 17 lessons stay, taught from the book pages, gated by prerequisites.
- Each lesson ends with a test drawn from that lesson's own cells: find-the-letter
  on the page, which-sound, spot-the-mistake, and read-the-row self-check.
- Passing the test completes the lesson, awards XP, and unlocks the next one.
  Admins keep the unlock-all bypass.
- Existing drills that don't depend on missing audio stay; ones that would need
  unverified recordings are hidden until their audio exists.

## Step 5 — Mic recitation check

Learner records a cell and hears their recording against the reference back to back,
with a self-rating (again / good / easy) that feeds the spaced-review queue. No
automatic scoring claim — comparison plus self-rating, which is what the Qa'idah
apps effectively do.

## Step 6 — Progress, review, sync

Review items key off `cell:page:row:col`, so the spaced-repetition queue, XP,
streaks and cloud sync keep working across the new material. Lesson tests and cell
reviews both feed the existing backend progress record.

## Technical notes

- New: `src/data/nooraniCellAudio.generated.ts` (page track URLs + per-cell
  start/end), `src/lib/qaidaPlayer.ts` (row/page sequencer, repeat modes, echo gaps).
- Extend `src/lib/nooraniCellAudio.ts` from an exact-match map to a slice resolver
  backed by the generated timings; keep the "no verified audio" path intact.
- New admin page for cell audio timing, gated by the existing `user_roles` admin
  check, alongside `/admin/noorani-annotator`.
- `NooraniPageView` gains the row/page play controls, auto-scroll, speed and
  repeat controls; `LessonViewer` gains the end-of-lesson test tab.
- Offline: cell slices and page tracks go through `nooraniAudioCache` and the
  existing service-worker cache, so the whole course works offline.

## What I will confirm before building further

Step 1's report. If no usable open set exists for a lesson, that lesson stays
read-along until audio is supplied — I will say so per lesson rather than filling
gaps with approximate sounds.
