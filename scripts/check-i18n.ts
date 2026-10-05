/**
 * Verifies that every locale in src/i18n/locales has exactly the keys of
 * ar.json (the source of truth). Run with `npm run i18n:check`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve(__dirname, '../src/i18n/locales');
const flatten = (o: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
const load = (f: string) => flatten(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));

const reference = new Set(load('ar.json'));
let failed = false;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'ar.json')) {
  const keys = new Set(load(file));
  const missing = [...reference].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !reference.has(k));
  if (missing.length || extra.length) {
    failed = true;
    console.error(`${file}: missing ${missing.join(', ') || '-'}; extra ${extra.join(', ') || '-'}`);
  }
}
if (failed) process.exit(1);
console.log('Locales are in sync.');
