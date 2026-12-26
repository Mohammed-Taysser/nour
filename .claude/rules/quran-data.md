---
paths:
  - "data/**"
  - "scripts/data/**"
  - "assets/**"
  - "src/db/**"
  - "src/features/mushaf/**"
  - "src/features/search/**"
  - "src/features/share/**"
  - "src/lib/arabic/**"
---

# Quran data

Source: [data-pipeline](../../docs/data-pipeline.md), [data-sources](../../docs/data-sources.md), [search](../../docs/search.md). Reviewer: `quran-data-reviewer`.

A mistake here puts a wrong word in front of someone reading the Quran. When unsure, stop and ask.

- **Never type, correct or reformat Quran text.** Read it from the database, including the basmala.
- `text_hafs` is for display with the Hafs font. `text_uthmani` is for copied and shared text. `words.glyph` is only for page fonts.
- Search uses the derived `*_search` columns. Never show them.
- Fonts and text are bundled exactly as published. Never subset, convert or rename glyphs.
- **If an integrity check fails, the data is wrong until proven otherwise.** Find the cause. Never loosen the check.
- Don't edit `data/raw/`, `data/sources.json`, `*.db` or `*.generated.ts` by hand.
- **A new source needs its licence first:** may we bundle it, for free and paid apps, and who must be credited? Write the answer in data-sources.md with a link.
- Tafsir, translations and adhkar are credited by edition and shown unchanged.
- After changing `normalize.ts` or the build, run `npm run data:build` and then the search tests.
