# Real per-cell Qa'idah audio, openly licensed

Goal: replace the Archive.org "tape" recordings (whole-lesson tracks, unclear licence) with recordings that can legally be redistributed, and attach them to the published cell timings for every page, 1 through 39.

One thing up front: ripping the lessons from YouTube isn't something I'll do — it breaks YouTube's terms and the recordings are copyrighted, so the audio couldn't be shipped or cached in the app. Everything below stays on sources that state a free licence (public domain, Creative Commons, or an explicit waqf/"free to distribute" notice).

## Phase 1 — Find the audio (research, no code)

Search for Qa'idah / Qaidah Nooraniyah recitation sets that publish a usable licence:

- Internet Archive items whose metadata carries a real licence field (`publicdomain`, `CC BY`, `CC BY-SA`), not blank
- Waqf and da'wah projects that state free redistribution (e.g. Islamic ministry / awqaf publications, madrasah teaching-audio archives)
- Wikimedia Commons Arabic-letter and harakat pronunciation recordings (CC licensed) as a fallback for the letter and syllable pages
- Openly licensed Qur'an recitation archives for the pages that are literally Qur'anic text (later pages)

For each candidate I record: URL, publisher, exact licence string, page/lesson coverage, whether it is one track per lesson or per exercise, and audio quality. Result comes back as a short table so you can approve the sources before anything is wired in.

If a source only offers whole-lesson tracks (likely), that is fine — the app already slices tracks into cells; the win is a licence we can actually rely on.

## Phase 2 — Wire up the approved sources

- Replace `src/data/nooraniQaidaAudioCatalog.ts` with the approved catalogue, carrying a real `license` value and an attribution string per track instead of today's `"unclear"`.
- Keep the existing per-page track plus cell-slice model in `src/data/nooraniCellAudio.generated.ts`; no change to how the reader resolves audio.
- Show source and licence attribution in the Qa'idah reader and the resource library, since most free licences require it.
- Offline caching keeps working through `allCellAudioUrls()` / the existing Noorani audio cache.

## Phase 3 — Map every page, in book order

For pages 1 to 39, in order:

1. Load the page's track in the admin timing tool at `/admin/noorani-audio`.
2. Mark cell boundaries with the existing "mark start / mark end → next cell" transport.
3. Publish the page so learners on every device get it (`qaida_page_audio` cloud publish).

Pages 1 to 6 have no annotation boxes yet, so their cells need mapping in `/admin/noorani-annotator` first. I can pre-fill timings for pages where the track structure is regular (one exercise per beat) and you spot-check, which cuts the manual pass a lot.

Any page with no legally usable recording stays silent rather than borrowing Qur'anic word audio — the existing exact-match-only rule in `src/lib/nooraniCellAudio.ts` is kept.

## Technical notes

- No new tables: `qaida_page_audio` and `qaida_cell_maps` already carry tracks, slices and cell boxes.
- If an approved source is a bulk download rather than hot-linkable files, the tracks go into a public storage bucket so playback and offline caching stay reliable.
- Deliverable at the end of Phase 1 is the source table; Phases 2 and 3 only start on sources you've approved.

## Open risk

Free-licensed Qa'idah audio is not guaranteed to exist for all 39 pages. If Phase 1 comes back thin, the fallback is an admin recorder (you or a qari record cells straight into the app), which gives full coverage and clean rights — I'll raise that with the research results rather than assume it.
