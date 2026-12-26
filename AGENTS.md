# Architecture rules

- Quran AyahCard renders only official Quran.com page-specific glyph data with QCF V2 monochrome or V4 Tajweed fonts, awaiting successful font loading with loading/retry states instead of Unicode fallback, so both modes retain calligraphic strokes.

- Surah list recite-along renders the shared AyahCard with hidden actions and the learner's Quran display settings, so typography and translation rendering stay consistent with reading views.
- Quran vocabulary uses a bundled, attributed corpus-derived dataset and pure progression helpers; progress syncs through the shared learning-data mechanism so study and review use the same persistent records.
- Somali audio Tafsir (Sheikh Umal) uses a static, source-attributed lesson index streamed from the Cloudflare R2 public bucket; lookup checks labelled start and end boundaries, and a full lesson selector keeps recordings accessible without inventing coverage for uncertain source labels.
- Mushaf Recite uses @tilawa/core lite free recitation with page-filtered acquisition and forward-only surah focus on one continuous microphone; reveal only evidence-covered words so starting mid-page never reveals an unread prefix. Other recite flows keep the small on-device phoneme model, and Tajweed grading runs only after recording stops to keep live work light.
- Mushaf editions render as pre-composed semantic SVG pages on R2, generated offline by scripts/mushaf-builder (HarfBuzz + edition font + QDC layout/Tajweed tags); the app only styles .tj-* classes and data attributes, so no runtime layout math can drift.
- Madani 1421 uses offline DigitalKhatt New Madina HarfBuzz-font SVGs with the upstream per-character justification algorithm and line-width ratios; the variable web font lacks cv01/cv02 features and must not replace the HB font in the generator.
- New Madina pages ship in immutable gzip asset bundles, cached through Cache Storage; the reader preserves the intrinsic aspect ratio and uses precomputed word boxes for ayah interactions, so no browser font shaping or spacing changes the Quranic strokes.
- New Madina Tajweed is tagged offline by the vendored upstream DigitalKhatt tajweed engine (engine/tajweed.ts) as tj-dk-* classes on each glyph; the app only toggles colors via CSS, so coloring never changes Quranic shapes.
- New Madina surah banners use the QUL quran-common.ttf "header" glyph (uniE000) exported to src/assets/surah-header-qul.svg, the same frame Tarteel shows; it fills the heading box in currentColor so it follows the paper theme.
- Mushaf view hides the app bottom nav via useHideBottomNav(true) in MushafPageView, keeping the reading page immersive.
- New Madina's three-line book-side indicators stay at viewport edges in single-page view and at the stationary book-frame outer edges in facing-page view, so they remain close to the book without changing Quran geometry.
- New Madina pages use a no-scroll contain fit (width-first, capped by viewport height) on every screen so lettering and ayah hit boxes never distort.

- Mushaf chrome uses paper-scoped ink/surface tokens and a dedicated persistent action dial; this prevents dark-app foreground leakage and permits reversible long-press animations without changing vector geometry.
- Mushaf Play Audio uses its own full-screen scrollable setup and source-attributed bundled page/Hizb boundaries, handing playback to the shared audio context; the inline Surah range panel stays independent to avoid changing unrelated reading flows.
- New Madina Recite aligns bundled shaping-source words to SVG word IDs; explicit word/ayah hints only change visibility, never speech progress. Sequential matching consumes fresh microphone frames, and bounded PCM capture ends on completion, cancellation, navigation or backgrounding to prevent skipped-word confirmation and microphone leaks.

- Mushaf title navigation uses its own paper-themed chapter/Juz/bookmark dialog and the shared New Madina page boundaries; the hamburger alone opens NOMAD, keeping reader navigation independent of the home menu.

- Mushaf long-press actions use a viewport-level paper-themed Radix dialog; short taps only toggle chrome outside lesson plans, preventing accidental playback.
- Mushaf text Tafsir uses TanStack Query for Quran.com editions and by-ayah commentary, validates returned verse coverage and sanitizes HTML with DOMPurify; keep Somali audio Tafsir separate.

- Recorded Tajweed checks reuse the shared Tilawa Lite engine after recording stops, filter to Tajweed classes and show evidence coverage/uncertainty without synthetic scores; this avoids a second large model and unsupported grading.
- Madani 1405 is the upstream DigitalKhatt Old Madina layout built by the same offline generator (DK_EDITION=old-madina) and read through the same reader as 1421; page lookups, page audio and Recite words resolve through the selected edition's own generated boundaries, because 36 pages break on different verses.

- The app runs on TanStack Start with file routes in src/routes; the root route is `ssr: false` and lazy-loads src/AppShell.tsx (providers + global chrome), because the contexts and pages read browser storage, audio and service-worker state at load. Pages keep react-router call conventions through src/lib/router-compat.
- Colour tokens stay HSL triplets wrapped as `hsl(var(--x))` in the `@theme inline` block of src/styles.css, because the theme editor and the early head script write triplets at runtime.
- Server logic lives in src/lib/*.functions.ts with the caller's token attached by src/lib/server-auth.ts; admin-manage-user, recitation-upload and qaida-audio remain backend functions (admin auth-link call, raw audio body, public streaming URL).
- There is no service worker after the TanStack move: public/sw.js is a kill-switch that retires the old Workbox worker, so offline app-shell caching is absent until rebuilt for the new stack.

- The phone app lives in `expo/` (Expo Router, NativeWind) beside the website and has one fixed dark look; verses there render only in the bundled KFGQPC Hafs font from the bundled Hafs v18 text, so reading works offline and matches the site's lettering.
- Test files are excluded from the root type check because they import `bun:test`, whose global `fetch` type breaks the generated backend clients; tests are still run with `bun test`.
- The phone app reads and writes account data only through typed operations under src/routes/api/public (schemas in src/lib/api-schemas), called via the generated expo/lib/api.gen.ts; its backend client is for sign-in only, so installed builds keep working when tables change.
- Saved verses on the phone are written to both the profile's bookmark list and its per-surah pins, because the website's reading page rebuilds a surah's bookmarks from its pins.
- Phone recitation plays one expo-audio playlist per surah built from per-verse recordings (expo/lib/recitation.ts decides the order, expo/lib/player.ts owns the single player), loaded only when the native module exists, so verses advance and lock-screen controls work while the app is in the background and older installs do not crash.
