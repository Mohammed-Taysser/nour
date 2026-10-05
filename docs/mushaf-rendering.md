# Mushaf rendering

Pages are drawn exactly like the KFGQPC 1421H print using the **QCF V2 page fonts**. Each of the 604 fonts contains the words of one page as single glyphs, already shaped and justified for their line. "Text" on a page is a run of private code points (`words.glyph`) that only that page's font can draw.

Code: [src/features/mushaf/](../src/features/mushaf/) and the reader at [src/app/mushaf/[page].tsx](../src/app/mushaf/[page].tsx).

## A page

[MushafPage.tsx](../src/features/mushaf/MushafPage.tsx) renders, from top to bottom:

- **Running header:** the surah of the page's first ayah, and its juz, in small muted UI text, as in print.
- **15 lines**, each `lineHeight` tall:
  - `ayah`: a row of word `Text`s in the page font. Full lines use `justifyContent: space-between`; `centered` lines (surah endings, pages 1–2) are centered.
  - `surah_name`: [SurahHeader](../src/features/mushaf/SurahHeader.tsx), a thin double frame with diamond finials and "سُورَةُ …" in the Hafs font.
  - `basmala`: the basmala in the Hafs font.
- **Footer:** the page number.

Pages 1–2 have 8 lines and are vertically centered.

### Sizing — [layout.ts](../src/features/mushaf/layout.ts)

Print lines measure 15.3–16.0 em in their own font. The build stores each page's widest line in `pages.max_line_em`.

- `fontSize = min(width / max(16, max_line_em), lineHeight / 1.75)`
- `lineHeight = (height − header − footer) / 15`
- On tablets and in landscape, the text block keeps print proportions and is centered (at most 720pt wide).

### Fonts — [pageFonts.ts](../src/features/mushaf/pageFonts.ts)

- `fonts.generated.ts` holds a static `require()` for every page font.
- `loadPageFont(page)` registers `QCF2_P{page}` through `expo-font` on demand.
- The reader preloads the current page ±2. A page draws nothing until its font is ready, so you never see a fallback font.

### RTL paging

Mushaf pages always turn right-to-left, whatever the UI language:

- **Native, Arabic UI:** a horizontal `FlatList` in an RTL app puts page 1 on the right.
- **Native, English UI (LTR):** the list is `inverted`, and word rows use `row-reverse`.
- **Web:** react-native-web mis-scrolls RTL lists, so the list is LTR + `inverted`, and each page sets `direction: rtl`.

### Interaction

| Gesture | Result |
| --- | --- |
| Tap a word | Highlights all words of its ayah (soft accent background) and opens the **ayah sheet** (`/ayah/[id]`): text, copy, share, image, bookmark, tafsir, translation |
| Long-press a word | Opens the **share sheet** for that ayah (range, options, text or image) |
| Tap empty space | Shows or hides the reading chrome: back, surah · juz · page, bookmark, ayah-by-ayah view |
| Swipe | Turns the page. Once the page settles, the reader saves last-read, logs the page as read today and advances the Khatmah if pages are read in order |

Each glyph `Text` carries `accessibilityLabel = text_hafs`, so screen readers read the real word instead of a private code point.

### Copy and share

Copy and share always use `ayahs.text_uthmani`, which is standard Unicode that renders in any app. They never use glyph codes. See [src/features/share/formatAyahs.ts](../src/features/share/formatAyahs.ts):

```
ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ … ﴿٢٥٥﴾
[سورة البقرة: ٢٥٥]
```

## Visual QA checklist

Compare with [quran.com](https://quran.com) in Mushaf mode, or with a printed 1421H Mushaf:

- Pages 1, 2 (opening frame), 50 (surah start at the top), 187 (At-Tawbah, no basmala), 604 (three surahs).
- Pages 27, 177, 254, 400, 443, 589, where line placement was repaired or differs from quran.com (see [data-pipeline.md](data-pipeline.md#line-placement)).
