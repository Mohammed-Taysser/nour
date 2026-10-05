import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useSyncExternalStore } from 'react';

import { useQuranDb } from './QuranDb';

/**
 * The Quran DB never changes at runtime, so results are cached for the life of
 * the app by key. Revisiting a page or surah renders instantly from the cache.
 * (The whole Mushaf is ~10MB of rows, so the cache is not evicted.)
 */
const cache = new Map<string, unknown>();
const pending = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function load<T>(db: SQLiteDatabase, key: string, query: (db: SQLiteDatabase) => Promise<T>) {
  if (cache.has(key) || pending.has(key)) return;
  pending.add(key);
  query(db)
    .then((value) => {
      cache.set(key, value);
      listeners.forEach((l) => l());
    })
    .catch((err) => console.warn(`Quran DB query failed (${key})`, err))
    .finally(() => pending.delete(key));
}

export function useQuranQuery<T>(key: string | null, query: (db: SQLiteDatabase) => Promise<T>): T | undefined {
  const db = useQuranDb();
  const value = useSyncExternalStore(subscribe, () => (key ? (cache.get(key) as T | undefined) : undefined));
  useEffect(() => {
    if (key) load(db, key, query);
    // `query` is expected to be fully described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);
  return value;
}

/** Warms the cache without rendering (e.g. neighbouring Mushaf pages). */
export function prefetchQuranQuery<T>(db: SQLiteDatabase, key: string, query: (db: SQLiteDatabase) => Promise<T>) {
  load(db, key, query);
}
