import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useSyncExternalStore } from 'react';

import { useQuranDb } from './QuranDb';

/**
 * The Quran DB never changes at runtime, so results are cached for the life of
 * the app by key. Revisiting a page or surah renders instantly from the cache.
 * (The whole Mushaf is ~10MB of rows, so the cache is not evicted.)
 *
 * A failed query is thrown from the hook, so the nearest error boundary shows
 * it; `clearQuranQueryErrors()` lets a retry run the query again.
 */
const cache = new Map<string, unknown>();
const errors = new Map<string, Error>();
const pending = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const emit = () => listeners.forEach((l) => l());

function load<T>(db: SQLiteDatabase, key: string, query: (db: SQLiteDatabase) => Promise<T>) {
  if (cache.has(key) || errors.has(key) || pending.has(key)) return;
  pending.add(key);
  query(db)
    .then((value) => cache.set(key, value))
    .catch((err) => {
      console.warn(`Quran DB query failed (${key})`, err);
      errors.set(key, err instanceof Error ? err : new Error(String(err)));
    })
    .finally(() => {
      pending.delete(key);
      emit();
    });
}

export function useQuranQuery<T>(key: string | null, query: (db: SQLiteDatabase) => Promise<T>): T | undefined {
  const db = useQuranDb();
  const value = useSyncExternalStore(subscribe, () => (key ? (cache.get(key) as T | undefined) : undefined));
  const error = useSyncExternalStore(subscribe, () => (key ? errors.get(key) : undefined));
  useEffect(() => {
    if (key) load(db, key, query);
    // `query` is expected to be fully described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);
  if (error) throw error;
  return value;
}

/** Warms the cache without rendering (e.g. neighbouring Mushaf pages). */
export function prefetchQuranQuery<T>(db: SQLiteDatabase, key: string, query: (db: SQLiteDatabase) => Promise<T>) {
  load(db, key, query);
}

/** Forgets failed queries so the next render tries them again. */
export function clearQuranQueryErrors() {
  errors.clear();
}
