/**
 * The writable per-user database (bookmarks, reading log, Khatmah plans).
 * Kept separate from the bundled quran.db so the Quran data can be replaced
 * on app updates without touching anything the user created.
 *
 * Queries are synchronous: the tables are tiny and this keeps screens simple.
 * Every write calls `notify()`, and `useUserData` re-runs its query.
 */
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

let db: SQLiteDatabase | null = null;

/** Opened on first use (on web the SQLite worker must be running first). */
export function getUserDb(): SQLiteDatabase {
  if (!db) {
    // Web is a preview target only: expo-sqlite's OPFS pool (6 files for all
    // databases and journals) is already used by quran.db and the settings
    // store, so user data lives in memory there and resets on reload.
    db = openDatabaseSync(Platform.OS === 'web' ? ':memory:' : 'user.db');
    migrate(db);
  }
  return db;
}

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

function migrate(d: SQLiteDatabase) {
  // The web build (OPFS file pool) cannot create journal files; keep the
  // journal in memory there. Native uses WAL.
  d.execSync(Platform.OS === 'web' ? 'PRAGMA journal_mode = MEMORY;' : 'PRAGMA journal_mode = WAL;');
  d.execSync('PRAGMA foreign_keys = ON;');
  const { user_version: version } = d.getFirstSync<{ user_version: number }>('PRAGMA user_version')!;
  for (let v = version; v < MIGRATIONS.length; v++) {
    d.withTransactionSync(() => {
      d.execSync(MIGRATIONS[v]);
      d.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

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

const snapshots = new Map<string, { version: number; value: unknown }>();

/**
 * Runs `query` against the user DB and re-runs it after every write.
 * `key` must identify the query and its inputs (e.g. `bookmark:page:12`).
 */
export function useUserData<T>(key: string, query: () => T): T {
  const getSnapshot = () => {
    const cached = snapshots.get(key);
    if (cached && cached.version === version) return cached.value as T;
    const value = query();
    snapshots.set(key, { version, value });
    return value;
  };
  return useSyncExternalStore(subscribe, getSnapshot);
}
