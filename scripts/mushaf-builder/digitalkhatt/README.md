# DigitalKhatt New Madina — vendored sources

Saved permanently so the Tarteel-parity Mushaf work does not depend on /tmp.
Tarteel's Mushaf text uses DigitalKhatt's New Madina typeface and justification.

## Contents
- `fonts/DigitalKhattNewMadina-VF.{woff2,ttf}` — release `fonts-v0.1.0` of
  github.com/DigitalKhatt/typesetting. SHA-256 verified against `fonts/SHA256SUMS.txt`.
- `source/quran_text_madina.ts` — 604-page, 15-line New Madina page text.
- `source/qurantext.service.ts` — line types (content / sura / basmala) and line width ratios.
- `source/tajweed.service.ts` — DigitalKhatt Tajweed rule tagging.
- `source/page_view.ts`, `otfmushaf.component.*`, `opentype-fonts.ts` — the web renderer
  (PAGE_WIDTH 17000, INTERLINE 1800, MARGIN 400; justification via OpenType variable axes).
  Source: github.com/DigitalKhatt/digitalkhatt-js (apps/site-angular).

## Licences
See `LICENSE-*` files (MIT code, SIL OFL font). Keep attribution when shipping.

## Pre-shaped New Madina pages
- `fonts/DigitalKhattNewMadina-HB.otf` is the upstream `apps/site-angular/src/assets/fonts/hb/madina.otf`, SHA-256 `1017c5bfdcbdf97c4e6dc3f7fed57d1bbef5c839750892d6c80a994474d1244c`.
- This HB font contains `cv01`, `cv02`, `cv03`, and `cv10`–`cv18`; the earlier variable web font does not contain these and cannot run the per-character justification algorithm.
- `source/harfbuzz-justification.ts`, `harfbuzz.ts`, `harfbuzz-page-view.ts`, and `native-justification.ts` preserve the upstream MIT engine sources.
- `engine/justify.ts` ports the upstream HB justification unchanged except imports and guarded optional values; `engine/harfbuzz.ts` bridges to HarfBuzz JS v1.
- Run `bun scripts/mushaf-builder/digitalkhatt/generate.ts` to generate all 604 semantic SVGs and metadata under `/tmp/digitalkhatt-pages`; `DK_PAGES=604` selects a page and `DK_OUTPUT` changes the output directory.
- The generated pages are uploaded as 10-page gzip bundles in `src/assets/digitalkhatt/`, referenced by immutable asset pointers. Quran text is entirely pre-shaped; runtime does not load the Quran font or alter line spacing.
- Tajweed: `engine/tajweed.ts` is upstream `tajweed.service.ts` without Angular; generate.ts tags each glyph `tj-dk-<rule>` (tafkim, lkalkala, lgray, green, red1–red4). Colors live in src/index.css.

## Surah banner
`src/assets/surah-header-qul.svg` is glyph `uniE000` (ligature `header`) from QUL's `quran-common.ttf`
(https://static-cdn.tarteel.ai/qul/fonts/common/quran-common.ttf, https://qul.tarteel.ai/resources/font/459),
exported with fontTools SVGPathPen.

## Madani 1405 (Old Madina)

`DK_EDITION=old-madina` builds the 1405 edition with the same engine: `source/quran_text_old_madinah.ts` and
`fonts/DigitalKhattOldMadina-HB.otf` (upstream `oldmadina.otf`, sha256 `c1dbd344…801f9b`), upstream
`MushafLayoutType.OldMadinah` line widths. The run also writes `recite-words.json` and `page-ranges.json`,
which become `src/data/mushafReciteWordsOldMadina.json` and `src/data/mushafOldMadinaBoundaries.ts`.
Upload with `DK_EDITION=old-madina python3 upload.py` (bundles are named `old-madina-NNN.json.gz`).
