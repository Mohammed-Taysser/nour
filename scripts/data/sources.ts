/**
 * Every external resource the data pipeline downloads. This list is the single
 * source of truth for README/docs "Data sources" and for data/sources.json.
 *
 * Nothing here is fetched by the app at runtime; the pipeline runs on a
 * developer machine and the results are bundled into the app.
 */

export const QURAN_API = 'https://api.quran.com/api/v4';

/** quran.com mushaf id 1 = KFGQPC QCF V2 (1421H print). */
export const QURAN_API_MUSHAF_V2 = 1;
export const TAFSIR_MUYASSAR_ID = 16;
export const TRANSLATION_SAHEEH_ID = 20;

export const PAGE_COUNT = 604;

export type Source = {
  key: string;
  name: string;
  provider: string;
  url: string;
  usedFor: string;
  why: string;
  license: string;
};

export const SOURCES: Source[] = [
  {
    key: 'layout',
    name: 'QCF V2 (1421H) 15-line Mushaf layout',
    provider: 'Quranic Universal Library (Tarteel), via GitHub mirror',
    url: 'https://github.com/blueheron786/quranic-universal-library-mushaf-layouts',
    usedFor: 'Which words sit on each of the 15 lines of every page, line types (ayah / surah name / basmala) and centered lines.',
    why: 'The same layout QUL publishes as resource 10, available without a login. quran.com line numbers are wrong on a few pages; this layout is verified at build time by measuring every line with its page font.',
    license: 'QUL data, free to use with attribution to QUL / Tarteel.',
  },
  {
    key: 'words',
    name: 'Verses and words by page (mushaf=1, QCF V2)',
    provider: 'Quran.com API v4 (Quran Foundation)',
    url: `${QURAN_API}/verses/by_page/{page}?mushaf=${QURAN_API_MUSHAF_V2}`,
    usedFor: 'Per-word V2 glyph codes and page numbers, Uthmani / QPC Hafs / Imlaei text, juz, hizb, rub, sajdah.',
    why: 'Upstream of QUL and public without a login; the only public source of per-word V2 glyph codes.',
    license: 'Quran text by KFGQPC; data served by Quran Foundation. Text must not be altered.',
  },
  {
    key: 'chapters',
    name: 'Surah metadata (Arabic + English)',
    provider: 'Quran.com API v4',
    url: `${QURAN_API}/chapters?language={ar|en}`,
    usedFor: 'Surah names, transliteration, revelation place/order, ayah counts, page ranges.',
    why: 'Same ids and page numbering as the word data.',
    license: 'Quran Foundation, attribution.',
  },
  {
    key: 'tafsir',
    name: 'Tafsir Al-Muyassar (التفسير الميسر)',
    provider: 'Quran.com API v4 (tafsir 16), King Fahd Complex',
    url: `${QURAN_API}/tafsirs/${TAFSIR_MUYASSAR_ID}/by_chapter/{surah}`,
    usedFor: 'Offline Arabic tafsir per ayah.',
    why: 'Short, authoritative, widely used simplified tafsir by KFGQPC.',
    license: 'KFGQPC; free distribution unaltered, with attribution.',
  },
  {
    key: 'translation',
    name: 'Saheeh International (English)',
    provider: 'Quran.com API v4 (translation 20)',
    url: `${QURAN_API}/quran/translations/${TRANSLATION_SAHEEH_ID}`,
    usedFor: 'Offline English translation per ayah.',
    why: 'The most widely used modern English translation; the default on quran.com.',
    license:
      '© Saheeh International (Al-Muntada Al-Islami). Freely distributed by quran.com and Tanzil; confirm terms before any commercial release.',
  },
  {
    key: 'tanzil',
    name: 'Tanzil Quran text (simple-clean)',
    provider: 'Tanzil Project',
    url: 'https://tanzil.net/pub/download/index.php?quranType=simple-clean&outType=txt-2&agree=true',
    usedFor: 'Build-time integrity check only (not shipped).',
    why: 'Independent, heavily verified text used to cross-check ayah counts and wording.',
    license: 'CC BY 3.0 — verbatim copying permitted, changes not allowed, attribution required.',
  },
  {
    key: 'fonts-qcf-v2',
    name: 'KFGQPC QCF V2 page fonts (QCF2001–QCF2604)',
    provider: 'King Fahd Glorious Quran Printing Complex, via GitHub nuqayah/qpc-fonts',
    url: 'https://github.com/nuqayah/qpc-fonts/tree/master/mushaf-v2',
    usedFor: 'Rendering each Mushaf page exactly like the 1421H print (one font per page).',
    why: 'Official KFGQPC fonts; byte-identical to the copies quran.com serves.',
    license: 'KFGQPC: free to use and redistribute; must not be modified, subset or sold.',
  },
  {
    key: 'font-hafs',
    name: 'KFGQPC Uthmanic Script HAFS v18',
    provider: 'King Fahd Glorious Quran Printing Complex, via Quran.com font CDN',
    url: 'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.ttf',
    usedFor: 'Ayah-by-ayah reader, basmala and surah headers, share images.',
    why: 'Matches the QPC Hafs text encoding; same font family as the printed Mushaf.',
    license: 'KFGQPC: free to use and redistribute; must not be modified or sold.',
  },
];
