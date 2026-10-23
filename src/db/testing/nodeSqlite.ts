/**
 * Test-only stand-in for expo-sqlite's synchronous API, backed by Node's
 * built-in SQLite. Every `openDatabaseSync` returns a fresh in-memory
 * database, so storage code (user DB, bookmarks, Khatmah) runs for real in
 * jest. Never imported by the app.
 *
 *   jest.mock('expo-sqlite', () => require('@/db/testing/nodeSqlite').expoSqliteMock);
 */
import type { BindValue } from '../types';

type Params = BindValue[];

function openDatabaseSync() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  return {
    execSync: (sql: string) => db.exec(sql),
    getFirstSync: <T>(sql: string, params: Params = []) => (db.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllSync: <T>(sql: string, params: Params = []) => db.prepare(sql).all(...params) as T[],
    runSync: (sql: string, params: Params = []) => db.prepare(sql).run(...params),
    withTransactionSync: (fn: () => void) => {
      db.exec('BEGIN');
      try {
        fn();
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

export const expoSqliteMock = { openDatabaseSync };

/** In-memory stand-in for expo-sqlite/kv-store (the settings store). */
const kv = new Map<string, string>();
export const kvStoreMock = {
  __esModule: true,
  default: {
    getItemSync: (key: string) => kv.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kv.set(key, value),
    removeItemSync: (key: string) => void kv.delete(key),
  },
};
