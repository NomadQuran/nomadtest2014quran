# Architecture rules

- Surah list recite-along renders the shared AyahCard with hidden actions and the learner's Quran display settings, so typography and translation rendering stay consistent with reading views.
- Quran vocabulary uses a bundled, attributed corpus-derived dataset and pure progression helpers; progress syncs through the shared learning-data mechanism so study and review use the same persistent records.
- Somali audio Tafsir (Sheikh Umal) uses a static, source-attributed lesson index streamed from the Cloudflare R2 public bucket; lookup checks labelled start and end boundaries, and a full lesson selector keeps recordings accessible without inventing coverage for uncertain source labels.
