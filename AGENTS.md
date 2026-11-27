# Architecture rules

- Quran AyahCard renders only official Quran.com page-specific glyph data with QCF V2 monochrome or V4 Tajweed fonts, awaiting successful font loading with loading/retry states instead of Unicode fallback, so both modes retain calligraphic strokes.

- Surah list recite-along renders the shared AyahCard with hidden actions and the learner's Quran display settings, so typography and translation rendering stay consistent with reading views.
- Quran vocabulary uses a bundled, attributed corpus-derived dataset and pure progression helpers; progress syncs through the shared learning-data mechanism so study and review use the same persistent records.
- Somali audio Tafsir (Sheikh Umal) uses a static, source-attributed lesson index streamed from the Cloudflare R2 public bucket; lookup checks labelled start and end boundaries, and a full lesson selector keeps recordings accessible without inventing coverage for uncertain source labels.
- Recitation feedback is two-pass: live following uses a small (~12 MB) on-device Quran phoneme model, downloaded once and cached, with forward-only word alignment, and Tajweed grading runs the on-device CTC model only after recording stops, keeping live work light on low-end phones.
- Mushaf editions render as pre-composed semantic SVG pages on R2, generated offline by scripts/mushaf-builder (HarfBuzz + edition font + QDC layout/Tajweed tags); the app only styles .tj-* classes and data attributes, so no runtime layout math can drift.
- Madani 1421 Mushaf renders live with the King Fahd per-page QCF fonts (V4 COLRv1 for Tajweed, V2 plain) and Quran.com per-word line layout, one glyph per word, so kashida and ayah rosettes match the print; other editions still use pre-composed SVG pages.
- Madani 1421 uses the unmodified V4 CPAL palettes published by Quran.com (light 0, sepia 2, dark 1), without override-colors or SVG recoloring; a Tarteel-native palette match is unverified, so do not claim equivalence.
- Madani 1421 justifies every line except Quran.com's official centre-aligned list (pages 1-2 and named closing lines, `isCenteredLine`), and its page fills the viewport with bars overlaying it, so text size and spacing follow the printed phone Mushaf rather than word-count guesses.
