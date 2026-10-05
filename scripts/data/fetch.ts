/**
 * Downloads every raw resource listed in ./sources.ts into data/raw/.
 *
 *   npm run data:fetch            # download whatever is missing
 *   npm run data:fetch -- --force # re-download everything
 *
 * Downloads are cached: an existing file is never fetched again unless
 * --force is passed. A manifest with sha256 hashes is written to
 * data/sources.json so changes upstream are visible in git diffs.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  PAGE_COUNT,
  QURAN_API,
  QURAN_API_MUSHAF_V2,
  SOURCES,
  TAFSIR_MUYASSAR_ID,
  TRANSLATION_SAHEEH_ID,
} from './sources';

const ROOT = path.resolve(__dirname, '../..');
const RAW = path.join(ROOT, 'data/raw');
const FORCE = process.argv.includes('--force');

const LAYOUT_ZIP_URL =
  'https://raw.githubusercontent.com/blueheron786/quranic-universal-library-mushaf-layouts/main/qpc-v2-15-lines.db.zip';
const QCF_V2_FONT_URL = (page: number) =>
  `https://raw.githubusercontent.com/nuqayah/qpc-fonts/master/mushaf-v2/QCF2${String(page).padStart(3, '0')}.ttf`;
const HAFS_FONT_URL = SOURCES.find((s) => s.key === 'font-hafs')!.url;
const TANZIL_URL = SOURCES.find((s) => s.key === 'tanzil')!.url;

const VERSE_FIELDS = [
  'text_uthmani',
  'text_qpc_hafs',
  'text_imlaei_simple',
  'juz_number',
  'hizb_number',
  'rub_el_hizb_number',
  'page_number',
  'sajdah_number',
].join(',');
const WORD_FIELDS = ['code_v2', 'line_number', 'page_number', 'text_uthmani', 'text_qpc_hafs'].join(',');

async function download(url: string, attempt = 1): Promise<Buffer> {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'nour-data-pipeline' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    if (attempt >= 4) throw new Error(`Failed to download ${url}: ${(err as Error).message}`);
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    return download(url, attempt + 1);
  }
}

async function fetchToFile(url: string, file: string): Promise<boolean> {
  if (!FORCE && existsSync(file)) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await download(url));
  return true;
}

async function fetchJson<T>(url: string, file: string): Promise<T> {
  await fetchToFile(url, file);
  return JSON.parse(await readFile(file, 'utf8')) as T;
}

/** Runs `fn` over `items` with at most `limit` in flight. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<unknown>) {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
      done++;
      if (done % 50 === 0 || done === items.length) process.stdout.write(`  ${done}/${items.length}\r`);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  process.stdout.write('\n');
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

async function fetchLayout() {
  console.log('• Mushaf layout (QUL QCF V2, 15 lines)');
  const dir = path.join(RAW, 'layout');
  const zip = path.join(dir, 'qpc-v2-15-lines.db.zip');
  await fetchToFile(LAYOUT_ZIP_URL, zip);
  if (FORCE || !existsSync(path.join(dir, 'qpc-v2-15-lines.db'))) {
    execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  }
}

async function fetchPages() {
  console.log('• Verses + words per page (quran.com, mushaf=1)');
  await pool(range(1, PAGE_COUNT), 6, async (page) => {
    const file = path.join(RAW, 'qurancom/pages', `${String(page).padStart(3, '0')}.json`);
    const url =
      `${QURAN_API}/verses/by_page/${page}?mushaf=${QURAN_API_MUSHAF_V2}` +
      `&words=true&per_page=50&fields=${VERSE_FIELDS}&word_fields=${WORD_FIELDS}`;
    const data = await fetchJson<{ pagination: { next_page: number | null } }>(url, file);
    if (data.pagination.next_page !== null) throw new Error(`Page ${page} has more than 50 verses`);
  });
}

async function fetchChapters() {
  console.log('• Surah metadata');
  for (const lang of ['ar', 'en']) {
    await fetchJson(`${QURAN_API}/chapters?language=${lang}`, path.join(RAW, `qurancom/chapters-${lang}.json`));
  }
}

async function fetchTafsir() {
  console.log('• Tafsir Al-Muyassar');
  await pool(range(1, 114), 4, async (surah) => {
    const file = path.join(RAW, 'qurancom/tafsir-muyassar', `${String(surah).padStart(3, '0')}.json`);
    if (!FORCE && existsSync(file)) return;
    const all: unknown[] = [];
    for (let page = 1; ; page++) {
      const res = JSON.parse(
        (
          await download(`${QURAN_API}/tafsirs/${TAFSIR_MUYASSAR_ID}/by_chapter/${surah}?per_page=50&page=${page}`)
        ).toString('utf8'),
      ) as { tafsirs: unknown[]; pagination: { next_page: number | null } };
      all.push(...res.tafsirs);
      if (res.pagination.next_page === null) break;
    }
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify({ tafsirs: all }));
  });
}

async function fetchTranslation() {
  console.log('• Saheeh International translation');
  await fetchToFile(
    `${QURAN_API}/quran/translations/${TRANSLATION_SAHEEH_ID}?fields=verse_key`,
    path.join(RAW, 'qurancom/translation-saheeh.json'),
  );
}

async function fetchTanzil() {
  console.log('• Tanzil simple-clean text (integrity check)');
  await fetchToFile(TANZIL_URL, path.join(RAW, 'tanzil/quran-simple-clean.txt'));
}

async function fetchFonts() {
  console.log('• KFGQPC QCF V2 page fonts (604) + Uthmanic Hafs');
  await pool(range(1, PAGE_COUNT), 8, (page) =>
    fetchToFile(QCF_V2_FONT_URL(page), path.join(RAW, 'fonts/qcf-v2', `QCF2${String(page).padStart(3, '0')}.ttf`)),
  );
  await fetchToFile(HAFS_FONT_URL, path.join(RAW, 'fonts/UthmanicHafs1Ver18.ttf'));
}

async function sha256(file: string) {
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

/** One hash per file, or one combined hash for a directory of files. */
async function hashPath(p: string) {
  if (!p.endsWith('/')) return sha256(p);
  const files = (await readdir(p)).sort();
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(await sha256(path.join(p, f)));
  return `${h.digest('hex')} (${files.length} files)`;
}

