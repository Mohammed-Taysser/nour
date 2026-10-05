/**
 * @jest-environment node
 *
 * Integration test against the built assets/db/quran.db (run `npm run data:build`
 * first). Skipped when the database has not been built.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import type { BindValue, QueryRunner } from '@/db/types';

import { searchAyahs } from '../searchAyahs';

const DB_PATH = path.resolve(__dirname, '../../../../assets/db/quran.db');
const describeIfDb = existsSync(DB_PATH) ? describe : describe.skip;

function nodeRunner(): QueryRunner {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  return {
    getAllAsync: async <T,>(sql: string, params: BindValue[]) => db.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T,>(sql: string, params: BindValue[]) => (db.prepare(sql).get(...params) as T) ?? null,
  };
}

describeIfDb('searchAyahs (quran.db)', () => {
  const db = existsSync(DB_PATH) ? nodeRunner() : (null as unknown as QueryRunner);
  const refs = async (q: string) => (await searchAyahs(db, q)).hits.map((h) => `${h.ayah.surah}:${h.ayah.ayah}`);

  it.each(['الحَمْدُ لله', 'الحمد لله', 'الْحَمْدُ لِلَّهِ'])('finds 1:2 first for %s', async (q) => {
    expect((await refs(q))[0]).toBe('1:2');
  });

  it('finds ayahs typed in modern or Mushaf spelling', async () => {
    expect(await refs('الصلاة')).toContain('2:3');
    expect(await refs('الصلوة')).toContain('2:3');
  });

  it('finds Ayat al-Kursi', async () => {
    expect(await refs('الله لا إله إلا هو الحي القيوم')).toContain('2:255');
  });

  it('finds words with attached prefixes', async () => {
    expect(await refs('برحمته')).toContain('2:105');
  });

  it('highlights the matching words', async () => {
    const { hits } = await searchAyahs(db, 'الحمد لله');
    const fatiha = hits.find((h) => h.ayah.surah === 1 && h.ayah.ayah === 2)!;
    expect(fatiha.words.filter((w) => w.hit)).toHaveLength(2);
  });

  it('searches the English translation', async () => {
    expect(await refs('Lord of the worlds')).toContain('1:2');
  });

  it('suggests surahs by name', async () => {
    const { surahs } = await searchAyahs(db, 'سورة الكهف');
    expect(surahs[0]?.id).toBe(18);
    expect((await searchAyahs(db, 'baqarah')).surahs[0]?.id).toBe(2);
  });

  it('turns references into navigation jumps', async () => {
    const { jumps } = await searchAyahs(db, '2:255');
    expect(jumps).toEqual([
      { kind: 'ayah', surah: 2, ayah: 255, page: 42, ayahId: 262, nameAr: 'البقرة', nameSimple: 'Al-Baqarah' },
    ]);
    expect((await searchAyahs(db, 'جزء 30')).jumps).toEqual([{ kind: 'juz', juz: 30, page: 582 }]);
  });
});
