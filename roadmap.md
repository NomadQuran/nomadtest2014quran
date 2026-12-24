# Roadmap

- [x] Restore original Mushaf swipes, book-edge facing-page indicators, and cross-page Bismillah shaping/word numbering; real-touch phone/iPad/desktop checks pass. All 604 SVG word-ID sets match live following, including restored Tawbah first ayah. Physical-device Safari gestures remain unverified.

- [x] Enable immediate page turns during live Recite; 28 focused tests pass for page/ayah boundaries, spreads, final-page completion and cleanup. Real Tilawa Lite browser checks with Alafasy audio verify phone page 1 → 2 and iPad facing-page focus, continuous timer/one live microphone, retained Hide Verses and Stop cleanup. Physical-device microphone behavior remains unverified.

- [x] Keep phones single-page in both orientations, including saved Two pages; verified iPad/PC facing pages, iPad rotation and real-touch left/right swipes on phone/tablet. Five focused tests pass; physical-device Safari edge gestures remain unverified.

- [x] Upgrade Tilawa to 2.4.0 and reuse Lite for recorded Tajweed checks; removed separate pronunciation/AI controls and letter scores. Eleven Tajweed tests and nineteen follower/recording tests pass; browser import of real Bismillah audio followed 4/4 words with no legacy model request. Physical-phone accuracy remains unverified.

- [x] Replace the Mushaf floating ayah popup with a long-press action sheet and Quran.com text Tafsir; verified short taps, real playback/pause, bookmarks, translations, copy/share, English/Arabic editions, failure/retry, Escape and phone/desktop paper themes. Eight focused tests pass. Full-edition offline downloads and multi-edition comparison are not included.

- [x] Connect and style the Mushaf Quran picker, record Recently Read pages, remove debug/timing controls; verified chapter/Juz/bookmark jumps, sorting, Juz shortcuts, Escape dismissal, phone/desktop layout and paper themes; four navigation tests pass.

- [x] Add anywhere-on-page Recite acquisition, focused-surah following, evidence-only reveal and continuous microphone cleanup; 19 tests pass and cached-model browser checks with real Ayah 1:2 and Surah 99 audio pass. Physical-phone and cold-download speech timing remain unverified.

- [ ] Correct and verify New Madina Recite: blue word following, speech-confirmed reveal, next-word/full-ayah hints during silent and microphone review, timer/stop and microphone cleanup with real audio.

- [ ] Implement and verify full-screen Mushaf Play Audio: verse pickers, reciter/downloads, six speeds, verse/range loops, exact Quick Select boundaries and pinned playback button.

- [x] Fix Mushaf chrome contrast/duplicate running head and match the reference long-press action dial; verified settled phone/tablet/desktop views, paper themes, gesture dismissal, and existing ayah long-press actions.
- Scope note: Recite/Test setup remains deferred; Listen opens full-screen Play Audio settings.

- [x] Step 4: New Madina page never scrolls; contain-fit sizing fills width on tall phones and shrinks evenly on short screens.

- [x] Step 3: New Madina text fills 93.7–94.0% of portrait phone width without distortion; verified 360×662, 390×844, 443×960, desktop and landscape, scrolled ayah popup, footer access and page-turn scroll reset. Short phones scroll vertically to retain the complete page.

- [x] Step 2: replace the New Madina single page-side line with three viewport-edge lines; verified pages 597/598 at 360×662, 443×960 and 1280×1800 without changing text or page sizing.

- [x] Save and integrate DigitalKhatt's actual letter-stretching/shaping algorithm
- [x] Replace Madani 1421 text with shaped New Madina pages, preserving ayah interactions
- [x] Compare page 604 against the supplied Tarteel reference and test mobile/desktop rendering, three paper themes, ayah popup and real playback
- [ ] Exact screenshot parity remains unverified: engraved heading artwork and final text calibration still differ; Tajweed and ayah-number colors are deferred as requested

