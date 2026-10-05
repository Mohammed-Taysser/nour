import { getAyahByRef, getWordsForAyahs, JUZ_COUNT, PAGE_COUNT, SURAH_COUNT } from '@/db/quran';
import type { Ayah, BindValue, QueryRunner, Surah } from '@/db/types';

import { allWordsMatch, phraseMatch } from './ftsQuery';
import { matchingWordIndexes } from './highlight';
import { parseQuery, surahNameQuery, type ParsedQuery } from './queryParser';

export type SearchHit = {
  ayah: Ayah;
  surahName: string;
  surahNameSimple: string;
  /** Display words (QPC Hafs) with a flag for the ones that matched. */
  words: { text: string; hit: boolean }[];
  /** Present for English queries. */
  translation?: string;
};

/** Direct navigation targets derived from the query. */
type SurahNames = { nameAr: string; nameSimple: string };

export type Jump =
  | ({ kind: 'ayah'; surah: number; ayah: number; page: number; ayahId: number } & SurahNames)
  | ({ kind: 'surah'; surah: number; page: number } & SurahNames)
  | { kind: 'juz'; juz: number; page: number }
  | { kind: 'page'; page: number };

export type SearchResult = {
  query: ParsedQuery;
  jumps: Jump[];
  surahs: Surah[];
  hits: SearchHit[];
  total: number;
};

const SURAH_COLUMNS = `id, name_ar, name_simple, name_complex, name_en, revelation_place,
  revelation_order, bismillah_pre, ayah_count, page_start, page_end`;
const AYAH_COLUMNS = `a.id, a.surah, a.ayah, a.page, a.page_end, a.juz, a.hizb, a.rub, a.sajdah,
  a.text_uthmani, a.text_hafs, a.text_imlaei`;

async function jumpsFor(db: QueryRunner, q: ParsedQuery): Promise<Jump[]> {
  const surahInfo = async (surah: number) => {
    const row = await db.getFirstAsync<{ page_start: number; name_ar: string; name_simple: string }>(
      `SELECT page_start, name_ar, name_simple FROM surahs WHERE id = ?`,
      [surah],
    );
    return { page: row!.page_start, nameAr: row!.name_ar, nameSimple: row!.name_simple };
  };
  const juzPage = async (juz: number) =>
    (await db.getFirstAsync<{ page_start: number }>(`SELECT page_start FROM juzs WHERE juz = ?`, [juz]))?.page_start;

  const jumps: Jump[] = [];
  switch (q.kind) {
    case 'ayah': {
      const a = await getAyahByRef(db, q.surah, q.ayah);
      if (a) {
        const { nameAr, nameSimple } = await surahInfo(a.surah);
        jumps.push({ kind: 'ayah', surah: a.surah, ayah: a.ayah, page: a.page, ayahId: a.id, nameAr, nameSimple });
      }
      break;
    }
    case 'surah':
      if (q.surah >= 1 && q.surah <= SURAH_COUNT) jumps.push({ kind: 'surah', surah: q.surah, ...(await surahInfo(q.surah)) });
      break;
    case 'juz':
      if (q.juz >= 1 && q.juz <= JUZ_COUNT) jumps.push({ kind: 'juz', juz: q.juz, page: (await juzPage(q.juz))! });
      break;
    case 'page':
      if (q.page >= 1 && q.page <= PAGE_COUNT) jumps.push({ kind: 'page', page: q.page });
      break;
    case 'number':
      if (q.value >= 1 && q.value <= SURAH_COUNT) jumps.push({ kind: 'surah', surah: q.value, ...(await surahInfo(q.value)) });
      if (q.value >= 1 && q.value <= PAGE_COUNT) jumps.push({ kind: 'page', page: q.value });
      if (q.value >= 1 && q.value <= JUZ_COUNT) jumps.push({ kind: 'juz', juz: q.value, page: (await juzPage(q.value))! });
      break;
  }
  return jumps;
}

async function matchingSurahs(db: QueryRunner, input: string) {
  const name = surahNameQuery(input);
  if (name.length < 2) return [];
  return db.getAllAsync<Surah>(
    `SELECT ${SURAH_COLUMNS} FROM surahs WHERE name_search LIKE ? ORDER BY
       CASE WHEN name_search LIKE ? THEN 0 ELSE 1 END, id LIMIT 6`,
    [`%${name}%`, `${name}%`],
  );
}

/** False once we learn this SQLite build lacks FTS5 (the web build). */
let ftsAvailable = true;

