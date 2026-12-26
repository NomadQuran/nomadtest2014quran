# The reference: expected sequences, tajweed rules, their sources

For the Quran Lab SDK skill (SDK 3). Fetch this when the developer asks about expected sequences, the tajweed
rule of a letter or a sound, rule names, or where a ruling is stated in the books. A judge on the model's
output is the engine of `ref/engine.md`, and nothing else. The docs page is https://sdk.quranlab.ai/docs/reference: it has a worked example with real
output.

## What it is

The SDK hears. What a recitation should be, sound by sound and rule by rule, is Quran Lab's reference for the
phonetics and tajweed rulings of the Quran (Hafs 'an 'Asim via tariq al-Shatibiyyah, and no other riwaya).
`model.reference` (the expected units of an ayah) is made from it. Two public places: the engine under the
Quran-Lab No-Profit License 1.3, and the dataset, like Quran Lab's benchmarks, under version 1.2:

- The engine, https://github.com/Quran-Lab/quran-g2p (Python, no dependencies): `phonemize` gives an ayah's
  phones; `quran_g2p.tokenlayer_tj3` turns phones into the model's tokens; `docs/RULINGS-REGISTER.md` is the
  register of rulings with their sources and review rows; `artifacts/tokenizer_tj3/tokens.txt` is the
  model's vocabulary, byte for byte the `tokens.txt` of the model (38 tokens).
- The dataset, https://huggingface.co/datasets/Quran-Lab/quran-tajweed-phonetics: `quran_phonetics.jsonl` (one
  row per ayah: `surah`, `ayah`, `text`, `phones`; each phone with `base`, `kind`, `geminated`,
  `word_index`, `tafkheem`, and where they apply `tafkheem_rank`, `ghunna`, `qalqalah`, `length`
  {`kind`, `allowed`, `canonical`, `scoring`}, `sakt_after`, `rules`, `sifat`), `rulings.jsonl` (per rule
  id: `name_ar`, `name_en`, `phase`, `spec`, `citation`), `rule_citations.jsonl` (per part of a citation: the
  work, the edition, `volume`, `page`, `bayt`, `excerpt`, `url` and `status`, how strong the evidence is),
  `register_reviewed.jsonl` (the 208 reviewed rows with the ayah witness, the wording and the verdict) and
  `rule_index.jsonl` (per rule-bearing phone its index `i` and its `span` in `text`; and `events`, rulings
  whose effect is that a phone is not there).

## The join: expected unit to phones to rules

`units, first = tj3.phones_to_tj3_units([[p] for p in row["phones"]])` on a dataset row gives the ayah's
units, with `|` between words, and for each phone `k` the index `first[k]` of the unit it became. `units`
mapped through `tokens.txt` equals `model.reference`'s ids for that ayah (checked on all 6,236 ayat), so unit
`i` of the reference is made of the phones `k` with `first[k] == i`: a long vowel (aa, ii, uu) is its vowel
plus its madd letter, every other unit one phone, and `|` has none. A unit's rules are its phones' `rules`
without `EMIT` (not a ruling: it records that a phone was read from the text). The SDK's table carries ids and words
only: the phones, marks and rules come through this join. quran-g2p is not a mobile library: on a phone,
make the per-unit data at build time with a script and ship it as the app's data; at runtime the app takes
the units from `model.reference`.

Where things are: shadda is `geminated` (one unit; the `gem` head), and a shadda of the word's own spelling
has no rule; ghunna is `ghunna` (`asl`, `mushaddadah`, `ikhfa`, `idgham`) with its length in `length`; madd
classes are the rule ids on the madd phone with `length`; qalqalah is `qalqalah` (`sughra`, `kubra`,
`akbar`); tafkheem is `tafkheem` and `tafkheem_rank`; sakt is `sakt_after`. None of these are tokens: the
model gives them as heads (`timing_log_probs`, `gem`, `attr_ghunna`, `attr_qalqalah`, `attr_tafkheem`).

## From a flagged place to the book

When the app's own judge flags a place, it may show the learner the ruling at that place and where the books
state it: its `name_ar` or `name_en` from `rulings.jsonl`, and its page from `rule_citations.jsonl`: the work,
the edition, the volume and page (and bayt), the link and the row's status, exactly as the files have them (never translated, shortened or tidied). Which rule id a flag shows, which row and how it shows
are in `ref/engine.md` (the docs page's "Where the books state the rule"). The citation says where the
classical works state the ruling the engine implements; it does not say that the learner erred. The judgement is the app's, made on what the
model heard, and every flag is phrased as the app's reading, never as a ruling. Never write that the SDK or
Quran Lab found a mistake.

Facts to keep in mind when you build this:

- 44 of the 45 ids on phones resolve in `rulings.jsonl`; the 45th is `EMIT`. The engine's register has 63
  rulings, the file 62: the missing `R162_NAKHLUQKUM_NAQIS` (second wajh, 77:20) is on no phone of the
  dataset.
- The `citation` in `rulings.jsonl` names no print, and 9 of the 62 give no place at all. The page to show is
  in `rule_citations.jsonl`, one row per part of a citation, with a `status` that says how strong the
  evidence is: `quoted`, `bayt`, `on_cited_page` or `located` may show, each with its status in words; `candidate`, `not_found` and `note`
  never show as a page. 61 of the 62 rulings have such a row; `R112_STRIP_INITIAL_SHADDA` has none, so it shows
  its name alone. Never add a page or a print of your own, and never take one from memory.
- Where a noon sakinah ends a word and ر or ل begins the next (338 places, 2:5 among them), the geminated
  letter carries `R133_R160_IDGHAM_KAMIL`, not `R142_IDGHAM_BILA_GHUNNA` (which the phones carry only after
  a tanween). Show no citation at such a place, and tell the developer why.
- `register_reviewed.jsonl` uses the review's own rule ids (`R182_MUTTASIL` for the engine's
  `R185_MUTTASIL`): reach a ruling's reviewed rows through the register's review column (golden rows in
  `tests/goldens/`, each with its ayah), never by matching `rule_id`.

## Cautions

- **Lengths are prescriptions, not observations.** `allowed` is the legal set and `canonical` a default:
  never treat the canonical count as the only right one where the reciter has a choice (munfasil, 'aared,
  leen).
- **One reading per ayah.** The rows and `model.reference` are read from the ayah's start to its end with a
  stop there. A stop inside the ayah, rawm, ishmam and two ayat joined without a stop are generated with the
  engine; the dataset does not hold them.
- **Never write Quran text, phones or rule assignments from memory: take them from the reference.** No
  hand-typed Arabic in code or copy; the app passes surah and ayah numbers and reads the rest from the data.
