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

## Next step
Port `page_view.ts` + `qurantext.service.ts` logic to a React page renderer, load the
woff2 from the app, and compare page 604 with the Tarteel screenshot.