/**
 * Ayah ids for a text query, best first:
 *   1. exact phrase (when more than one word)
 *   2. all words as prefixes, any order (FTS5, bm25)
 *   3. all words anywhere inside words, e.g. "رحمه" in "برحمته" (LIKE)
 * Without FTS5, stage 1 uses LIKE on the phrase and stage 2 is skipped; every
 * match is still found, only the ranking is simpler.
 */
async function rankedAyahIds(db: QueryRunner, tokens: string[], phrase: boolean, arabic: boolean) {
  const ordered: number[] = [];
  const seen = new Set<number>();
  const take = (rows: { id: number }[]) => {
    for (const { id } of rows) {
      if (!seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
  };

  const fts = async (match: string) => {
    if (!ftsAvailable) return [];
    try {
      return await db.getAllAsync<{ id: number }>(
        `SELECT rowid AS id FROM ayah_fts WHERE ayah_fts MATCH ? ORDER BY bm25(ayah_fts, 1.0, 1.0, 0.6)`,
        [match],
      );
    } catch (err) {
      if (!String(err).includes('no such module: fts5')) throw err;
      ftsAvailable = false;
      return [];
    }
  };

  /** Ayahs containing every part anywhere (also inside words). */
  const likeAll = (parts: string[]) => {
    const params: BindValue[] = [];
    const where = parts
      .map((t) => {
        if (arabic) {
          params.push(`%${t}%`, `%${t}%`);
          return '(a.text_search LIKE ? OR a.text_search_uthmani LIKE ?)';
        }
        params.push(`%${t}%`);
        return 't.text LIKE ?';
      })
      .join(' AND ');
    return db.getAllAsync<{ id: number }>(
      `SELECT a.id FROM ayahs a JOIN translation_en t ON t.ayah_id = a.id WHERE ${where} ORDER BY a.id`,
      params,
    );
  };

  if (phrase || tokens.length > 1) {
    take(await fts(phraseMatch(tokens, arabic)));
    if (!ftsAvailable) take(await likeAll([tokens.join(' ')]));
  }
  if (phrase) return ordered;
  take(await fts(allWordsMatch(tokens, arabic)));
  take(await likeAll(tokens));
  return ordered;
}

export async function searchAyahs(db: QueryRunner, input: string, limit = 50): Promise<SearchResult> {
  const query = parseQuery(input);
  const empty: SearchResult = { query, jumps: [], surahs: [], hits: [], total: 0 };
  if (query.kind === 'empty') return empty;
  if (query.kind !== 'text') return { ...empty, jumps: await jumpsFor(db, query) };

  const [surahs, ids] = await Promise.all([
    query.phrase ? Promise.resolve([]) : matchingSurahs(db, input),
    rankedAyahIds(db, query.tokens, query.phrase, query.arabic),
  ]);
  const pageIds = ids.slice(0, limit);
  if (pageIds.length === 0) return { ...empty, surahs };

  const placeholders = pageIds.map(() => '?').join(',');
  const [rows, words] = await Promise.all([
    db.getAllAsync<Ayah & { name_ar: string; name_simple: string; translation: string }>(
      `SELECT ${AYAH_COLUMNS}, s.name_ar, s.name_simple, t.text AS translation
       FROM ayahs a JOIN surahs s ON s.id = a.surah JOIN translation_en t ON t.ayah_id = a.id
       WHERE a.id IN (${placeholders})`,
      pageIds,
    ),
    getWordsForAyahs(db, pageIds),
  ]);
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const wordsByAyah = new Map<number, typeof words>();
  for (const w of words) {
    if (w.is_end) continue;
    const list = wordsByAyah.get(w.ayah_id);
    if (list) list.push(w);
    else wordsByAyah.set(w.ayah_id, [w]);
  }

  const hits = pageIds.map((id): SearchHit => {
    const { name_ar, name_simple, translation, ...ayah } = rowById.get(id)!;
    const ws = wordsByAyah.get(id) ?? [];
    const matched = query.arabic
      ? matchingWordIndexes(
          ws.map((w) => w.text_search),
          query.tokens,
        )
      : new Set<number>();
    return {
      ayah,
      surahName: name_ar,
      surahNameSimple: name_simple,
      words: ws.map((w, i) => ({ text: w.text_hafs, hit: matched.has(i) })),
      translation: query.arabic ? undefined : translation,
    };
  });
  return { query, jumps: [], surahs, hits, total: ids.length };
}
