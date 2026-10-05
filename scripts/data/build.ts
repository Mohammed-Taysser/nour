/**
 * Builds the bundled, read-only database and font assets from data/raw/.
 *
 *   npm run data:build
 *
 * Outputs:
 *   assets/db/quran.db                    SQLite database (see docs/data-pipeline.md)
 *   assets/fonts/qcf-v2/p001.ttf…p604.ttf  KFGQPC QCF V2 page fonts (unmodified)
 *   assets/fonts/UthmanicHafs.ttf          KFGQPC Uthmanic Hafs (unmodified)
 *   src/features/mushaf/fonts.generated.ts static require() map for Metro
 *
 * The build fails loudly when any integrity assertion does not hold.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import * as opentype from 'opentype.js';

import { normalizeArabic, tokenizeArabic } from '../../src/lib/arabic/normalize';
import { PAGE_COUNT } from './sources';

const ROOT = path.resolve(__dirname, '../..');
const RAW = path.join(ROOT, 'data/raw');
const OUT_DB = path.join(ROOT, 'assets/db/quran.db');
const OUT_FONTS = path.join(ROOT, 'assets/fonts');
const OUT_FONT_MAP = path.join(ROOT, 'src/features/mushaf/fonts.generated.ts');
const OUT_DB_VERSION = path.join(ROOT, 'src/db/version.generated.ts');

const AYAH_COUNT = 6236;
const SURAH_COUNT = 114;
const LINES_PER_PAGE = 15;

type ApiWord = {
  position: number;
  char_type_name: 'word' | 'end';
  code_v2: string;
  line_number: number;
  page_number: number;
  text_uthmani: string;
  text_qpc_hafs: string;
};
type ApiVerse = {
  id: number;
  verse_key: string;
  verse_number: number;
  juz_number: number;
  hizb_number: number;
  rub_el_hizb_number: number;
  page_number: number;
  sajdah_number: number | null;
  text_uthmani: string;
  text_qpc_hafs: string;
  text_imlaei_simple: string;
  words: ApiWord[];
};
type ApiChapter = {
  id: number;
  revelation_place: 'makkah' | 'madinah';
  revelation_order: number;
  bismillah_pre: boolean;
  name_simple: string;
  name_complex: string;
  name_arabic: string;
  verses_count: number;
  pages: [number, number];
  translated_name: { name: string };
};
type LayoutLine = {
  page_number: number;
  line_number: number;
  line_type: 'ayah' | 'surah_name' | 'basmallah';
  is_centered: number;
  first_word_id: number | '';
  last_word_id: number | '';
  surah_number: number | '';
};

const errors: string[] = [];
function assert(condition: unknown, message: string) {
  if (!condition) errors.push(message);
}
function failIfErrors(stage: string) {
  if (errors.length === 0) return;
  console.error(`✗ ${stage}: ${errors.length} problem(s)`);
  for (const e of errors.slice(0, 30)) console.error('  - ' + e);
  process.exit(1);
}

const pad3 = (n: number) => String(n).padStart(3, '0');
const readJson = async <T>(p: string) => JSON.parse(await readFile(path.join(RAW, p), 'utf8')) as T;

/** Strips HTML tags (tafsir spans, translation footnote markers). */
function stripHtml(html: string) {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function loadVerses() {
  const verses: ApiVerse[] = [];
  for (let page = 1; page <= PAGE_COUNT; page++) {
    const { verses: pageVerses } = await readJson<{ verses: ApiVerse[] }>(`qurancom/pages/${pad3(page)}.json`);
    for (const v of pageVerses) {
      // Ayahs spanning two pages appear on both; keep the first occurrence
      // (which starts on the earlier page) and append later words.
      const existing = verses.find((e) => e.id === v.id);
      if (existing) {
        for (const w of v.words) {
          if (!existing.words.some((x) => x.position === w.position)) existing.words.push(w);
        }
      } else {
        verses.push({ ...v, words: [...v.words] });
      }
    }
  }
  verses.sort((a, b) => a.id - b.id);
  for (const v of verses) v.words.sort((a, b) => a.position - b.position);
  return verses;
}

async function main() {
  console.log('Loading raw data…');
  const verses = await loadVerses();
  const chaptersAr = (await readJson<{ chapters: ApiChapter[] }>('qurancom/chapters-ar.json')).chapters;
  const chaptersEn = (await readJson<{ chapters: ApiChapter[] }>('qurancom/chapters-en.json')).chapters;
  const translation = (
    await readJson<{ translations: { verse_key: string; text: string }[] }>('qurancom/translation-saheeh.json')
  ).translations;
  // Al-Muyassar sometimes explains several ayahs in one entry; the API returns
  // it under the first ayah of the group only.
  const tafsir = new Map<string, string>();
  for (let s = 1; s <= SURAH_COUNT; s++) {
    const { tafsirs } = await readJson<{ tafsirs: { verse_key: string; text: string }[] }>(
      `qurancom/tafsir-muyassar/${pad3(s)}.json`,
    );
    for (const t of tafsirs) tafsir.set(t.verse_key, stripHtml(t.text));
  }
  const tanzil = (await readFile(path.join(RAW, 'tanzil/quran-simple-clean.txt'), 'utf8'))
    .split('\n')
    .filter((l) => /^\d+\|\d+\|/.test(l))
    .map((l) => {
      const [s, a, ...text] = l.split('|');
      return { key: `${s}:${a}`, text: text.join('|') };
    });

  const layoutDb = new DatabaseSync(path.join(RAW, 'layout/qpc-v2-15-lines.db'), { readOnly: true });
  const layout = layoutDb
    .prepare('SELECT * FROM pages ORDER BY page_number, line_number')
    .all() as unknown as LayoutLine[];
  layoutDb.close();

  // ── Assertions on the raw data ────────────────────────────────────────────
  console.log('Checking integrity…');
  assert(verses.length === AYAH_COUNT, `expected ${AYAH_COUNT} ayahs, got ${verses.length}`);
  assert(chaptersAr.length === SURAH_COUNT, `expected ${SURAH_COUNT} surahs, got ${chaptersAr.length}`);
  assert(translation.length === AYAH_COUNT, `translation has ${translation.length} ayahs`);
  assert(tafsir.has('1:1') && tafsir.size > 5000, `tafsir has only ${tafsir.size} entries`);
  assert(tanzil.length === AYAH_COUNT, `tanzil has ${tanzil.length} ayahs`);
  verses.forEach((v, i) => assert(v.id === i + 1, `ayah id gap at index ${i} (${v.verse_key})`));
  for (const c of chaptersAr) {
    const n = verses.filter((v) => v.verse_key.startsWith(`${c.id}:`)).length;
    assert(n === c.verses_count, `surah ${c.id}: ${n} ayahs, expected ${c.verses_count}`);
  }

  // Words get sequential ids in reading order.
  type Word = ApiWord & { id: number; ayahId: number };
  const words: Word[] = [];
  for (const v of verses) {
    v.words.forEach((w, i) => {
      assert(w.position === i + 1, `${v.verse_key}: word position gap at ${i + 1}`);
      words.push({ ...w, id: words.length + 1, ayahId: v.id });
    });
    assert(v.words.at(-1)?.char_type_name === 'end', `${v.verse_key}: last word is not an ayah-end marker`);
  }

  const pages = new Set(layout.map((l) => l.page_number));
  assert(pages.size === PAGE_COUNT, `layout has ${pages.size} pages`);
  for (const p of pages) {
    const n = layout.filter((l) => l.page_number === p).length;
    assert(p <= 2 ? n === 8 : n === LINES_PER_PAGE, `page ${p} has ${n} lines`);
  }

  // ── Line placement ───────────────────────────────────────────────────────
  // Lines come from the QUL layout: each "ayah" line holds a known number of
  // QUL words. quran.com stores "بَعْدَ مَا" as one word where QUL has two
  // (the source of QUL's word-id drift), so that word counts twice.
  // quran.com's own line_number is wrong on a few pages (400, 443, 589); the
  // per-line glyph widths measured below confirm QUL's placement.
  const qulUnits = (w: ApiWord) => (normalizeArabic(w.text_uthmani) === 'بعد ما' ? 2 : 1);
  const lineKey = (page: number, line: number) => page * 100 + line;
  const wordsByLine = new Map<number, Word[]>();
  const qcDiffPages = new Set<number>();
  {
    const byPage = new Map<number, Word[]>();
    for (const w of words) {
      if (!byPage.has(w.page_number)) byPage.set(w.page_number, []);
      byPage.get(w.page_number)!.push(w);
    }
    for (const p of pages) {
      const pageWords = byPage.get(p) ?? [];
      const ayahLines = layout.filter((l) => l.page_number === p && l.line_type === 'ayah');
      let i = 0;
      for (const l of ayahLines) {
        const target = Number(l.last_word_id) - Number(l.first_word_id) + 1;
        const onLine: Word[] = [];
        let units = 0;
        while (units < target && i < pageWords.length) {
          units += qulUnits(pageWords[i]);
          onLine.push(pageWords[i++]);
        }
        assert(units === target, `page ${p} line ${l.line_number}: ${units} QUL words, expected ${target}`);
        for (const w of onLine) {
          if (w.line_number !== l.line_number) qcDiffPages.add(p);
          w.line_number = l.line_number;
        }
        wordsByLine.set(lineKey(p, l.line_number), onLine);
      }
      assert(i === pageWords.length, `page ${p}: ${pageWords.length - i} words left after the last line`);
    }
  }

  // ── Width check and repair ───────────────────────────────────────────────
  // Every full line of the 1421H print measures 15.3–16.0 em in its page font.
  // If a line overflows, its last word belongs on the next line: move it.
  const MAX_LINE_EM = 16.2;
  const lineEm = new Map<number, number>();
  const repairedLines: string[] = [];
  for (const p of pages) {
    const buf = await readFile(path.join(RAW, `fonts/qcf-v2/QCF2${pad3(p)}.ttf`));
    const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    const wordEm = (w: Word) => {
      let units = 0;
      for (const ch of w.code_v2) {
        if (ch === ' ') continue;
        const g = font.charToGlyph(ch);
        assert(g.index !== 0, `page ${p}: glyph U+${ch.codePointAt(0)!.toString(16)} missing from the page font`);
        units += g.advanceWidth ?? 0;
      }
      return units / font.unitsPerEm;
    };
    const lines = layout.filter((l) => l.page_number === p && l.line_type === 'ayah').map((l) => l.line_number);
    const width = (line: number) => (wordsByLine.get(lineKey(p, line)) ?? []).reduce((a, w) => a + wordEm(w), 0);
    for (let i = 0; i < lines.length - 1; i++) {
      const here = wordsByLine.get(lineKey(p, lines[i]))!;
      const next = wordsByLine.get(lineKey(p, lines[i + 1]))!;
      while (width(lines[i]) > MAX_LINE_EM && here.length > 1) {
        const moved = here.pop()!;
        moved.line_number = lines[i + 1];
        next.unshift(moved);
        repairedLines.push(`${p}:${lines[i]}`);
      }
    }
    for (const line of lines) {
      const em = width(line);
      lineEm.set(lineKey(p, line), em);
      assert(em < MAX_LINE_EM, `page ${p} line ${line} is ${em.toFixed(2)} em wide`);
    }
  }

  // Tanzil cross-check: same ayahs with the same wording once normalized.
  // Imlaei and Tanzil "simple" differ in a few spelling conventions, so we
  // compare letter skeletons and allow at most two differing words per ayah.
  // Letter skeleton: drop alef, waw, ya and hamza, where spelling conventions differ.
  const skeleton = (s: string) => tokenizeArabic(s).map((t) => t.replace(/[\u0627\u0648\u064A\u0621]/g, ''));
  const basmala = skeleton('بسم الله الرحمن الرحيم');
  /** Words in `a` or `b` that are not part of their longest common subsequence. */
  const wordDistance = (a: string[], b: string[]) => {
    const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    return Math.max(a.length, b.length) - dp[a.length][b.length];
  };
  let tanzilDiffs = 0;
  verses.forEach((v, i) => {
    const t = tanzil[i];
    assert(t?.key === v.verse_key, `tanzil order mismatch at ${v.verse_key}`);
    const a = skeleton(v.text_imlaei_simple);
    let b = skeleton(t.text);
    // Tanzil prefixes ayah 1 of every surah except 1 and 9 with the basmala.
    const [surah] = v.verse_key.split(':').map(Number);
    if (v.verse_number === 1 && surah !== 1 && surah !== 9 && basmala.every((tok, j) => b[j] === tok)) {
      b = b.slice(basmala.length);
    }
    const differing = wordDistance(a, b);
    if (differing > 0) tanzilDiffs++;
    assert(differing <= 2, `${v.verse_key} differs from Tanzil in ${differing} words`);
  });
  failIfErrors('integrity');
  console.log(`  ✓ ${verses.length} ayahs, ${words.length} words, ${layout.length} lines, ${pages.size} pages`);
  console.log(`  ✓ Lines placed from the QUL layout (quran.com line numbers differ on pages ${[...qcDiffPages].join(', ')})`);
  console.log(`  ✓ Every line fits ${MAX_LINE_EM} em (overflow repaired on ${repairedLines.join(', ') || 'no lines'})`);
  console.log(`  ✓ Tanzil cross-check (${tanzilDiffs} ayahs with a one-word spelling variant)`);

  // ── Write the database ───────────────────────────────────────────────────
  console.log('Writing assets/db/quran.db…');
  await mkdir(path.dirname(OUT_DB), { recursive: true });
  await rm(OUT_DB, { force: true });
  const db = new DatabaseSync(OUT_DB);
  db.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA page_size = 4096;

    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

    CREATE TABLE surahs (
      id INTEGER PRIMARY KEY,
      name_ar TEXT NOT NULL,
      name_simple TEXT NOT NULL,
      name_complex TEXT NOT NULL,
      name_en TEXT NOT NULL,
      revelation_place TEXT NOT NULL,
      revelation_order INTEGER NOT NULL,
      bismillah_pre INTEGER NOT NULL,
      ayah_count INTEGER NOT NULL,
      page_start INTEGER NOT NULL,
      page_end INTEGER NOT NULL,
      name_search TEXT NOT NULL
    );

    CREATE TABLE ayahs (
      id INTEGER PRIMARY KEY,
      surah INTEGER NOT NULL REFERENCES surahs(id),
      ayah INTEGER NOT NULL,
      page INTEGER NOT NULL,
      page_end INTEGER NOT NULL,
      juz INTEGER NOT NULL,
      hizb INTEGER NOT NULL,
      rub INTEGER NOT NULL,
      sajdah INTEGER,
      text_uthmani TEXT NOT NULL,
      text_hafs TEXT NOT NULL,
      text_imlaei TEXT NOT NULL,
      text_search TEXT NOT NULL,
      text_search_uthmani TEXT NOT NULL,
      UNIQUE (surah, ayah)
    );
    CREATE INDEX ayahs_page ON ayahs(page);
    CREATE INDEX ayahs_juz ON ayahs(juz);

    CREATE TABLE words (
      id INTEGER PRIMARY KEY,
      ayah_id INTEGER NOT NULL REFERENCES ayahs(id),
      position INTEGER NOT NULL,
      page INTEGER NOT NULL,
      line INTEGER NOT NULL,
      is_end INTEGER NOT NULL,
      glyph TEXT NOT NULL,
      text_uthmani TEXT NOT NULL,
      text_hafs TEXT NOT NULL,
      text_search TEXT NOT NULL
    );
    CREATE INDEX words_ayah ON words(ayah_id);
    CREATE INDEX words_page ON words(page, line);

    CREATE TABLE page_lines (
      page INTEGER NOT NULL,
      line INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('ayah', 'surah_name', 'basmala')),
      centered INTEGER NOT NULL,
      first_word INTEGER,
      last_word INTEGER,
      surah INTEGER,
      PRIMARY KEY (page, line)
    );

    CREATE TABLE pages (
      page INTEGER PRIMARY KEY,
      first_ayah INTEGER NOT NULL,
      last_ayah INTEGER NOT NULL,
      juz INTEGER NOT NULL,
      hizb INTEGER NOT NULL,
      -- Widest ayah line in em of the page font (sum of glyph advances).
      -- The renderer sizes the font so this line fits the screen width.
      max_line_em REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE juzs (
      juz INTEGER PRIMARY KEY,
      first_ayah INTEGER NOT NULL,
      last_ayah INTEGER NOT NULL,
      page_start INTEGER NOT NULL
    );

    CREATE TABLE rubs (
      rub INTEGER PRIMARY KEY,
      first_ayah INTEGER NOT NULL,
      page_start INTEGER NOT NULL
    );

    -- One row per ayah; grouped ayahs share text and carry the group bounds.
    CREATE TABLE tafsir_muyassar (
      ayah_id INTEGER PRIMARY KEY,
      first_ayah_id INTEGER NOT NULL,
      last_ayah_id INTEGER NOT NULL,
      text TEXT NOT NULL
    );
    CREATE TABLE translation_en (ayah_id INTEGER PRIMARY KEY, text TEXT NOT NULL);

    -- rowid = ayahs.id. imlaei: modern spelling (الصلاة); uthmani: Mushaf
    -- spelling (الصلوة); en: Saheeh International. All normalized.
    CREATE VIRTUAL TABLE ayah_fts USING fts5(
      imlaei,
      uthmani,
      en,
      tokenize = 'unicode61 remove_diacritics 2',
      prefix = '2 3'
    );
  `);

  db.exec('BEGIN');
  const insertSurah = db.prepare(`INSERT INTO surahs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const c of chaptersAr) {
    const en = chaptersEn.find((e) => e.id === c.id)!;
    const nameSearch = [c.name_arabic, c.translated_name.name, en.name_simple, en.name_complex, en.translated_name.name]
      .map((n) => normalizeArabic(n.replace(/[-'ʿʾ’`]/g, '')))
      .join(' | ');
    insertSurah.run(
      c.id,
      c.name_arabic,
      en.name_simple,
      en.name_complex,
      en.translated_name.name,
      c.revelation_place,
      c.revelation_order,
      c.bismillah_pre ? 1 : 0,
      c.verses_count,
      c.pages[0],
      c.pages[1],
      nameSearch,
    );
  }

  const insertAyah = db.prepare(`INSERT INTO ayahs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const translationByKey = new Map(translation.map((t) => [t.verse_key, stripHtml(t.text)]));
  const insertTafsir = db.prepare(`INSERT INTO tafsir_muyassar VALUES (?,?,?,?)`);
  // Resolve tafsir groups: an ayah without its own entry belongs to the group
  // started by the closest previous ayah in the same surah.
  const tafsirGroup = new Map<number, { first: number; text: string }>();
  for (const v of verses) {
    const own = tafsir.get(v.verse_key);
    const prev = tafsirGroup.get(v.id - 1);
    const sameSurah = v.verse_number > 1;
    if (own !== undefined) tafsirGroup.set(v.id, { first: v.id, text: own });
    else if (prev && sameSurah) tafsirGroup.set(v.id, prev);
    else errors.push(`${v.verse_key} has no tafsir`);
  }
  const groupLast = new Map<number, number>();
  for (const [id, g] of tafsirGroup) groupLast.set(g.first, Math.max(groupLast.get(g.first) ?? 0, id));
  const insertTranslation = db.prepare(`INSERT INTO translation_en VALUES (?,?)`);
  for (const v of verses) {
    const [surah] = v.verse_key.split(':').map(Number);
    insertAyah.run(
      v.id,
      surah,
      v.verse_number,
      v.words[0].page_number,
      v.words.at(-1)!.page_number,
      v.juz_number,
      v.hizb_number,
      v.rub_el_hizb_number,
      v.sajdah_number,
      v.text_uthmani.trim(),
      v.text_qpc_hafs.trim(),
      v.text_imlaei_simple.trim(),
      normalizeArabic(v.text_imlaei_simple),
      normalizeArabic(v.text_uthmani),
    );
    const g = tafsirGroup.get(v.id)!;
    insertTafsir.run(v.id, g.first, groupLast.get(g.first)!, g.text);
    insertTranslation.run(v.id, translationByKey.get(v.verse_key)!);
  }

  const insertWord = db.prepare(`INSERT INTO words VALUES (?,?,?,?,?,?,?,?,?,?)`);
  for (const w of words) {
    insertWord.run(
      w.id,
      w.ayahId,
      w.position,
      w.page_number,
      w.line_number,
      w.char_type_name === 'end' ? 1 : 0,
      w.code_v2,
      w.text_uthmani.trim(),
      w.text_qpc_hafs.trim(),
      w.char_type_name === 'end' ? '' : normalizeArabic(w.text_uthmani),
    );
  }

  const insertLine = db.prepare(`INSERT INTO page_lines VALUES (?,?,?,?,?,?,?)`);
  for (const l of layout) {
    insertLine.run(
      l.page_number,
      l.line_number,
      l.line_type === 'basmallah' ? 'basmala' : l.line_type,
      l.is_centered,
      wordsByLine.get(lineKey(l.page_number, l.line_number))?.[0].id ?? null,
      wordsByLine.get(lineKey(l.page_number, l.line_number))?.at(-1)!.id ?? null,
      l.surah_number === '' ? null : l.surah_number,
    );
  }

  db.exec(`
    INSERT INTO pages
      SELECT p.page, p.first_ayah, p.last_ayah, a.juz, a.hizb, 0
      FROM (SELECT page, MIN(ayah_id) AS first_ayah, MAX(ayah_id) AS last_ayah FROM words GROUP BY page) p
      JOIN ayahs a ON a.id = p.first_ayah;
    INSERT INTO juzs
      SELECT juz, MIN(id), MAX(id), MIN(page) FROM ayahs GROUP BY juz;
    INSERT INTO rubs
      SELECT rub, MIN(id), MIN(page) FROM ayahs GROUP BY rub;
    INSERT INTO ayah_fts(rowid, imlaei, uthmani, en)
      SELECT a.id, a.text_search, a.text_search_uthmani, t.text
      FROM ayahs a JOIN translation_en t ON t.ayah_id = a.id;
  `);

  const setLineEm = db.prepare(`UPDATE pages SET max_line_em = ? WHERE page = ?`);
  for (const p of pages) {
    const widths = [...lineEm.entries()].filter(([k]) => Math.floor(k / 100) === p).map(([, em]) => em);
    setLineEm.run(Math.max(...widths), p);
  }

  const insertMeta = db.prepare(`INSERT INTO meta VALUES (?,?)`);
  insertMeta.run('schema_version', '1');
  insertMeta.run('mushaf', 'QCF V2 (1421H), 15 lines');
  db.exec('COMMIT');

  // Post-write checks against the database itself.
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  assert(count('SELECT COUNT(*) n FROM pages') === PAGE_COUNT, 'pages table incomplete');
  assert(count('SELECT COUNT(*) n FROM juzs') === 30, 'juzs table incomplete');
  assert(count('SELECT COUNT(*) n FROM rubs') === 240, 'rubs table incomplete');
  const top = db
    .prepare(
      `SELECT a.surah || ':' || a.ayah AS ref FROM ayah_fts f JOIN ayahs a ON a.id = f.rowid
       WHERE ayah_fts MATCH ? ORDER BY bm25(ayah_fts) LIMIT 1`,
    )
    .get(`{imlaei uthmani} : "${normalizeArabic('الْحَمْدُ لِلَّهِ رَبِّ')}"`) as { ref: string } | undefined;
  assert(top?.ref === '1:2', `FTS smoke test returned ${top?.ref}`);
  failIfErrors('database');

  db.exec('VACUUM');
  db.close();

  // The app copies the bundled DB to a file named after this hash, so a new
  // build of the data replaces the old copy on device (see src/db/QuranDb.tsx).
  const dbHash = createHash('sha256').update(await readFile(OUT_DB)).digest('hex').slice(0, 12);
  await writeFile(
    OUT_DB_VERSION,
    `// Generated by scripts/data/build.ts — do not edit.\nexport const QURAN_DB_VERSION = '${dbHash}';\n`,
  );

  // ── Fonts ────────────────────────────────────────────────────────────────
  console.log('Copying fonts…');
  await mkdir(path.join(OUT_FONTS, 'qcf-v2'), { recursive: true });
  for (let p = 1; p <= PAGE_COUNT; p++) {
    const src = path.join(RAW, `fonts/qcf-v2/QCF2${pad3(p)}.ttf`);
    if (!existsSync(src)) throw new Error(`Missing font ${src}; run npm run data:fetch`);
    await copyFile(src, path.join(OUT_FONTS, `qcf-v2/p${pad3(p)}.ttf`));
  }
  await copyFile(path.join(RAW, 'fonts/UthmanicHafs1Ver18.ttf'), path.join(OUT_FONTS, 'UthmanicHafs.ttf'));

  const lines = Array.from(
    { length: PAGE_COUNT },
    (_, i) => `  require('../../../assets/fonts/qcf-v2/p${pad3(i + 1)}.ttf'),`,
  );
  await mkdir(path.dirname(OUT_FONT_MAP), { recursive: true });
  await writeFile(
    OUT_FONT_MAP,
    `// Generated by scripts/data/build.ts — do not edit.\n` +
      `// Index i holds the QCF V2 font for page i + 1.\n\n` +
      `export const QCF_V2_FONTS: number[] = [\n${lines.join('\n')}\n];\n`,
  );
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
