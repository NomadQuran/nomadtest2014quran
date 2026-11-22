# Mushaf page builder

Offline tool that turns a Mushaf edition into 604 semantic SVG pages for Cloudflare R2.
It does not run inside the app.

- Layout + Tajweed tags: Quran.com QDC API (`verses/by_page?mushaf=<id>`), cached in `<out>/_data`.
- Shaping: HarfBuzz with the edition font; glyph outlines go once into `<defs>`.
- Each word: `<g data-surah data-aya data-line-number data-type data-word-index-in-ayah>`;
  each letter `<use class="tj tj-<rule>">` so the app colours Tajweed with CSS.
- Ayah marks: ring ornament plus digits in `g#md-number-S-A` (hideable on their own).
- Surah title / Bismillah lines get `data-type="surah-name" | "bismillah"`; the app adds the banner.

```bash
python -m pip install -r scripts/mushaf-builder/requirements.txt
python scripts/mushaf-builder/generate_mushaf_svg.py --edition madani_1421 --out /tmp/m1421/svg
```

Upload `NNN.svg` gzipped to `mushaf/svg/<folder>/v1/` (Content-Encoding gzip, immutable cache),
then add the folder to `EDITION_PATH` in `src/lib/mushafSvg.ts` and mark the edition available
in `src/lib/mushafCatalog.ts`.

New editions (1405, IndoPak): add the QDC mushaf id, page count and matching font to `EDITIONS`.
Check every page prints no `WARN` (words drawn must equal words in the data).
