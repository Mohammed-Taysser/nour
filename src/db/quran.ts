/**
 * Read-only queries against the bundled quran.db (schema: docs/data-pipeline.md).
 */
import type { Ayah, Juz, PageInfo, PageLine, QueryRunner, Surah, Word } from './types';

export const PAGE_COUNT = 604;
export const SURAH_COUNT = 114;
export const JUZ_COUNT = 30;

const SURAH_COLUMNS = `id, name_ar, name_simple, name_complex, name_en, revelation_place,
  revelation_order, bismillah_pre, ayah_count, page_start, page_end`;
const AYAH_COLUMNS = `id, surah, ayah, page, page_end, juz, hizb, rub, sajdah,
  text_uthmani, text_hafs, text_imlaei`;
const WORD_COLUMNS = `id, ayah_id, position, page, line, is_end, glyph, text_hafs, text_search`;

export function getSurahs(db: QueryRunner) {
  return db.getAllAsync<Surah>(`SELECT ${SURAH_COLUMNS} FROM surahs ORDER BY id`, []);
}

export function getJuzs(db: QueryRunner) {
  return db.getAllAsync<Juz>(`SELECT * FROM juzs ORDER BY juz`, []);
}

export function getAyah(db: QueryRunner, id: number) {
  return db.getFirstAsync<Ayah>(`SELECT ${AYAH_COLUMNS} FROM ayahs WHERE id = ?`, [id]);
}

export function getAyahByRef(db: QueryRunner, surah: number, ayah: number) {
  return db.getFirstAsync<Ayah>(`SELECT ${AYAH_COLUMNS} FROM ayahs WHERE surah = ? AND ayah = ?`, [surah, ayah]);
}

export function getAyahsInRange(db: QueryRunner, firstId: number, lastId: number) {
  return db.getAllAsync<Ayah>(`SELECT ${AYAH_COLUMNS} FROM ayahs WHERE id BETWEEN ? AND ? ORDER BY id`, [
    firstId,
    lastId,
  ]);
}

export function getSurahAyahs(db: QueryRunner, surah: number) {
  return db.getAllAsync<Ayah>(`SELECT ${AYAH_COLUMNS} FROM ayahs WHERE surah = ? ORDER BY id`, [surah]);
}

/** Words of the given ayahs (reading order), for word-level rendering and highlighting. */
export function getWordsForAyahs(db: QueryRunner, ayahIds: number[]) {
  if (ayahIds.length === 0) return Promise.resolve([] as Word[]);
  const placeholders = ayahIds.map(() => '?').join(',');
  return db.getAllAsync<Word>(`SELECT ${WORD_COLUMNS} FROM words WHERE ayah_id IN (${placeholders}) ORDER BY id`, ayahIds);
}

export type MushafPage = {
  page: number;
  lines: (PageLine & { words: Word[] })[];
  info: PageInfo;
};

export async function getMushafPage(db: QueryRunner, page: number): Promise<MushafPage> {
  const [lines, words, info] = await Promise.all([
    db.getAllAsync<PageLine>(`SELECT * FROM page_lines WHERE page = ? ORDER BY line`, [page]),
    db.getAllAsync<Word>(`SELECT ${WORD_COLUMNS} FROM words WHERE page = ? ORDER BY id`, [page]),
    getPageInfo(db, page),
  ]);
  const byLine = new Map<number, Word[]>();
  for (const w of words) {
    const list = byLine.get(w.line);
    if (list) list.push(w);
    else byLine.set(w.line, [w]);
  }
  return {
    page,
    lines: lines.map((l) => ({ ...l, words: byLine.get(l.line) ?? [] })),
    info: info!,
  };
}

export function getPageInfo(db: QueryRunner, page: number) {
  return db.getFirstAsync<PageInfo>(
    `SELECT p.*, a.surah FROM pages p JOIN ayahs a ON a.id = p.first_ayah WHERE p.page = ?`,
    [page],
  );
}

/** Surahs that have at least one ayah on the page, in order. */
export function getSurahsOnPage(db: QueryRunner, page: number) {
  return db.getAllAsync<Surah>(
    `SELECT ${SURAH_COLUMNS} FROM surahs WHERE id IN (SELECT DISTINCT surah FROM ayahs WHERE page = ? OR (page < ? AND page_end >= ?)) ORDER BY id`,
    [page, page, page],
  );
}

export type Tafsir = { ayah_id: number; first_ayah_id: number; last_ayah_id: number; text: string };

export function getTafsir(db: QueryRunner, ayahId: number) {
  return db.getFirstAsync<Tafsir>(`SELECT * FROM tafsir_muyassar WHERE ayah_id = ?`, [ayahId]);
}

export async function getTranslation(db: QueryRunner, ayahId: number) {
  const row = await db.getFirstAsync<{ text: string }>(`SELECT text FROM translation_en WHERE ayah_id = ?`, [ayahId]);
  return row?.text ?? null;
}

export function getTranslations(db: QueryRunner, firstId: number, lastId: number) {
  return db.getAllAsync<{ ayah_id: number; text: string }>(
    `SELECT ayah_id, text FROM translation_en WHERE ayah_id BETWEEN ? AND ? ORDER BY ayah_id`,
    [firstId, lastId],
  );
}