async function writeManifest() {
  const raw = (p: string) => path.join(RAW, p);
  const files: Record<string, string> = {
    layout: raw('layout/qpc-v2-15-lines.db'),
    words: raw('qurancom/pages/'),
    chapters: raw('qurancom/chapters-ar.json'),
    tafsir: raw('qurancom/tafsir-muyassar/'),
    translation: raw('qurancom/translation-saheeh.json'),
    tanzil: raw('tanzil/quran-simple-clean.txt'),
    'fonts-qcf-v2': raw('fonts/qcf-v2/'),
    'font-hafs': raw('fonts/UthmanicHafs1Ver18.ttf'),
  };
  const previous = existsSync(path.join(ROOT, 'data/sources.json'))
    ? (JSON.parse(await readFile(path.join(ROOT, 'data/sources.json'), 'utf8')) as {
        sources: { key: string; sha256: string; fetchedAt: string }[];
      })
    : { sources: [] };
  const sources = [];
  for (const s of SOURCES) {
    const hash = await hashPath(files[s.key]);
    const prev = previous.sources.find((p) => p.key === s.key);
    // Keep the original fetch date while the content is unchanged.
    const fetchedAt = prev && prev.sha256 === hash ? prev.fetchedAt : new Date().toISOString().slice(0, 10);
    sources.push({ ...s, fetchedAt, sha256: hash });
  }
  await writeFile(path.join(ROOT, 'data/sources.json'), JSON.stringify({ sources }, null, 2) + '\n');
  console.log('• Wrote data/sources.json');
}

async function main() {
  await fetchLayout();
  await fetchPages();
  await fetchChapters();
  await fetchTafsir();
  await fetchTranslation();
  await fetchTanzil();
  await fetchFonts();
  await writeManifest();
  console.log('Done. Next: npm run data:build');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
