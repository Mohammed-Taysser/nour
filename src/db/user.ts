/**
 * The writable per-user database (bookmarks, reading log, Khatmah plans).
 * Kept separate from the bundled quran.db so the Quran data can be replaced
 * on app updates without touching anything the user created.
 *
 * Queries are synchronous: the tables are tiny and this keeps screens simple.
 * Every write calls `notify()`, and `useUserData` re-runs its query.
 */
import { openDatabaseSync } from 'expo-sqlite';
import { useCallback, useRef, useSyncExternalStore } from 'react';

export const userDb = openDatabaseSync('user.db');

const MIGRATIONS: string[] = [
  // 1 — initial schema
  `
  CREATE TABLE bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('page', 'ayah')),
    page INTEGER NOT NULL,
    ayah_id INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX bookmarks_unique ON bookmarks(kind, page, IFNULL(ayah_id, 0));

  CREATE TABLE reading_log (
    date TEXT NOT NULL,
    page INTEGER NOT NULL,
    PRIMARY KEY (date, page)
  );

  CREATE TABLE khatmah_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    start_page INTEGER NOT NULL,
    end_page INTEGER NOT NULL DEFAULT 604,
    current_page INTEGER NOT NULL,
    reminder_time TEXT,
    created_at INTEGER NOT NULL,
    completed_at INTEGER,
    archived INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE khatmah_days (
    plan_id INTEGER NOT NULL REFERENCES khatmah_plans(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    from_page INTEGER NOT NULL,
    to_page INTEGER NOT NULL,
    done_at INTEGER,
    PRIMARY KEY (plan_id, date)
  );
  `,
];

function migrate() {
  userDb.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const { user_version: version } = userDb.getFirstSync<{ user_version: number }>('PRAGMA user_version')!;
  for (let v = version; v < MIGRATIONS.length; v++) {
    userDb.withTransactionSync(() => {
      userDb.execSync(MIGRATIONS[v]);
      userDb.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
migrate();

// ── Change notification ─────────────────────────────────────────────────────
let version = 0;
const listeners = new Set<() => void>();

export function notify() {
  version++;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Runs `query` against the user DB and re-runs it after every write. */
export function useUserData<T>(query: () => T, deps: unknown[]): T {
  const cache = useRef<{ version: number; deps: unknown[]; value: T } | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(query, deps);
  const getSnapshot = () => {
    const c = cache.current;
    if (c && c.version === version && c.deps.length === deps.length && c.deps.every((d, i) => Object.is(d, deps[i]))) {
      return c.value;
    }
    const value = run();
    cache.current = { version, deps, value };
    return value;
  };
  return useSyncExternalStore(subscribe, getSnapshot);
}