- [ ] Use official calligraphic glyphs for ayah cards in both modes, with no plain-font fallback
- [ ] Verify ayah-card monochrome/Tajweed switching and font-load failure states

- [x] Madani 1421: centre Quran.com's official closing lines and fill the phone screen edge to edge
- [ ] Madani 1421: check tap-to-play, Hide & Reveal and sepia/dark on the full-screen page
- [x] Verify Madani 1421 official font/glyph pairing and published palette definitions
- [x] Apply Quran.com's unmodified light/sepia/dark font palettes without manual glyph recoloring; default new selections to 1421
- [x] Check pages 587 and 589 in the live Mushaf viewer (phone/desktop, all paper palettes, plain toggle)
- [ ] Match the supplied Tarteel screenshot exactly: New Madina shaping is active; heading artwork and final calibration remain different, with colors deferred.

- [x] Mirror missing Sheikh Umal lessons 209 and 223 to R2
- [x] Audit all 250 recordings (250 public audio files verified), restore verified missing ranges, and expose every lesson in the selector
- [x] Test Tafsir lookup and actual playback in Nomad (209 and 223 playing successfully)
- [ ] Verify disputed ayah coverage against spoken recordings: 4:74–83, 15:49–51, 49:1–3, 64:10–18, 65:1–6. Blocker: source labels omit these passages; no verified Somali transcript or corrected source metadata is available. All numbered lessons remain accessible in the selector.

- [x] Lesson-plan progress overview
- [x] Four dashboard squares open dedicated pages (plans, final review, recordings, ayah timings)
- [x] Finish Surah list collapse/expand and verify the shared recite-along ayah card
- [x] Build sourced Quran vocabulary curriculum and learning path (completed in prior work)
- [x] Add word study, quizzes, spaced review, and synced progress (completed in prior work)

## Learn redesign (paper look + memorisation workflow)
- [x] Phase 1: paper look, fonts, and the Learn hub with Today, Revise, Journey and Reflections.
- [ ] Phase 2: session runner — 6446 counter, 3x3 linking, tap to hide, Page/Card toggle, 4-stage path.
- [ ] Phase 3: seal recording, word-tap mistakes, pass/miss self-grading, Close stage with reflections (Reflections tab is empty until then).
- [ ] Phase 4: surah review ladder (1d → every 3 months), daily time budget, five review types, repair.
- [ ] Phase 5: teacher inbox with side-by-side marks and the 3-day rule.
- [ ] Plan (/plan) and session screens still use the dark look; move them to paper with Phases 2–3.

## Phone app (expo/) — bringing the website's features over one step at a time
- [x] First version: surah list, reading with translation, continue where you stopped, saved verses.
- [x] Step 1: sign in with the website account; saved verses shared with the website; name, level and XP shown.
- [x] Step 1 review: offline sign-out removes the phone session and stays signed out after reopening; two regression tests and the Quick view offline/reopen check pass. Physical-phone behavior remains unverified.
- [ ] Step 1 leftovers: creating an account and resetting a password inside the app (today both happen on the website); the reading place stays on the phone because the website does not keep one in the account.
- [ ] Step 2: verse and surah audio — written and saved: tap a verse or "Listen to this surah", nine reciters, Bismillah first, now-playing bar, lock-screen controls. Seven rule tests pass; NOT yet walked through in Quick view (the user wants testing done in Chat mode) and not checked on a phone. Left out: playback speed, repeat/loop, downloads for offline listening, a bar on the Saved and Account tabs.
- [ ] Step 3: surah search, Juz navigation, jump to a verse.
- [ ] Step 4: verse actions (copy, share, translation choice) and Tafsir.
- [ ] Step 5: Learn tab with the four-stage memorisation session.
- [ ] Step 6: word-by-word and Tajweed colours.
- [ ] Step 7: Mushaf page view.
- [ ] Step 8: account deletion, privacy page, text size, store listing.
- [ ] Not yet checked on a real iPhone or Android phone, only in Quick view.
