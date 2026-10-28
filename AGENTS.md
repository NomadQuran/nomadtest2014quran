# Architecture rules

- Surah list recite-along renders the shared AyahCard with hidden actions and the learner's Quran display settings, so typography and translation rendering stay consistent with reading views.
- Quran vocabulary uses a bundled, attributed corpus-derived dataset and pure progression helpers; progress syncs through the shared learning-data mechanism so study and review use the same persistent records.- Somali audio Tafsir (Sheikh Umal) is a static lesson index mapped by start surah/ayah and streamed from the Cloudflare R2 public bucket, because archive.org streaming is too slow.
