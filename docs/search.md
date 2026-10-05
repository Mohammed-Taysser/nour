# Search

Users type Arabic as they normally would, with or without diacritics and in either modern or Mushaf spelling, and find the right ayahs. The displayed Quran text is never altered: search runs only on derived, normalized columns.

Code:

- [src/lib/arabic/normalize.ts](../src/lib/arabic/normalize.ts): normalization, shared with the data build.
- [src/features/search/queryParser.ts](../src/features/search/queryParser.ts): query syntax.
- [src/features/search/searchAyahs.ts](../src/features/search/searchAyahs.ts): ranking.
- [src/features/search/highlight.ts](../src/features/search/highlight.ts): highlighting.

## Normalization

Applied in this order:

1. **NFKD.** Splits hamza carriers into letter + mark (أ → ا + ٔ), folds Arabic presentation forms to base letters, and separates Latin accents (ā → a).
2. **Remove marks.** Harakat, shadda and sukun (U+064B–065F); dagger alef (U+0670); Quranic annotation marks and small high letters (U+0610–061A, U+06D6–06ED); extended marks (U+08D3–08FF); tatweel (U+0640).
3. **Remove** ayah-end (۝), rub el hizb (۞), sajdah (۩) and all digits.
4. **Fold letters:**
   - أ إ آ ٱ ٲ ٳ → ا
   - ى ی → ي
   - ة → ه
   - ؤ → و
   - ئ → ي
   - ک → ك
5. Lowercase Latin. Every other character becomes a space, and whitespace collapses.

Result: `الحَمْدُ لله`, `الحمد لله`, `الْحَمْدُ لِلَّهِ` and `ٱلْحَمْدُ لِلَّهِ` all become `الحمد لله`.

### Two spellings

The Mushaf's Uthmani spelling differs from modern (imlaei) spelling: الصلوة / الصلاة, الرحمٰن / الرحمن, ذٰلك / ذلك. So the index stores **both**:

- `imlaei`, from `text_imlaei_simple`;
- `uthmani`, from `text_uthmani` with the dagger alef dropped.

A query matches either column, so both `الصلاة` and `الصلوة` find 2:3. English queries search the `en` column (Saheeh International).

## Query syntax

| Input | Meaning |
| --- | --- |
| `2:255`, `٢:٢٥٥`, `2/255` | Jump to an ayah |
| `سورة 18`, `surah 18` | Jump to a surah |
| `جزء 30`, `الجزء ٣٠`, `juz 30` | Jump to a juz |
| `صفحة 50`, `ص ٥٠`, `page 50` | Jump to a page |
| `36` | Offers surah 36, page 36 and juz… (where valid) |
| `"رب العالمين"` | Exact phrase only |
| any other text | Words, ranked (below), plus matching surah names |

## Ranking

The ids from each stage are merged in order without duplicates:

1. **Phrase:** the words appear in sequence, and the last may be a prefix (FTS5 `"الحمد لله"*`).
2. **All words:** every word appears as a prefix, in any order (FTS5, `bm25` with English weighted 0.6).
3. **Anywhere:** every word appears inside a word (`LIKE '%…%'`). This catches attached prefixes and suffixes, such as `رحمته` inside `برحمته`.

Surah names match `surahs.name_search`, which holds the normalized Arabic name, "سورة …", the transliterations and the English name. A leading "سورة"/"surah" in the query is ignored.

The web build's SQLite has no FTS5. Search detects this once and uses LIKE for stages 1 and 3, so every match is still found and only the ranking is simpler.

## Highlighting

Results are rendered word by word from `words.text_hafs`. A word is highlighted when its normalized form (`words.text_search`) contains a query token, or when their **letter skeletons** match. The skeleton drops ا و ي ء, so `الصلاة` lights up `ٱلصَّلَوٰةَ`. The displayed text itself is never modified.

## Tests

- `src/lib/arabic/__tests__/normalize.test.ts`
- `src/features/search/__tests__/*.test.ts`

The search integration tests run against the built `quran.db`, and are skipped when it hasn't been built.
