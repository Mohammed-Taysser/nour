# Data sources

Everything the app shows comes from the sources below. They are downloaded **once, on a developer machine**, by `npm run data:fetch`, then turned into bundled assets by `npm run data:build`. The app makes no network requests.

- **Single source of truth:** [scripts/data/sources.ts](../scripts/data/sources.ts). Edit an entry there and every listing follows.
- **Fetch manifest:** `data/sources.json`, committed. It records each source's URL, fetch date and sha256, so upstream changes show up in `git diff`.
- **README table:** generated from the manifest by `npm run docs:sources`.

## Why not one source?

The ideal single source is the **Quranic Universal Library (QUL)** by Tarteel ([qul.tarteel.ai](https://qul.tarteel.ai)). It is the upstream of quran.com, and its layouts, scripts and fonts share ids. Its downloads need a signed-in account, though, so the pipeline uses public copies of the same data instead:

| Need | QUL resource | What we use instead (no login) |
| --- | --- | --- |
| 15-line page layout | Mushaf layout 10, "KFGQPC V2 1421H" | The same SQLite file, mirrored on GitHub |
| Word glyph codes + text | Quran script (QPC V2) | quran.com API v4 (`mushaf=1`), which serves QUL's data |
| Page fonts | QCF V2 fonts | nuqayah/qpc-fonts on GitHub (byte-identical to quran.com's copies) |

There is no MIT-licensed authentic Quran dataset, and there shouldn't be. KFGQPC and Tanzil allow free redistribution only **without modification**, with attribution. The app bundles every file unmodified.

## Sources

### 1. QCF V2 15-line Mushaf layout (QUL)

- **What:** `qpc-v2-15-lines.db`, SQLite.
  - Table `pages(page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number)`: 9,046 rows, 604 pages × 15 lines (pages 1–2 have 8 lines).
  - `line_type` is `ayah`, `surah_name` or `basmallah`.
- **How:** `https://raw.githubusercontent.com/blueheron786/quranic-universal-library-mushaf-layouts/main/qpc-v2-15-lines.db.zip`, unzipped.
- **Used for:**
  - which words sit on each line (by count);
  - which lines are surah headers or basmalas;
  - which lines are centered.
- **Why:** this is QUL's published layout for the 1421H print, the same one quran.com renders.
- **Caveat:** QUL counts "بَعْدَ مَا" as two words where quran.com stores one. That is why QUL's word ids drift from quran.com's, and the build accounts for it (see [data-pipeline.md](data-pipeline.md#line-placement)).

### 2. Verses and words by page (quran.com API v4)

- **What:** for each of the 604 pages, every verse with:
  - `text_uthmani`, `text_qpc_hafs`, `text_imlaei_simple`;
  - juz, hizb, rub el hizb, sajdah;
  - every word with `code_v2` (its glyph in the page font), `page_number`, `text_uthmani`, `text_qpc_hafs`.
- **How:** `GET https://api.quran.com/api/v4/verses/by_page/{page}?mushaf=1&words=true&per_page=50&fields=…&word_fields=…`. That's 604 requests, 6 in parallel, cached in `data/raw/qurancom/pages/NNN.json`.
- **Used for:**
  - glyph codes, which draw the page;
  - the canonical Uthmani text, used for copy and share;
  - QPC Hafs text, shown in the ayah sheet, the reader and search results;
  - Imlaei (modern spelling) text, which feeds search;
  - page, juz and hizb indexes.
- **Why:** the only public source of per-word V2 glyph codes. It is QUL's data served by Quran Foundation.

### 3. Surah metadata (quran.com API v4)

- **What:** names in Arabic and English, transliteration, revelation place and order, ayah count, page range, whether a basmala precedes the surah.
- **How:** `GET /chapters?language=ar` and `?language=en`.
- **Used for:** the index, headers and surah-name search.

### 4. Tafsir Al-Muyassar (التفسير الميسر)

- **What:** KFGQPC's simplified tafsir, quran.com resource 16.
- **How:** `GET /tafsirs/16/by_chapter/{surah}?per_page=50&page=N` for 114 surahs.
- **Notes:**
  - Some entries explain several ayahs together (for example 15:30–31). The API returns those only under the first ayah of the group.
  - The build assigns each ayah its group and stores the group bounds, and the ayah sheet shows "تفسير الآيات ٣٠–٣١".
  - HTML spans are stripped.
- **Why:** short, authoritative and widely used, and it suits a reading app.

### 5. Saheeh International (English)

- **What:** quran.com translation resource 20, one entry per ayah. Footnote markers (`<sup>`) are removed.
- **How:** `GET /quran/translations/20`.
- **Why:** the most widely read modern English translation, and quran.com's default.
- **License:** © Saheeh International (Al-Muntada Al-Islami). It is freely distributed by quran.com and Tanzil. **Confirm the terms before any commercial release.**

### 6. Tanzil simple-clean text (verification only)

- **What:** the Tanzil Project's verified plain text, `surah|ayah|text` per line.
- **How:** `https://tanzil.net/pub/download/index.php?quranType=simple-clean&outType=txt-2&agree=true`.
- **Used for:** a build-time cross-check only; it is **not shipped**.
  - Every ayah's imlaei text is compared word by word with Tanzil, using letter skeletons and ignoring the basmala Tanzil prefixes to ayah 1.
  - The build fails if any ayah differs by more than two words. Currently 3 ayahs have a single spelling variant.
- **License:** CC BY 3.0: verbatim copying, attribution, no changes.

### 7. KFGQPC QCF V2 page fonts

- **What:** 604 TrueType fonts, `QCF2001.ttf`–`QCF2604.ttf`, about 208MB in total.
  - Each font contains the words of exactly one page as ligature glyphs, designed so that every line fills the measure.
- **How:** `https://raw.githubusercontent.com/nuqayah/qpc-fonts/master/mushaf-v2/QCF2NNN.ttf`.
- **Why:** these are the official fonts for the 1421H print, and they are what makes the page identical to print. They are byte-identical to quran.com's own copies.
  - The smaller WOFF2 versions can't be loaded by React Native.
  - Subsetting is not allowed by the license.
- **License:** KFGQPC: free to use and redistribute; must not be modified, subset or sold.

### 8. KFGQPC Uthmanic Script HAFS v18

- **What:** a single Unicode font for Hafs text (about 240KB). Its digits render as ornamented ayah numbers.
- **How:** `https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.ttf`.
- **Used for:** the ayah sheet, the ayah-by-ayah reader, search results, surah headers, the basmala line and share images.
- **License:** KFGQPC, same terms as above.

## Refreshing the data

```bash
npm run data:fetch -- --force   # re-download everything
npm run data:build              # rebuild and re-verify
git diff data/sources.json      # see which sources changed upstream
npm run docs:sources            # refresh the README table
```

If the build fails after a refresh, the upstream data changed in a way the integrity checks catch. Read the reported problems before changing any assertion.
