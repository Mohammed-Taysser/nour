# Data pipeline

```
data:fetch                         data:build
──────────                         ──────────
sources.ts ──► data/raw/  ──────►  integrity checks ──► assets/db/quran.db
           └─► data/sources.json   line placement   ──► assets/fonts/qcf-v2/p001–p604.ttf
                                   width check      ──► assets/fonts/UthmanicHafs.ttf
                                                    ──► src/features/mushaf/fonts.generated.ts
                                                    ──► src/db/version.generated.ts
```

Both scripts are plain TypeScript run with `tsx`. They use Node 24's built-in `node:sqlite` and `opentype.js` to read fonts, and they need no native dependencies. The Arabic normalization they apply comes from the **same module the app uses** ([src/lib/arabic/normalize.ts](../src/lib/arabic/normalize.ts)), so build-time and query-time search text always agree.

## Fetch — [scripts/data/fetch.ts](../scripts/data/fetch.ts)

- Downloads are cached: a file already in `data/raw/` is skipped unless you pass `--force`.
- Retries up to four times, with exponential backoff.
- Writes `data/sources.json`: one entry per source with its sha256 (directory sources get one combined hash). Each entry keeps its original `fetchedAt` while the content is unchanged.

```
data/raw/
  layout/qpc-v2-15-lines.db
  qurancom/pages/001.json … 604.json
  qurancom/chapters-ar.json, chapters-en.json
  qurancom/tafsir-muyassar/001.json … 114.json
  qurancom/translation-saheeh.json
  tanzil/quran-simple-clean.txt
  fonts/qcf-v2/QCF2001.ttf … QCF2604.ttf
  fonts/UthmanicHafs1Ver18.ttf
```

## Build — [scripts/data/build.ts](../scripts/data/build.ts)

### Integrity checks

The build **exits non-zero** if any of these fail:

| Check | Expectation |
| --- | --- |
| Ayahs, surahs | 6,236 ayahs with ids 1…6236 and no gaps; 114 surahs; each surah's ayah count matches its metadata |
| Words | Positions are contiguous in every ayah, and each ayah ends with an ayah-end marker |
| Pages | 604 pages; 15 lines each (8 on pages 1–2) |
| Line placement | Every "ayah" line receives exactly its QUL word count, and no words are left over on any page |
| Glyphs | Every glyph exists in its page font |
| Line width | Every line is under 16.2 em in its page font (print lines measure 15.3–16.0 em) |
| Translation / tafsir | Translation has 6,236 entries; every ayah resolves to a tafsir entry or group |
| Tanzil cross-check | Same ayah order; no ayah differs from Tanzil by more than 2 words (letter skeletons, Tanzil's basmala prefix removed) |
| Database | `pages` 604 rows, `juzs` 30, `rubs` 240; FTS smoke test "الْحَمْدُ لِلَّهِ رَبِّ" → 1:2 |

### Line placement

The two sources disagree about which line some words sit on, so the build:

1. **Takes line contents from QUL.** Each QUL "ayah" line has a word count (`last_word_id − first_word_id + 1`). Words are dealt onto lines in reading order. A quran.com word whose text is "بَعْدَ مَا" counts as two QUL words, because QUL splits it and quran.com does not.
2. **Measures every line** with its page font (the sum of glyph advance widths ÷ units per em). If a line exceeds 16.2 em, its last word moves to the next line. This currently repairs one line: page 27, line 14.
3. **Asserts** every line fits, and logs the pages where quran.com's own `line_number` differs. Currently those are 177, 254, 400, 443 and 589, where quran.com's placement produces lines that are too wide or out of order.

The widest line on each page is stored as `pages.max_line_em`, and the renderer uses it to choose a font size.

### Database schema (`assets/db/quran.db`, about 21MB)

| Table | Contents |
| --- | --- |
| `meta(key, value)` | `schema_version`, `mushaf` |
| `surahs` | `id, name_ar, name_simple, name_complex, name_en, revelation_place, revelation_order, bismillah_pre, ayah_count, page_start, page_end, name_search` |
| `ayahs` | `id, surah, ayah, page, page_end, juz, hizb, rub, sajdah, text_uthmani, text_hafs, text_imlaei, text_search, text_search_uthmani` |
| `words` | `id, ayah_id, position, page, line, is_end, glyph, text_uthmani, text_hafs, text_search` |
| `page_lines` | `page, line, type ('ayah'\|'surah_name'\|'basmala'), centered, first_word, last_word, surah` |
| `pages` | `page, first_ayah, last_ayah, juz, hizb, max_line_em` |
| `juzs`, `rubs` | First ayah and start page of each juz and rub el hizb |
| `tafsir_muyassar` | `ayah_id, first_ayah_id, last_ayah_id, text` (grouped ayahs share text) |
| `translation_en` | `ayah_id, text` |
| `ayah_fts` | FTS5 (`imlaei, uthmani, en`), `rowid = ayahs.id`, `unicode61`, prefix indexes 2 and 3 |

How the text columns are used:

- `text_*` columns hold canonical text and are **never normalized**.
- `*_search` columns are derived with `normalizeArabic`.
- Copy and share use `text_uthmani`, which renders in any font.
- In-app display uses `text_hafs` with the Uthmanic Hafs font.

### Versioning on device

The build hashes `quran.db` into `src/db/version.generated.ts`. On first launch, the app copies the bundled DB to `quran-<hash>.db` and deletes older copies ([src/db/QuranDb.tsx](../src/db/QuranDb.tsx)). A data update therefore never mixes with a stale copy, and user data lives in a separate `user.db`.

### Generated files (not in git)

| File | Why it is generated |
| --- | --- |
| `assets/db/quran.db` | Built from raw data |
| `assets/fonts/qcf-v2/pNNN.ttf`, `UthmanicHafs.ttf` | Copied unmodified (license) |
| `src/features/mushaf/fonts.generated.ts` | Metro needs a static `require()` for each of the 604 fonts |
| `src/db/version.generated.ts` | DB content hash |

`.easignore` uploads these to EAS even though git ignores them.

## Changing the Mushaf edition

The pipeline is written for one layout, but the steps are generic. For example, to switch to QCF V1 (1405H) or the V4 (1441H) print:

1. Add the layout DB (blueheron786's repo has `qpc-v1-15-lines.db`) and the matching fonts (`nuqayah/qpc-fonts/mushaf`, `mushaf-v4-hafs`) in `sources.ts` and `fetch.ts`.
2. Fetch words with the matching quran.com `mushaf` id (2 = QCF V1) and glyph field (`code_v1`).
3. Re-check the line-placement rule (the merged-word cases) and the width bound against the new fonts. The build's assertions tell you when they don't hold.
